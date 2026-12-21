"""
SignalForce FastAPI application.

Endpoints
  GET  /health                 liveness + model status
  GET  /api/dashboard          KPIs, outcome/band counts, importance, leaderboard, model metrics
  GET  /api/concepts           ranked concept records (frontend ConceptConcept[])
  GET  /api/concepts/{id}      one concept + its explanation
  GET  /api/analytics          feature means, segment means, per-concept scores
  GET  /api/insights           explainable recommendation cards
  GET  /api/model              honest held-out evaluation metrics
  POST /api/analyze            score ad-hoc observations or a feature vector
  POST /api/upload             validate + score an uploaded observations CSV

The ML model is trained once at startup (lifespan) and held in app state.
CORS is open to the Vite dev origins; the frontend also proxies /api -> :8000.
"""

from __future__ import annotations

import io
import os
from contextlib import asynccontextmanager

import pandas as pd
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from . import __version__
from .domain import FEATURES
from .features import build_feature_frame, validate_observations
from .schemas import (
    AnalyzeRequest,
    AnalyzeResponse,
    HealthResponse,
    StorageHealthResponse,
    UploadResponse,
)
from .storage import get_storage
from .store import PortfolioStore

# Local dev origins used when SIGNALFORCE_CORS_ORIGINS is not set.
DEFAULT_ORIGINS = [
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]


def _allowed_origins() -> list[str]:
    """
    CORS origins, configurable for deployment without touching code.

    Set SIGNALFORCE_CORS_ORIGINS to a comma-separated list (e.g. the deployed
    CloudFront/site URL). Unset → the local dev origins above.
    """
    raw = os.getenv("SIGNALFORCE_CORS_ORIGINS", "").strip()
    if not raw:
        return DEFAULT_ORIGINS
    return [o.strip() for o in raw.split(",") if o.strip()]


ALLOWED_ORIGINS = _allowed_origins()


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Train the model + score the portfolio once, at startup.
    app.state.store = PortfolioStore.build()
    yield
    app.state.store = None


app = FastAPI(
    title="SignalForce API",
    description="AI/ML Commercialization Decision Engine",
    version=__version__,
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _store() -> PortfolioStore:
    store = getattr(app.state, "store", None)
    if store is None:
        raise HTTPException(status_code=503, detail="Model not ready — service starting up.")
    return store


# ── health ────────────────────────────────────────────────────────────────────
@app.get("/health", response_model=HealthResponse, tags=["system"])
@app.get("/api/health", response_model=HealthResponse, tags=["system"], include_in_schema=False)
def health() -> HealthResponse:
    store = getattr(app.state, "store", None)
    return HealthResponse(
        status="ok",
        service="signalforce-api",
        version=__version__,
        model_trained=store is not None and store.engine.model is not None,
        concepts_loaded=len(store.records) if store else 0,
    )


# ── storage health (S3 connectivity) ───────────────────────────────────────────
@app.get("/api/storage", response_model=StorageHealthResponse, tags=["system"])
def storage_health() -> StorageHealthResponse:
    return StorageHealthResponse(**get_storage().health())


# ── dashboard ──────────────────────────────────────────────────────────────────
@app.get("/api/dashboard", tags=["read"])
def dashboard() -> dict:
    return _store().dashboard()


# ── concepts ────────────────────────────────────────────────────────────────────
@app.get("/api/concepts", tags=["read"])
def concepts() -> dict:
    s = _store()
    return {"sample_mode": False, "concepts": s.records}


@app.get("/api/concepts/{concept_id}", tags=["read"])
def concept_detail(concept_id: str) -> dict:
    s = _store()
    rec = next((r for r in s.records if r["concept_id"].lower() == concept_id.lower()), None)
    if rec is None:
        raise HTTPException(status_code=404, detail=f"Concept '{concept_id}' not found.")
    pred = s.predictions[rec["concept_id"]]
    return {
        "sample_mode": False,
        "concept": rec,
        "explanation": pred.explanation,
        "feature_contributions": pred.feature_contributions,
    }


# ── analytics ────────────────────────────────────────────────────────────────────
@app.get("/api/analytics", tags=["read"])
def analytics() -> dict:
    return _store().analytics()


@app.get("/api/insights", tags=["read"])
def insights() -> dict:
    return {"sample_mode": False, "insights": _store().insights()}


@app.get("/api/model", tags=["read"])
def model_report() -> dict:
    return _store().model_report()


# ── analyze (ad-hoc scoring) ──────────────────────────────────────────────────
@app.post("/api/analyze", response_model=AnalyzeResponse, tags=["write"])
def analyze(req: AnalyzeRequest) -> AnalyzeResponse:
    s = _store()

    if req.observations:
        df = pd.DataFrame([o.model_dump() for o in req.observations])
        warnings = validate_observations(df)
        if any(w.startswith("Missing required columns") for w in warnings):
            raise HTTPException(status_code=422, detail=warnings)
        results = s.analyze_observations(df)
        return AnalyzeResponse(results=results)

    if req.feature_scores:
        missing = [f for f in FEATURES if f not in req.feature_scores]
        if missing:
            raise HTTPException(status_code=422, detail=f"Missing features: {', '.join(missing)}")
        # Build a one-row feature frame and score it directly through the engine.
        row = {f: float(req.feature_scores[f]) for f in FEATURES}
        frame = pd.DataFrame([row], index=[req.concept_id])
        frame["observation_count"] = 0
        if req.concept_name:
            frame["concept_name"] = req.concept_name
        preds = s.engine.predict_frame(frame)
        p = preds[0]
        return AnalyzeResponse(results=[{
            "concept_id": req.concept_id,
            "concept_name": req.concept_name or req.concept_id,
            "outcome": p.outcome,
            "runner_up": p.runner_up,
            "band": p.band,
            "readiness": p.readiness,
            "confidence": p.confidence,
            "needs_review": p.needs_review,
            "expected_value": p.expected_value,
            "outcome_probabilities": p.probabilities,
            "feature_scores": row,
            "feature_contributions": p.feature_contributions,
            "explanation": p.explanation,
        }])

    raise HTTPException(status_code=422, detail="Provide either 'observations' or 'feature_scores'.")


# ── upload (CSV ingestion) ────────────────────────────────────────────────────
@app.post("/api/upload", response_model=UploadResponse, tags=["write"])
async def upload(file: UploadFile = File(...)) -> UploadResponse:
    s = _store()
    if not file.filename or not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=422, detail="Please upload a .csv file.")

    raw = await file.read()
    try:
        df = pd.read_csv(io.BytesIO(raw))
    except Exception as exc:  # noqa: BLE001
        raise HTTPException(status_code=422, detail=f"Could not parse CSV: {exc}") from exc

    warnings = validate_observations(df)
    if any(w.startswith("Missing required columns") for w in warnings):
        raise HTTPException(status_code=422, detail=warnings)

    results = s.analyze_observations(df)
    dataset_id = f"upload_{abs(hash(file.filename)) % 100000}"

    # Persist to S3 (raw CSV + scored results). Failures degrade gracefully:
    # the scoring result is still returned, with the error surfaced in `storage`.
    storage = get_storage()
    raw_put = storage.put_raw_upload(raw, file.filename, dataset_id)
    results_put = storage.put_analysis_results(
        {"dataset_id": dataset_id, "source": file.filename, "results": results},
        dataset_id,
    )
    storage_block = {
        "persisted": bool(raw_put.ok),
        "bucket": raw_put.bucket,
        "raw_upload": raw_put.as_dict(),
        "analysis_results": results_put.as_dict(),
    }

    dataset = {
        "id": dataset_id,
        "name": file.filename,
        "rows": int(len(df)),
        "concepts": int(df["concept_id"].nunique()),
        "status": "ready",
        "source": file.filename,
        "warnings": len(warnings),
        # Real S3 object key when the upload was persisted (null otherwise).
        "s3_key": raw_put.key if raw_put.ok else None,
    }
    return UploadResponse(dataset=dataset, warnings=warnings, results=results, storage=storage_block)
