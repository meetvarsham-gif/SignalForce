"""
Synthetic data generation for SignalForce.

Everything here is generated fresh from NumPy RNGs — no external datasets, no
prior-project data. Two artifacts come out of this module:

  1. generate_portfolio_observations()
        Raw, row-per-interaction customer data for 15 named AI product concepts.
        Columns span four signal families: demo signals, sandbox usage,
        commercial signals and qualitative feedback. This is what the feature
        pipeline aggregates, and what the /api/upload endpoint expects.

  2. generate_training_population(n_concepts)
        A larger population of *synthetic* concepts (default 480) produced by the
        SAME latent model + observation pipeline, each with a ground-truth
        commercial outcome derived from its latent parameters (plus label noise).
        The Random Forest trains on this population so the reported evaluation
        metrics come from a genuine held-out test split — not fabricated numbers.

Both share `_sample_latent()` so a portfolio concept and a training concept are
drawn from one coherent generative process.
"""

from __future__ import annotations

from dataclasses import dataclass

import numpy as np
import pandas as pd

from .domain import OUTCOMES, RANDOM_SEED, SEGMENTS

# Signal families recorded per customer interaction.
OBSERVATION_TYPES = ["demo", "sandbox", "commercial", "feedback"]

OBJECTION_THEMES = [
    "none", "pricing", "integration_effort", "data_privacy",
    "unclear_roi", "change_management", "accuracy_concerns",
]

# ── The 15 named portfolio concepts ───────────────────────────────────────────
# Each has a latent "profile" dial-set that biases its generated signals. These
# are intentionally spread so the portfolio lands across all five outcomes.
@dataclass(frozen=True)
class ConceptSpec:
    concept_id: str
    concept_name: str
    industry: str
    problem_area: str
    target_user: str
    # latent quality dials in 0..1 — bias the generated observations
    demand: float
    repeat: float
    revenue: float
    feasibility: float
    strategic: float
    breadth: float  # how evenly demand spans segments (segment similarity driver)


CONCEPT_CATALOG: list[ConceptSpec] = [
    ConceptSpec("SC01", "Underwriting Navigator", "Banking", "Risk Analytics", "Credit Officer",
                0.86, 0.72, 0.88, 0.74, 0.82, 0.70),
    ConceptSpec("SC02", "Compliance Evidence Hub", "Banking", "GRC", "Compliance Lead",
                0.74, 0.90, 0.80, 0.66, 0.80, 0.86),
    ConceptSpec("SC03", "Support Analyzer", "Energy", "Service Ops", "Support Manager",
                0.72, 0.58, 0.64, 0.84, 0.70, 0.46),
    ConceptSpec("SC04", "Marketing Copilot", "Retail", "Growth", "CMO",
                0.56, 0.47, 0.62, 0.58, 0.54, 0.52),
    ConceptSpec("SC05", "Billing Assistant", "Telecom", "Automation", "Billing Ops",
                0.49, 0.42, 0.52, 0.62, 0.48, 0.44),
    ConceptSpec("SC06", "Audit Optimizer", "Insurance", "Assurance", "Audit Partner",
                0.34, 0.30, 0.33, 0.46, 0.38, 0.40),
    ConceptSpec("SC07", "Claims Triage AI", "Insurance", "Claims", "Claims Lead",
                0.81, 0.68, 0.79, 0.71, 0.76, 0.63),
    ConceptSpec("SC08", "Demand Forecaster", "Retail", "Supply Chain", "Planning Director",
                0.70, 0.83, 0.74, 0.69, 0.72, 0.81),
    ConceptSpec("SC09", "Contract Intelligence", "Legal", "Document AI", "General Counsel",
                0.68, 0.64, 0.70, 0.60, 0.74, 0.58),
    ConceptSpec("SC10", "Field Service Advisor", "Manufacturing", "Operations", "Ops Manager",
                0.60, 0.50, 0.57, 0.78, 0.62, 0.49),
    ConceptSpec("SC11", "Patient Intake Assistant", "Healthcare", "Front Office", "Clinic Admin",
                0.52, 0.44, 0.48, 0.55, 0.50, 0.47),
    ConceptSpec("SC12", "Fraud Signal Monitor", "Banking", "Risk Analytics", "Fraud Analyst",
                0.84, 0.76, 0.82, 0.68, 0.80, 0.72),
    ConceptSpec("SC13", "Knowledge Base Synthesizer", "SaaS", "Enablement", "Support Lead",
                0.63, 0.80, 0.58, 0.72, 0.60, 0.78),
    ConceptSpec("SC14", "Inventory Vision", "Manufacturing", "Quality", "Plant Manager",
                0.41, 0.36, 0.44, 0.52, 0.42, 0.38),
    ConceptSpec("SC15", "Sales Call Analyzer", "SaaS", "Revenue", "VP Sales",
                0.58, 0.55, 0.66, 0.64, 0.56, 0.54),
]


@dataclass(frozen=True)
class Latent:
    """Latent quality dials for one concept (0..1)."""
    demand: float
    repeat: float
    revenue: float
    feasibility: float
    strategic: float
    breadth: float


def _clip01(x: np.ndarray | float) -> np.ndarray | float:
    return np.clip(x, 0.0, 1.0)


def _sample_latent(rng: np.random.Generator) -> Latent:
    """Draw a random synthetic concept's latent dials (used for training pop)."""
    base = rng.beta(2.2, 2.2)  # overall concept quality, centered but spread
    jitter = lambda spread: _clip01(base + rng.normal(0, spread))  # noqa: E731
    return Latent(
        demand=float(jitter(0.18)),
        repeat=float(jitter(0.22)),
        revenue=float(jitter(0.20)),
        feasibility=float(_clip01(rng.beta(2.5, 2.0))),  # feasibility fairly independent
        strategic=float(jitter(0.20)),
        breadth=float(_clip01(rng.beta(2.0, 2.0))),
    )


def _spec_to_latent(s: ConceptSpec) -> Latent:
    return Latent(s.demand, s.repeat, s.revenue, s.feasibility, s.strategic, s.breadth)


def _segment_weights(breadth: float, rng: np.random.Generator) -> dict[str, float]:
    """
    Turn a breadth dial into a per-segment demand multiplier.

    High breadth → demand is spread evenly across segments (high segment
    similarity). Low breadth → demand concentrates in one segment.
    """
    # Primary segment gets the strongest pull; breadth lifts the others toward it.
    primary = rng.integers(0, len(SEGMENTS))
    weights = {}
    for i, seg in enumerate(SEGMENTS):
        if i == primary:
            weights[seg] = 1.0
        else:
            weights[seg] = float(_clip01(breadth * rng.uniform(0.6, 1.0)))
    return weights


def generate_observations(
    spec_or_latent, rng: np.random.Generator, concept_id: str, concept_name: str
) -> pd.DataFrame:
    """
    Generate raw customer-interaction rows for a single concept.

    Each row is one observation from one customer in one segment, tagged with an
    observation_type and carrying the signal columns relevant to that family
    (irrelevant columns are left as sensible neutrals / NaN).
    """
    lat = spec_or_latent if isinstance(spec_or_latent, Latent) else _spec_to_latent(spec_or_latent)
    seg_w = _segment_weights(lat.breadth, rng)

    # Observation volume scales with demand — hot concepts attract more interactions.
    n_obs = int(rng.integers(55, 150) * (0.6 + 0.8 * lat.demand))
    n_obs = max(30, n_obs)

    rows = []
    for _ in range(n_obs):
        segment = SEGMENTS[rng.integers(0, len(SEGMENTS))]
        seg_pull = seg_w[segment]
        otype = OBSERVATION_TYPES[rng.integers(0, len(OBSERVATION_TYPES))]

        # Demo signals ---------------------------------------------------------
        demo_interest = float(_clip01(rng.normal(lat.demand * seg_pull, 0.15)))
        decision_maker_present = bool(rng.random() < (0.35 + 0.5 * lat.strategic))
        followup_requested = bool(rng.random() < (0.3 + 0.6 * demo_interest))

        # Sandbox usage --------------------------------------------------------
        active_days = int(_clip01(rng.normal(lat.repeat * seg_pull, 0.18)) * 60)
        sessions = int(_clip01(rng.normal(lat.repeat, 0.2)) * 25)
        feature_depth = float(_clip01(rng.normal(lat.feasibility * 0.5 + lat.repeat * 0.5, 0.15)))

        # Commercial signals ---------------------------------------------------
        budget_signal = float(_clip01(rng.normal(lat.revenue * seg_pull, 0.17)))
        willingness_to_pay = float(_clip01(rng.normal(lat.revenue, 0.18)))
        procurement_stage = int(
            np.clip(round(rng.normal(lat.revenue * 4, 1.0)), 0, 4)
        )  # 0 none .. 4 contract

        # Feedback -------------------------------------------------------------
        sentiment = float(np.clip(rng.normal(lat.demand * 2 - 1 + 0.2 * lat.strategic, 0.4), -1, 1))
        if rng.random() < (0.55 - 0.4 * lat.demand):
            objection = OBJECTION_THEMES[1 + rng.integers(0, len(OBJECTION_THEMES) - 1)]
        else:
            objection = "none"

        rows.append(
            {
                "concept_id": concept_id,
                "concept_name": concept_name,
                "segment": segment,
                "observation_type": otype,
                "demo_interest": round(demo_interest, 4),
                "decision_maker_present": decision_maker_present,
                "followup_requested": followup_requested,
                "active_days": active_days,
                "sessions": sessions,
                "feature_depth": round(feature_depth, 4),
                "budget_signal": round(budget_signal, 4),
                "willingness_to_pay": round(willingness_to_pay, 4),
                "procurement_stage": procurement_stage,
                "sentiment": round(sentiment, 4),
                "objection_theme": objection,
            }
        )

    return pd.DataFrame(rows)


def generate_portfolio_observations(seed: int = RANDOM_SEED) -> pd.DataFrame:
    """Raw observations for all 15 named portfolio concepts, concatenated."""
    rng = np.random.default_rng(seed)
    frames = [
        generate_observations(spec, rng, spec.concept_id, spec.concept_name)
        for spec in CONCEPT_CATALOG
    ]
    return pd.concat(frames, ignore_index=True)


# ── Ground-truth label rule (training population only) ────────────────────────
def _latent_to_outcome(lat: Latent, rng: np.random.Generator) -> str:
    """
    Map a synthetic concept's latent dials to a ground-truth commercial outcome.

    This is the *rule* the Random Forest must learn through the noisy feature
    representation. Label noise (~12%) is injected so the problem is not
    perfectly separable — this is what keeps the held-out accuracy honest.
    """
    readiness = (
        0.30 * lat.demand + 0.18 * lat.repeat + 0.20 * lat.revenue
        + 0.12 * lat.feasibility + 0.12 * lat.strategic + 0.08 * lat.breadth
    )

    if readiness >= 0.68 and lat.repeat >= 0.70 and lat.breadth >= 0.65:
        outcome = "Reusable Asset"
    elif readiness >= 0.64 and lat.revenue >= 0.62:
        outcome = "Customer Pilot"
    elif readiness >= 0.56 and lat.feasibility >= 0.60:
        outcome = "MVP Build"
    elif readiness >= 0.40:
        outcome = "Incubate"
    else:
        outcome = "Archive"

    # Label noise → flip to a neighboring outcome occasionally.
    if rng.random() < 0.12:
        idx = OUTCOMES.index(outcome)
        step = rng.choice([-1, 1])
        outcome = OUTCOMES[int(np.clip(idx + step, 0, len(OUTCOMES) - 1))]
    return outcome


def generate_training_population(
    n_concepts: int = 480, seed: int = RANDOM_SEED
) -> pd.DataFrame:
    """
    Build a labeled training population: one raw-observation set per synthetic
    concept, returned as a long observation frame PLUS a `true_outcome` column
    (constant within a concept). The feature pipeline aggregates this the same
    way it aggregates the portfolio, so training features match serving features.
    """
    rng = np.random.default_rng(seed + 1)  # distinct stream from portfolio
    frames = []
    for i in range(n_concepts):
        lat = _sample_latent(rng)
        cid = f"TR{i:04d}"
        obs = generate_observations(lat, rng, cid, f"Synthetic Concept {i}")
        obs["true_outcome"] = _latent_to_outcome(lat, rng)
        frames.append(obs)
    return pd.concat(frames, ignore_index=True)
