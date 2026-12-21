"""
Shared pytest fixtures.

A single module-scoped FastAPI TestClient — the lifespan trains the model once
and all endpoint tests share it (training takes a few seconds, so re-training
per test would be wasteful).

S3 is disabled for the whole suite (SIGNALFORCE_S3_ENABLED=0) so tests never
touch AWS or require credentials — they stay hermetic and offline.
"""

import os

os.environ.setdefault("SIGNALFORCE_S3_ENABLED", "0")

import pytest
from fastapi.testclient import TestClient

from app.api import app


@pytest.fixture(scope="session")
def client():
    with TestClient(app) as c:  # triggers lifespan → model trains
        yield c
