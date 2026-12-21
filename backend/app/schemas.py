"""Pydantic request/response schemas for the SignalForce API."""

from __future__ import annotations

from typing import Any

from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    service: str
    version: str
    model_trained: bool
    concepts_loaded: int


class ObservationRow(BaseModel):
    """A single raw customer-interaction observation (schema-flexible)."""
    concept_id: str
    concept_name: str | None = None
    segment: str
    observation_type: str = "demo"
    demo_interest: float = 0.0
    decision_maker_present: bool = False
    followup_requested: bool = False
    active_days: int = 0
    sessions: int = 0
    feature_depth: float = 0.0
    budget_signal: float = 0.0
    willingness_to_pay: float = 0.0
    procurement_stage: int = 0
    sentiment: float = 0.0
    objection_theme: str = "none"


class AnalyzeRequest(BaseModel):
    """
    Score ad-hoc data. Either provide raw `observations`, or a single
    concept's `feature_scores` (0..100) to score directly.
    """
    observations: list[ObservationRow] | None = None
    feature_scores: dict[str, float] | None = Field(
        default=None, description="Map of the 8 feature names -> 0..100 values"
    )
    concept_id: str = "AD-HOC"
    concept_name: str | None = None


class AnalyzeResponse(BaseModel):
    sample_mode: bool = False
    results: list[dict[str, Any]]


class UploadResponse(BaseModel):
    sample_mode: bool = False
    dataset: dict[str, Any]
    warnings: list[str]
    results: list[dict[str, Any]]
    # Real S3 persistence outcome (object keys + status), or a graceful error
    # block if AWS was unavailable. Scoring succeeds regardless.
    storage: dict[str, Any] | None = None


class StorageHealthResponse(BaseModel):
    """Live S3 connectivity indicator."""
    service: str = "s3"
    enabled: bool
    bucket: str
    region: str
    sse: str
    connected: bool
    detail: str | None = None
