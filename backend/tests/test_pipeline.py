"""Unit tests for the data → features → ML pipeline (no HTTP)."""

import numpy as np

from app.data import generate_portfolio_observations, generate_training_population
from app.domain import FEATURES, OUTCOMES, SEGMENTS
from app.features import build_feature_frame, validate_observations
from app.ml import MLEngine


def test_portfolio_has_15_concepts():
    obs = generate_portfolio_observations()
    assert obs["concept_id"].nunique() == 15
    assert set(obs["segment"].unique()) <= set(SEGMENTS)
    assert len(obs) > 500  # meaningful volume


def test_feature_frame_shape_and_range():
    obs = generate_portfolio_observations()
    ff = build_feature_frame(obs)
    assert ff.shape[0] == 15
    for f in FEATURES:
        assert f in ff.columns
        assert ff[f].between(0, 100).all(), f"{f} out of 0..100 range"


def test_validation_clean_on_generated_data():
    obs = generate_portfolio_observations()
    assert validate_observations(obs) == []


def test_validation_flags_missing_columns():
    obs = generate_portfolio_observations().drop(columns=["budget_signal"])
    warnings = validate_observations(obs)
    assert any("Missing required columns" in w for w in warnings)


def test_training_population_is_labeled():
    pop = generate_training_population(n_concepts=60)
    assert "true_outcome" in pop.columns
    assert set(pop["true_outcome"].unique()) <= set(OUTCOMES)


def test_model_trains_and_reports_real_metrics():
    eng = MLEngine().train(n_concepts=240)
    e = eng.evaluation
    assert e is not None
    # Must clearly beat the majority-class baseline (~34%) on a 5-class problem.
    assert e.accuracy > 0.45
    assert 0.0 <= e.macro_f1 <= 1.0
    assert e.n_test > 0 and e.n_train > 0
    assert len(eng.feature_importance) == len(FEATURES)
    # importances are a real distribution summing to ~1 (4-decimal rounding)
    assert abs(sum(d["importance"] for d in eng.feature_importance) - 1.0) < 1e-3


def test_predictions_are_well_formed():
    eng = MLEngine().train(n_concepts=240)
    obs = generate_portfolio_observations()
    preds = eng.predict_frame(build_feature_frame(obs))
    assert len(preds) == 15
    for p in preds:
        assert p.outcome in OUTCOMES
        assert p.runner_up in OUTCOMES
        assert 0 <= p.readiness <= 100
        assert 0 <= p.confidence <= 100
        # probabilities sum to ~1 (4-decimal rounding)
        assert abs(sum(p.probabilities.values()) - 1.0) < 1e-3
        # explanation is populated
        assert p.explanation["headline"]
        assert p.explanation["opportunities"]


def test_feature_contributions_cover_all_features():
    eng = MLEngine().train(n_concepts=240)
    obs = generate_portfolio_observations()
    preds = eng.predict_frame(build_feature_frame(obs))
    for p in preds:
        assert set(p.feature_contributions.keys()) == set(FEATURES)
        assert all(np.isfinite(v) for v in p.feature_contributions.values())
