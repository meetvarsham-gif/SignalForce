"""
Tests for the S3 storage service and its API surface.

These stay fully offline: the suite runs with SIGNALFORCE_S3_ENABLED=0 (set in
conftest.py), and the one "happy path" write is exercised against a *mocked*
boto3 client — no network, no credentials, no real bucket.
"""

import io

from app.data import generate_portfolio_observations
from app.storage import (
    ANALYSIS_RESULTS_PREFIX,
    RAW_UPLOAD_PREFIX,
    SSE_ALGORITHM,
    S3Storage,
)


# ── disabled behaviour (how the whole test suite runs) ──────────────────────────
def test_disabled_put_degrades_gracefully():
    s = S3Storage(enabled=False)
    res = s.put_raw_upload(b"col\n1\n", "obs.csv", "ds1")
    assert res.ok is False
    assert res.error  # a human-readable reason, not an exception
    assert res.key.startswith(f"{RAW_UPLOAD_PREFIX}/")


def test_disabled_health():
    s = S3Storage(enabled=False)
    h = s.health()
    assert h["enabled"] is False
    assert h["connected"] is False
    assert h["sse"] == SSE_ALGORITHM
    assert h["bucket"] and h["region"]


def test_storage_endpoint(client):
    r = client.get("/api/storage")
    assert r.status_code == 200
    h = r.json()
    assert h["service"] == "s3"
    assert h["enabled"] is False          # disabled in the test environment
    assert h["connected"] is False
    assert h["sse"] == "AES256"


def test_upload_reports_storage_block(client):
    obs = generate_portfolio_observations()
    subset = obs[obs["concept_id"] == "SC01"]
    buf = io.StringIO()
    subset.to_csv(buf, index=False)
    files = {"file": ("obs.csv", buf.getvalue(), "text/csv")}
    r = client.post("/api/upload", files=files)
    assert r.status_code == 200
    body = r.json()
    # Scoring still succeeds even though S3 is off.
    assert body["results"]
    # Storage status is reported honestly (not persisted, no key).
    assert body["storage"]["persisted"] is False
    assert body["dataset"]["s3_key"] is None


# ── happy path against a mocked client (no real AWS) ────────────────────────────
class _FakeClient:
    """Minimal stand-in for a boto3 S3 client that records put_object calls."""

    def __init__(self):
        self.calls = []

    def put_object(self, **kwargs):
        self.calls.append(kwargs)
        return {"ETag": '"fake-etag"'}

    def head_bucket(self, **kwargs):
        return {}


def test_put_raw_upload_with_mocked_client():
    s = S3Storage(enabled=True)
    fake = _FakeClient()
    s._client = fake  # inject — bypasses boto3 session/credentials entirely

    res = s.put_raw_upload(b"concept_id\nSC01\n", "demo feedback.csv", "ds42")

    assert res.ok is True
    assert res.key.startswith(f"{RAW_UPLOAD_PREFIX}/")
    assert res.key.endswith("_ds42_demo feedback.csv")
    assert res.uri == f"s3://{s.bucket}/{res.key}"
    assert res.size == len(b"concept_id\nSC01\n")
    # Correct bucket, prefix, content-type and AES-256 encryption were requested.
    (call,) = fake.calls
    assert call["Bucket"] == s.bucket
    assert call["ContentType"] == "text/csv"
    assert call["ServerSideEncryption"] == "AES256"


def test_put_analysis_results_with_mocked_client():
    s = S3Storage(enabled=True)
    fake = _FakeClient()
    s._client = fake

    res = s.put_analysis_results({"dataset_id": "ds42", "results": [1, 2, 3]}, "ds42")

    assert res.ok is True
    assert res.key.startswith(f"{ANALYSIS_RESULTS_PREFIX}/")
    assert res.key.endswith("_ds42.json")
    (call,) = fake.calls
    assert call["ContentType"] == "application/json"
    assert call["ServerSideEncryption"] == "AES256"


def test_health_with_mocked_client():
    s = S3Storage(enabled=True)
    s._client = _FakeClient()
    h = s.health()
    assert h["connected"] is True
    assert h["detail"] == "Bucket reachable."
