"""
Feature engineering for SignalForce.

Collapses a long frame of raw customer-interaction observations into one row
per concept carrying the eight engineered features — each on a 0..100 scale so
they are directly comparable in the UI radar / bars.

The eight features (domain.FEATURES order):
  demand_intensity   — strength & volume of expressed demand in demos
  repeatability      — durable, repeated usage in sandbox (stickiness)
  engagement_depth   — how deeply customers engage (sessions, feature breadth)
  segment_similarity — how evenly demand spans Enterprise / Mid-Market / SMB
  revenue_potential  — commercial buying signals (budget, WTP, procurement)
  feasibility        — delivery feasibility proxy (sandbox depth & completion)
  strategic_fit      — decision-maker presence & strategic sentiment
  confidence         — evidence sufficiency (volume + signal agreement)

`confidence` here is an *evidence-quality* feature (how much we trust the row),
distinct from the model's prediction confidence computed later in the ML engine.
"""

from __future__ import annotations

import numpy as np
import pandas as pd

from .domain import FEATURES, SEGMENTS

# Columns the pipeline requires in an uploaded/raw observation frame.
REQUIRED_COLUMNS: list[str] = [
    "concept_id",
    "segment",
    "observation_type",
    "demo_interest",
    "active_days",
    "sessions",
    "feature_depth",
    "budget_signal",
    "willingness_to_pay",
    "procurement_stage",
    "sentiment",
]


def validate_observations(df: pd.DataFrame) -> list[str]:
    """Return a list of human-readable validation warnings (empty == clean)."""
    warnings: list[str] = []
    missing = [c for c in REQUIRED_COLUMNS if c not in df.columns]
    if missing:
        warnings.append(f"Missing required columns: {', '.join(missing)}")
        return warnings  # can't go further without the core columns

    if df.empty:
        warnings.append("Dataset contains no rows.")
    if df["concept_id"].nunique() == 0:
        warnings.append("No concept_id values found.")

    bad_segments = set(df["segment"].dropna().unique()) - set(SEGMENTS)
    if bad_segments:
        warnings.append(f"Unknown segment values ignored: {', '.join(map(str, bad_segments))}")

    thin = (
        df.groupby("concept_id").size().loc[lambda s: s < 10].index.tolist()
    )
    if thin:
        warnings.append(f"{len(thin)} concept(s) have fewer than 10 observations — scores may be noisy.")
    return warnings


def _scale01_to_100(x: float) -> float:
    return float(np.clip(x, 0.0, 1.0) * 100.0)


def _segment_similarity(group: pd.DataFrame) -> float:
    """
    1 - normalized spread of mean demo_interest across the three segments.

    Even demand across segments → ~1.0 (high similarity). Demand concentrated in
    one segment → lower. Robust to a missing segment (treated as 0 demand).
    """
    per_seg = group.groupby("segment")["demo_interest"].mean()
    vals = np.array([per_seg.get(seg, 0.0) for seg in SEGMENTS], dtype=float)
    if vals.sum() == 0:
        return 0.0
    # Coefficient-of-variation style spread, mapped so even → high.
    mean = vals.mean()
    spread = vals.std() / (mean + 1e-9)
    return float(np.clip(1.0 - spread, 0.0, 1.0))


def compute_concept_features(group: pd.DataFrame) -> dict[str, float]:
    """Compute the eight features (0..100) for one concept's observations."""
    n = len(group)

    # demand_intensity: mean demo interest lifted by follow-up / volume.
    demo_interest = group["demo_interest"].mean()
    followup_rate = group.get("followup_requested", pd.Series([False] * n)).mean()
    demand = 0.72 * demo_interest + 0.28 * followup_rate

    # repeatability: durable usage — active days + sessions, normalized.
    active = (group["active_days"] / 60.0).clip(0, 1).mean()
    sessions = (group["sessions"] / 25.0).clip(0, 1).mean()
    repeatability = 0.6 * active + 0.4 * sessions

    # engagement_depth: feature breadth + sandbox session intensity.
    engagement = 0.6 * group["feature_depth"].mean() + 0.4 * sessions

    # revenue_potential: budget + willingness-to-pay + procurement progress.
    procurement = (group["procurement_stage"] / 4.0).clip(0, 1).mean()
    revenue = (
        0.4 * group["budget_signal"].mean()
        + 0.35 * group["willingness_to_pay"].mean()
        + 0.25 * procurement
    )

    # feasibility: sandbox depth signals buildability; penalize integration objections.
    integ_objections = (
        group.get("objection_theme", pd.Series(["none"] * n)) == "integration_effort"
    ).mean()
    feasibility = np.clip(0.75 * group["feature_depth"].mean() + 0.25 * active - 0.3 * integ_objections, 0, 1)

    # strategic_fit: decision-maker presence + positive sentiment.
    dm_present = group.get("decision_maker_present", pd.Series([False] * n)).mean()
    sentiment01 = (group["sentiment"].mean() + 1.0) / 2.0  # [-1,1] -> [0,1]
    strategic = 0.55 * dm_present + 0.45 * sentiment01

    # segment_similarity
    seg_sim = _segment_similarity(group)

    # confidence (evidence quality): more observations + internal agreement.
    volume_factor = np.clip(np.log1p(n) / np.log1p(120), 0, 1)
    agreement = 1.0 - group["demo_interest"].std(ddof=0) if n > 1 else 0.6
    agreement = float(np.clip(agreement, 0, 1))
    confidence = 0.6 * volume_factor + 0.4 * agreement

    raw = {
        "demand_intensity": demand,
        "repeatability": repeatability,
        "engagement_depth": engagement,
        "segment_similarity": seg_sim,
        "revenue_potential": revenue,
        "feasibility": float(feasibility),
        "strategic_fit": strategic,
        "confidence": confidence,
    }
    return {k: round(_scale01_to_100(v), 2) for k, v in raw.items()}


def build_feature_frame(observations: pd.DataFrame) -> pd.DataFrame:
    """
    Aggregate a long observation frame into one feature row per concept.

    Returns a DataFrame indexed by concept_id with the eight FEATURES columns,
    plus carried-through descriptive columns (concept_name, observation_count)
    and, when present, the `true_outcome` label used for training.
    """
    records = []
    has_label = "true_outcome" in observations.columns
    for cid, group in observations.groupby("concept_id", sort=False):
        feats = compute_concept_features(group)
        rec = {"concept_id": cid, **feats, "observation_count": int(len(group))}
        if "concept_name" in group.columns:
            rec["concept_name"] = group["concept_name"].iloc[0]
        if has_label:
            rec["true_outcome"] = group["true_outcome"].iloc[0]
        records.append(rec)

    frame = pd.DataFrame.from_records(records).set_index("concept_id")
    # Guarantee canonical feature column order.
    ordered = FEATURES + [c for c in frame.columns if c not in FEATURES]
    return frame[ordered]


def segment_readiness(group: pd.DataFrame) -> dict[str, float]:
    """Per-segment readiness proxy (0..100) for a concept — used by the UI."""
    out: dict[str, float] = {}
    for seg in SEGMENTS:
        sub = group[group["segment"] == seg]
        if len(sub) == 0:
            out[seg] = 0.0
            continue
        score = (
            0.4 * sub["demo_interest"].mean()
            + 0.3 * (sub["active_days"] / 60.0).clip(0, 1).mean()
            + 0.3 * sub["budget_signal"].mean()
        )
        out[seg] = round(_scale01_to_100(score), 1)
    return out
