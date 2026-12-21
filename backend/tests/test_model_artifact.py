"""
Tests for the pre-trained model artifact path (the Lambda cold-start fix).

These guard the save/load round-trip and the PortfolioStore artifact-vs-train
branch, so predictions/metrics from a loaded artifact match an in-process train.
"""

import numpy as np

from app.data import generate_portfolio_observations
from app.domain import FEATURES, OUTCOMES
from app.features import build_feature_frame
from app.ml import MLEngine
from app.store import PortfolioStore


def test_save_load_roundtrip_preserves_predictions(tmp_path):
    engine = MLEngine().train()
    dest = tmp_path / "model.joblib"
    engine.save(dest)
    assert dest.exists()

    loaded = MLEngine.load(dest)
    # Serving surface is carried over.
    assert loaded.model is not None
    assert loaded.evaluation == engine.evaluation
    assert loaded.feature_importance == engine.feature_importance
    assert loaded.n_estimators == engine.n_estimators

    # Predictions are identical to the freshly-trained engine.
    ff = build_feature_frame(generate_portfolio_observations())
    orig = engine.predict_frame(ff)
    again = loaded.predict_frame(ff)
    assert [p.outcome for p in orig] == [p.outcome for p in again]
    assert [p.readiness for p in orig] == [p.readiness for p in again]
    for p in again:
        assert p.outcome in OUTCOMES
        assert set(p.feature_contributions.keys()) == set(FEATURES)
        assert all(np.isfinite(v) for v in p.feature_contributions.values())


def test_load_rejects_version_mismatch(tmp_path):
    import joblib

    bad = tmp_path / "bad.joblib"
    joblib.dump({"artifact_version": 999, "model": None}, bad)
    try:
        MLEngine.load(bad)
        assert False, "expected version mismatch to raise"
    except ValueError as exc:
        assert "version" in str(exc).lower()


def test_store_uses_artifact_when_present(tmp_path, monkeypatch):
    # Build an artifact at a temp path and point the store at it.
    dest = tmp_path / "model.joblib"
    MLEngine().train().save(dest)
    monkeypatch.setattr("app.store.DEFAULT_MODEL_PATH", str(dest))

    store = PortfolioStore.build()  # seed=None → should LOAD, not train
    assert store.engine.model is not None
    assert len(store.records) == 15
    # Model report still surfaces real held-out metrics from the artifact.
    report = store.model_report()
    assert report["algorithm"] == "RandomForestClassifier"
    assert 0.0 <= report["accuracy"] <= 1.0
