"""
Domain constants for the SignalForce commercialization engine.

These mirror the frontend contract exactly (src/lib/types.ts):
  - five commercial OUTCOMES
  - eight engineered FEATURES
  - three customer SEGMENTS
  - three decision BANDS

Keeping this in one module means the data generator, feature pipeline,
ML engine and API all speak the same vocabulary.
"""

from __future__ import annotations

# ── The five commercial outcomes (the ML target classes) ──────────────────────
OUTCOMES: list[str] = [
    "MVP Build",
    "Customer Pilot",
    "Reusable Asset",
    "Incubate",
    "Archive",
]

# ── The eight engineered features (model inputs), in canonical order ──────────
FEATURES: list[str] = [
    "demand_intensity",
    "repeatability",
    "engagement_depth",
    "segment_similarity",
    "revenue_potential",
    "feasibility",
    "strategic_fit",
    "confidence",
]

FEATURE_LABELS: dict[str, str] = {
    "demand_intensity": "Demand Intensity",
    "repeatability": "Repeatability",
    "engagement_depth": "Engagement Depth",
    "segment_similarity": "Segment Similarity",
    "revenue_potential": "Revenue Potential",
    "feasibility": "Feasibility",
    "strategic_fit": "Strategic Fit",
    "confidence": "Confidence",
}

# ── Customer segments ─────────────────────────────────────────────────────────
SEGMENTS: list[str] = ["Enterprise", "Mid-Market", "SMB"]

# ── Decision bands (how outcomes roll up for executive view) ──────────────────
BANDS: list[str] = ["Advance", "Incubate", "Retire"]

OUTCOME_TO_BAND: dict[str, str] = {
    "MVP Build": "Advance",
    "Customer Pilot": "Advance",
    "Reusable Asset": "Advance",
    "Incubate": "Incubate",
    "Archive": "Retire",
}

# Expected annual value anchors per outcome (USD). Used to estimate pipeline
# value from predicted outcome + readiness. Deliberately coarse; the real
# number a user cares about is the ranking, not the dollar precision.
OUTCOME_VALUE_ANCHOR: dict[str, float] = {
    "MVP Build": 1_400_000,
    "Customer Pilot": 2_600_000,
    "Reusable Asset": 3_000_000,
    "Incubate": 650_000,
    "Archive": 120_000,
}

# Confidence below this (max class probability, 0..1) → flag for human review.
REVIEW_CONFIDENCE_THRESHOLD: float = 0.55

# Random seed used across data generation + model training for reproducibility.
RANDOM_SEED: int = 42
