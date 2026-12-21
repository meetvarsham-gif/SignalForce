"""
Service layer: assembles trained model + feature pipeline into the concept
records the frontend consumes.

The output `ConceptRecord` dicts match the frontend contract in
src/lib/types.ts (ConceptConcept) field-for-field, so pages can drop sample
data and read the API directly.

`PortfolioStore` is built once at startup (model trained, portfolio scored) and
also exposes `analyze()` / `analyze_observations()` so the /api/analyze and
/api/upload endpoints can score ad-hoc data through the same path.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

import pandas as pd

from .data import CONCEPT_CATALOG, generate_portfolio_observations
from .domain import FEATURES, OUTCOMES, SEGMENTS
from .features import build_feature_frame, segment_readiness
from .ml import DEFAULT_MODEL_PATH, ConceptPrediction, MLEngine

# descriptive metadata keyed by concept_id (names, industry, etc.)
_CATALOG_BY_ID = {c.concept_id: c for c in CONCEPT_CATALOG}


def _concept_record(pred: ConceptPrediction, feat_row: pd.Series, seg_read: dict, rank: int) -> dict:
    meta = _CATALOG_BY_ID.get(pred.concept_id)
    name = meta.concept_name if meta else str(feat_row.get("concept_name", pred.concept_id))
    return {
        "concept_id": pred.concept_id,
        "concept_name": name,
        "industry": meta.industry if meta else "—",
        "problem_area": meta.problem_area if meta else "—",
        "target_user": meta.target_user if meta else "—",
        "rank": rank,
        "observation_count": int(feat_row.get("observation_count", 0)),
        "readiness": pred.readiness,
        "confidence": pred.confidence,
        "outcome": pred.outcome,
        "runner_up": pred.runner_up,
        "band": pred.band,
        "needs_review": pred.needs_review,
        "expected_value": pred.expected_value,
        "key_evidence": pred.explanation["rationale"],
        "segment_readiness": seg_read,
        "feature_scores": {f: float(feat_row[f]) for f in FEATURES},
        "outcome_probabilities": pred.probabilities,
    }


@dataclass
class PortfolioStore:
    engine: MLEngine
    observations: pd.DataFrame
    feature_frame: pd.DataFrame
    records: list[dict]
    predictions: dict[str, ConceptPrediction]

    @classmethod
    def build(cls, seed: int | None = None) -> "PortfolioStore":
        engine = cls._load_or_train_engine(seed)
        obs = generate_portfolio_observations()
        records, preds = cls._score(engine, obs)
        ff = build_feature_frame(obs)
        return cls(engine=engine, observations=obs, feature_frame=ff,
                   records=records, predictions=preds)

    @staticmethod
    def _load_or_train_engine(seed: int | None = None) -> MLEngine:
        """
        Prefer a pre-trained artifact (baked into the container at build time);
        fall back to training in-process.

        This is the cold-start fix: in Lambda the artifact exists, so startup
        only deserializes a fitted model (sub-second) instead of running the
        full train + cross-val + permutation-importance pipeline (20–34s).

        Local dev with no artifact, or an explicit `seed` (used by tests to pin
        a different split), always trains — behavior there is unchanged. Set
        SIGNALFORCE_FORCE_TRAIN=1 to force training even when an artifact exists.
        """
        force_train = os.getenv("SIGNALFORCE_FORCE_TRAIN", "0") == "1"
        artifact = Path(DEFAULT_MODEL_PATH)
        if seed is None and not force_train and artifact.exists():
            return MLEngine.load(artifact)
        return MLEngine(**({"seed": seed} if seed is not None else {})).train()

    # ── scoring path shared by startup + /analyze + /upload ──────────────────
    @staticmethod
    def _score(engine: MLEngine, observations: pd.DataFrame):
        ff = build_feature_frame(observations)
        preds = engine.predict_frame(ff)
        # rank by readiness
        preds_sorted = sorted(preds, key=lambda p: p.readiness, reverse=True)
        records = []
        pred_map: dict[str, ConceptPrediction] = {}
        for rank, pred in enumerate(preds_sorted, start=1):
            grp = observations[observations["concept_id"] == pred.concept_id]
            seg_read = segment_readiness(grp)
            records.append(_concept_record(pred, ff.loc[pred.concept_id], seg_read, rank))
            pred_map[pred.concept_id] = pred
        return records, pred_map

    def analyze_observations(self, observations: pd.DataFrame) -> list[dict]:
        """Score an arbitrary raw observation frame (e.g. an upload)."""
        records, _ = self._score(self.engine, observations)
        return records

    # ── read models for the API ──────────────────────────────────────────────
    def dashboard(self) -> dict:
        recs = self.records
        n = len(recs)
        advance = [r for r in recs if r["band"] == "Advance"]
        review = [r for r in recs if r["needs_review"]]
        outcome_counts = {o: 0 for o in OUTCOMES}
        for r in recs:
            outcome_counts[r["outcome"]] += 1
        band_counts = {"Advance": 0, "Incubate": 0, "Retire": 0}
        for r in recs:
            band_counts[r["band"]] += 1
        return {
            "sample_mode": False,
            "kpis": {
                "total_concepts": n,
                "total_observations": int(len(self.observations)),
                "mean_readiness": round(sum(r["readiness"] for r in recs) / n, 2) if n else 0,
                "mean_confidence": round(sum(r["confidence"] for r in recs) / n, 2) if n else 0,
                "advance_count": len(advance),
                "review_count": len(review),
                "pipeline_value": round(sum(r["expected_value"] for r in recs), 0),
            },
            "outcome_counts": outcome_counts,
            "band_counts": band_counts,
            "feature_importance": self.engine.feature_importance,
            "leaderboard": recs,
            "model": self._model_summary(),
        }

    def analytics(self) -> dict:
        recs = self.records
        n = len(recs)
        # portfolio mean per feature
        feature_means = {
            f: round(sum(r["feature_scores"][f] for r in recs) / n, 2) if n else 0
            for f in FEATURES
        }
        # mean segment readiness across the portfolio
        segment_means = {
            seg: round(sum(r["segment_readiness"].get(seg, 0) for r in recs) / n, 2) if n else 0
            for seg in SEGMENTS
        }
        return {
            "sample_mode": False,
            "feature_importance": self.engine.feature_importance,
            "feature_means": feature_means,
            "segment_means": segment_means,
            "concepts": [
                {
                    "concept_id": r["concept_id"],
                    "concept_name": r["concept_name"],
                    "feature_scores": r["feature_scores"],
                    "segment_readiness": r["segment_readiness"],
                    "outcome": r["outcome"],
                }
                for r in recs
            ],
        }

    def insights(self) -> list[dict]:
        out = []
        for r in self.records:
            pred = self.predictions[r["concept_id"]]
            exp = pred.explanation
            out.append({
                "concept_id": r["concept_id"],
                "concept_name": r["concept_name"],
                "outcome": r["outcome"],
                "confidence": r["confidence"],
                "needs_review": r["needs_review"],
                "headline": exp["headline"],
                "rationale": exp["rationale"],
                "opportunities": exp["opportunities"],
                "risks": exp["risks"],
                "top_drivers": exp["top_drivers"],
                "top_detractors": exp["top_detractors"],
                "decision_margin": exp["decision_margin"],
            })
        return out

    def _model_summary(self) -> dict:
        e = self.engine.evaluation
        assert e is not None
        return {
            "algorithm": "RandomForestClassifier",
            "n_estimators": self.engine.n_estimators,
            "accuracy": e.accuracy,
            "macro_f1": e.macro_f1,
            "weighted_f1": e.weighted_f1,
            "cohen_kappa": e.cohen_kappa,
            "cv_accuracy_mean": e.cv_accuracy_mean,
            "cv_accuracy_std": e.cv_accuracy_std,
            "n_train": e.n_train,
            "n_test": e.n_test,
            "classes": e.classes,
            "confusion_matrix": e.confusion_matrix,
            "per_class": e.per_class,
        }

    def model_report(self) -> dict:
        return self._model_summary()
