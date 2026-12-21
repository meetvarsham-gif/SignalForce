"""HTTP tests for all SignalForce API endpoints via FastAPI TestClient."""

import io

from app.data import generate_portfolio_observations
from app.domain import FEATURES, OUTCOMES


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200
    body = r.json()
    assert body["status"] == "ok"
    assert body["model_trained"] is True
    assert body["concepts_loaded"] == 15


def test_dashboard(client):
    r = client.get("/api/dashboard")
    assert r.status_code == 200
    d = r.json()
    assert d["kpis"]["total_concepts"] == 15
    assert sum(d["outcome_counts"].values()) == 15
    assert len(d["leaderboard"]) == 15
    # real model metrics present
    assert 0 <= d["model"]["accuracy"] <= 1
    assert len(d["feature_importance"]) == len(FEATURES)
    # leaderboard is ranked by readiness (descending)
    reads = [c["readiness"] for c in d["leaderboard"]]
    assert reads == sorted(reads, reverse=True)


def test_concepts_list(client):
    r = client.get("/api/concepts")
    assert r.status_code == 200
    concepts = r.json()["concepts"]
    assert len(concepts) == 15
    c0 = concepts[0]
    # frontend contract fields present
    for key in ("concept_id", "outcome", "band", "readiness", "confidence",
                "feature_scores", "outcome_probabilities", "segment_readiness"):
        assert key in c0
    assert c0["outcome"] in OUTCOMES


def test_concept_detail_and_404(client):
    r = client.get("/api/concepts/SC01")
    assert r.status_code == 200
    body = r.json()
    assert body["concept"]["concept_id"] == "SC01"
    assert body["explanation"]["headline"]
    assert set(body["feature_contributions"].keys()) == set(FEATURES)

    assert client.get("/api/concepts/NOPE").status_code == 404


def test_analytics(client):
    r = client.get("/api/analytics")
    assert r.status_code == 200
    a = r.json()
    assert set(a["feature_means"].keys()) == set(FEATURES)
    assert len(a["concepts"]) == 15


def test_insights(client):
    r = client.get("/api/insights")
    assert r.status_code == 200
    ins = r.json()["insights"]
    assert len(ins) == 15
    assert all(i["headline"] and i["rationale"] for i in ins)


def test_model_report(client):
    r = client.get("/api/model")
    assert r.status_code == 200
    m = r.json()
    assert m["algorithm"] == "RandomForestClassifier"
    assert 0 <= m["accuracy"] <= 1
    assert len(m["classes"]) >= 4
    assert len(m["confusion_matrix"]) == len(m["classes"])


def test_analyze_feature_vector(client):
    payload = {
        "concept_id": "AD-HOC",
        "concept_name": "Test Concept",
        "feature_scores": {f: 80.0 for f in FEATURES},
    }
    r = client.post("/api/analyze", json=payload)
    assert r.status_code == 200
    res = r.json()["results"][0]
    assert res["outcome"] in OUTCOMES
    # 4-decimal rounding → tolerate rounding drift across 5 classes
    assert abs(sum(res["outcome_probabilities"].values()) - 1.0) < 1e-3
    assert res["explanation"]["headline"]


def test_analyze_requires_input(client):
    r = client.post("/api/analyze", json={"concept_id": "X"})
    assert r.status_code == 422


def test_analyze_observations(client):
    obs = generate_portfolio_observations()
    rows = obs[obs["concept_id"] == "SC01"].to_dict(orient="records")
    r = client.post("/api/analyze", json={"observations": rows})
    assert r.status_code == 200
    assert len(r.json()["results"]) == 1


def test_upload_csv(client):
    obs = generate_portfolio_observations()
    subset = obs[obs["concept_id"].isin(["SC01", "SC02"])]
    buf = io.StringIO()
    subset.to_csv(buf, index=False)
    files = {"file": ("obs.csv", buf.getvalue(), "text/csv")}
    r = client.post("/api/upload", files=files)
    assert r.status_code == 200
    body = r.json()
    assert body["dataset"]["concepts"] == 2
    assert body["dataset"]["status"] == "ready"
    assert len(body["results"]) == 2


def test_upload_rejects_non_csv(client):
    files = {"file": ("notes.txt", "hello", "text/plain")}
    r = client.post("/api/upload", files=files)
    assert r.status_code == 422


def test_upload_rejects_bad_schema(client):
    files = {"file": ("bad.csv", "a,b,c\n1,2,3", "text/csv")}
    r = client.post("/api/upload", files=files)
    assert r.status_code == 422
