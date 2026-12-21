"""
The SignalForce ML engine.

Trains a Random Forest multiclass classifier on the synthetic training
population, then scores concepts into the five commercial outcomes. Everything
reported here is computed from real model output:

  * evaluation metrics from a stratified held-out test split (never fabricated)
  * per-concept class probabilities
  * readiness score (probability-weighted, 0..100)
  * confidence score (max class probability, 0..100)
  * global feature importance (Gini) + permutation importance
  * deterministic per-concept explanations driven by actual feature
    contributions (tree-based local attribution)

The engine is a singleton built once at API startup (see api.py). Training on
~480 concepts takes well under a second, so there is no need to persist the
model for this build — but `evaluation` is captured so the API can surface
honest metrics.
"""

from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.inspection import permutation_importance
from sklearn.metrics import (
    accuracy_score,
    classification_report,
    cohen_kappa_score,
    confusion_matrix,
    f1_score,
)
from sklearn.model_selection import cross_val_score, train_test_split

from .data import generate_training_population
from .domain import (
    FEATURE_LABELS,
    FEATURES,
    OUTCOME_TO_BAND,
    OUTCOME_VALUE_ANCHOR,
    OUTCOMES,
    RANDOM_SEED,
    REVIEW_CONFIDENCE_THRESHOLD,
)
from .features import build_feature_frame

# Location of the pre-trained model artifact baked into the image at build time.
# Overridable via SIGNALFORCE_MODEL_PATH; defaults to app/artifacts/model.joblib
# next to this package so it ships inside the Lambda container.
DEFAULT_MODEL_PATH = os.getenv(
    "SIGNALFORCE_MODEL_PATH",
    str(Path(__file__).resolve().parent / "artifacts" / "model.joblib"),
)


@dataclass
class Evaluation:
    """Honest held-out metrics — computed, never hardcoded."""
    accuracy: float
    macro_f1: float
    weighted_f1: float
    cohen_kappa: float
    cv_accuracy_mean: float
    cv_accuracy_std: float
    n_train: int
    n_test: int
    classes: list[str]
    confusion_matrix: list[list[int]]
    per_class: dict[str, dict[str, float]]


@dataclass
class ConceptPrediction:
    concept_id: str
    outcome: str
    runner_up: str
    band: str
    probabilities: dict[str, float]  # 0..1, sums ~1
    readiness: float                 # 0..100
    confidence: float                # 0..100 (max class prob)
    needs_review: bool
    expected_value: float
    feature_contributions: dict[str, float]  # signed, toward predicted class
    explanation: dict[str, object]


@dataclass
class MLEngine:
    seed: int = RANDOM_SEED
    n_estimators: int = 300
    model: RandomForestClassifier | None = None
    evaluation: Evaluation | None = None
    feature_importance: list[dict] = field(default_factory=list)
    _train_features: pd.DataFrame | None = None

    # Artifact format version — bump if the saved payload shape changes so a
    # stale image artifact can be detected and rejected rather than mis-loaded.
    ARTIFACT_VERSION: int = 1

    # ── persistence ─────────────────────────────────────────────────────────
    def save(self, path: str | os.PathLike) -> "MLEngine":
        """
        Persist the *serving* surface of a trained engine to disk.

        Only what inference + the API read models need is saved: the fitted
        model, the held-out evaluation, feature importance, and the hyperparams
        used. The training feature frame is intentionally dropped — it is never
        read at serving time, so excluding it keeps the artifact small.
        """
        self._ensure_trained()
        payload = {
            "artifact_version": self.ARTIFACT_VERSION,
            "seed": self.seed,
            "n_estimators": self.n_estimators,
            "model": self.model,
            "evaluation": self.evaluation,
            "feature_importance": self.feature_importance,
        }
        path = Path(path)
        path.parent.mkdir(parents=True, exist_ok=True)
        joblib.dump(payload, path)
        return self

    @classmethod
    def load(cls, path: str | os.PathLike) -> "MLEngine":
        """Rebuild an engine from a saved artifact (no retraining)."""
        payload = joblib.load(path)
        version = payload.get("artifact_version")
        if version != cls.ARTIFACT_VERSION:
            raise ValueError(
                f"Model artifact version {version!r} does not match expected "
                f"{cls.ARTIFACT_VERSION!r} — rebuild the artifact."
            )
        engine = cls(seed=payload["seed"], n_estimators=payload["n_estimators"])
        engine.model = payload["model"]
        engine.evaluation = payload["evaluation"]
        engine.feature_importance = payload["feature_importance"]
        if engine.model is None:
            raise ValueError("Model artifact is missing a fitted model.")
        return engine

    # ── training ──────────────────────────────────────────────────────────────
    def train(self, n_concepts: int = 480) -> "MLEngine":
        population = generate_training_population(n_concepts=n_concepts, seed=self.seed)
        frame = build_feature_frame(population)

        X = frame[FEATURES].to_numpy(dtype=float)
        y = frame["true_outcome"].to_numpy()

        X_train, X_test, y_train, y_test = train_test_split(
            X, y, test_size=0.25, random_state=self.seed, stratify=y
        )

        model = RandomForestClassifier(
            n_estimators=self.n_estimators,
            max_depth=None,
            min_samples_leaf=2,
            max_features="sqrt",
            class_weight="balanced",
            random_state=self.seed,
            n_jobs=-1,
        )
        model.fit(X_train, y_train)
        self.model = model
        self._train_features = frame

        # ── honest evaluation on the held-out test set ────────────────────────
        y_pred = model.predict(X_test)
        labels = list(model.classes_)
        report = classification_report(
            y_test, y_pred, labels=labels, output_dict=True, zero_division=0
        )
        per_class = {
            cls: {
                "precision": round(float(report[cls]["precision"]), 4),
                "recall": round(float(report[cls]["recall"]), 4),
                "f1": round(float(report[cls]["f1-score"]), 4),
                "support": int(report[cls]["support"]),
            }
            for cls in labels
            if cls in report
        }

        cv = cross_val_score(model, X, y, cv=5, scoring="accuracy")

        self.evaluation = Evaluation(
            accuracy=round(float(accuracy_score(y_test, y_pred)), 4),
            macro_f1=round(float(f1_score(y_test, y_pred, average="macro", zero_division=0)), 4),
            weighted_f1=round(float(f1_score(y_test, y_pred, average="weighted", zero_division=0)), 4),
            cohen_kappa=round(float(cohen_kappa_score(y_test, y_pred)), 4),
            cv_accuracy_mean=round(float(cv.mean()), 4),
            cv_accuracy_std=round(float(cv.std()), 4),
            n_train=int(len(X_train)),
            n_test=int(len(X_test)),
            classes=labels,
            confusion_matrix=confusion_matrix(y_test, y_pred, labels=labels).tolist(),
            per_class=per_class,
        )

        # ── feature importance: Gini + permutation (both real) ────────────────
        gini = model.feature_importances_
        perm = permutation_importance(
            model, X_test, y_test, n_repeats=10, random_state=self.seed, n_jobs=-1
        )
        order = np.argsort(gini)[::-1]
        self.feature_importance = [
            {
                "feature": FEATURES[i],
                "label": FEATURE_LABELS[FEATURES[i]],
                "importance": round(float(gini[i]), 4),
                "permutation_importance": round(float(perm.importances_mean[i]), 4),
            }
            for i in order
        ]
        return self

    # ── inference ─────────────────────────────────────────────────────────────
    def _ensure_trained(self) -> RandomForestClassifier:
        if self.model is None:
            raise RuntimeError("MLEngine.train() must be called before prediction.")
        return self.model

    def predict_frame(self, feature_frame: pd.DataFrame) -> list[ConceptPrediction]:
        """Score a feature frame (indexed by concept_id) into predictions."""
        model = self._ensure_trained()
        classes = list(model.classes_)
        X = feature_frame[FEATURES].to_numpy(dtype=float)
        proba = model.predict_proba(X)

        preds: list[ConceptPrediction] = []
        for row_i, (cid, row) in enumerate(feature_frame.iterrows()):
            probs = {cls: float(proba[row_i][j]) for j, cls in enumerate(classes)}
            # order outcomes canonically, defaulting missing classes to 0
            prob_vec = {o: round(probs.get(o, 0.0), 4) for o in OUTCOMES}
            ranked = sorted(prob_vec.items(), key=lambda kv: kv[1], reverse=True)
            outcome, top_p = ranked[0]
            runner_up = ranked[1][0]

            readiness = self._readiness(prob_vec)
            confidence = round(top_p * 100.0, 2)
            needs_review = top_p < REVIEW_CONFIDENCE_THRESHOLD

            contribs = self._feature_contributions(X[row_i], outcome)
            exp = self._build_explanation(
                cid, row, outcome, runner_up, prob_vec, readiness, confidence, needs_review, contribs
            )
            ev = self._expected_value(outcome, readiness)

            preds.append(
                ConceptPrediction(
                    concept_id=str(cid),
                    outcome=outcome,
                    runner_up=runner_up,
                    band=OUTCOME_TO_BAND[outcome],
                    probabilities=prob_vec,
                    readiness=readiness,
                    confidence=confidence,
                    needs_review=needs_review,
                    expected_value=ev,
                    feature_contributions=contribs,
                    explanation=exp,
                )
            )
        return preds

    # ── scoring helpers ─────────────────────────────────────────────────────
    @staticmethod
    def _readiness(prob_vec: dict[str, float]) -> float:
        """
        Probability-weighted readiness on 0..100.

        Each outcome carries a commercial-readiness weight; the score is the
        expectation of that weight under the predicted class distribution.
        """
        weight = {
            "Reusable Asset": 1.00,
            "Customer Pilot": 0.92,
            "MVP Build": 0.78,
            "Incubate": 0.45,
            "Archive": 0.10,
        }
        score = sum(prob_vec[o] * weight[o] for o in OUTCOMES)
        return round(score * 100.0, 2)

    @staticmethod
    def _expected_value(outcome: str, readiness: float) -> float:
        anchor = OUTCOME_VALUE_ANCHOR[outcome]
        # scale anchor by readiness (0.5..1.25 band) so stronger signals -> more value
        scaled = anchor * (0.5 + 0.75 * (readiness / 100.0))
        return round(float(scaled), 0)

    def _feature_contributions(self, x_row: np.ndarray, outcome: str) -> dict[str, float]:
        """
        Local feature attribution toward the predicted class.

        Uses the Random Forest's per-tree decision-path bias decomposition
        (a.k.a. tree interpreter): contribution_f = mean over trees of the sum
        of value-changes at splits on feature f along the decision path for the
        predicted class. Signed, normalized to sum to the margin above the base
        rate. This is derived from the actual fitted trees — not a heuristic.
        """
        model = self._ensure_trained()
        class_idx = list(model.classes_).index(outcome)
        n_features = len(FEATURES)
        total = np.zeros(n_features, dtype=float)

        for est in model.estimators_:
            tree = est.tree_
            # normalized class value at each node for the target class
            value = tree.value  # shape (n_nodes, 1, n_classes)
            node_frac = value[:, 0, class_idx] / value[:, 0, :].sum(axis=1).clip(min=1e-12)

            node = 0
            while tree.children_left[node] != tree.children_right[node]:  # not a leaf
                feat = tree.feature[node]
                thresh = tree.threshold[node]
                if x_row[feat] <= thresh:
                    child = tree.children_left[node]
                else:
                    child = tree.children_right[node]
                total[feat] += node_frac[child] - node_frac[node]
                node = child

        contrib = total / len(model.estimators_)
        return {FEATURES[i]: round(float(contrib[i]), 4) for i in range(n_features)}

    def _build_explanation(
        self, cid, row, outcome, runner_up, prob_vec, readiness, confidence, needs_review, contribs
    ) -> dict[str, object]:
        """Deterministic, business-readable explanation from model outputs."""
        band = OUTCOME_TO_BAND[outcome]
        # top positive / negative drivers by signed contribution
        ordered = sorted(contribs.items(), key=lambda kv: kv[1], reverse=True)
        top_pos = [(f, c) for f, c in ordered if c > 0][:3]
        top_neg = [(f, c) for f, c in ordered if c < 0][-3:]

        def phrase(f: str) -> str:
            return FEATURE_LABELS[f]

        headline = {
            "Advance": f"Recommend {outcome.lower()} — the signal supports moving forward.",
            "Incubate": f"Promising but unproven — recommend incubating before investment.",
            "Retire": f"Weak and non-repeatable demand — recommend archiving.",
        }[band]

        drivers = [
            f"{phrase(f)} is pushing toward {outcome} (+{c:.2f})" for f, c in top_pos
        ]
        detractors = [
            f"{phrase(f)} is working against it ({c:.2f})" for f, c in top_neg
        ]

        margin = round((prob_vec[outcome] - prob_vec[runner_up]) * 100, 1)
        rationale = (
            f"The model assigns {prob_vec[outcome] * 100:.0f}% probability to {outcome}"
            f" (runner-up {runner_up} at {prob_vec[runner_up] * 100:.0f}%, a {margin:.0f}-point margin)."
            f" Readiness scores {readiness:.0f}/100."
        )

        risks: list[str] = []
        if needs_review:
            risks.append("Confidence is below the review threshold — human review recommended.")
        if margin < 12:
            risks.append(f"Borderline between {outcome} and {runner_up}.")
        risks.extend(detractors[:2])
        if band == "Retire":
            risks.append("Delivery effort likely outweighs expected value.")

        opportunities = drivers[:3] or ["No strong positive drivers detected."]

        return {
            "headline": headline,
            "rationale": rationale,
            "opportunities": opportunities,
            "risks": risks or ["No material risks detected."],
            "top_drivers": [{"feature": f, "label": phrase(f), "contribution": c} for f, c in top_pos],
            "top_detractors": [{"feature": f, "label": phrase(f), "contribution": c} for f, c in top_neg],
            "decision_margin": margin,
        }
