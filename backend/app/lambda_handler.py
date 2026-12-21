"""
AWS Lambda entry point for the SignalForce FastAPI app.

This module is used *only* when running inside Lambda. It wraps the existing
ASGI `app` (unchanged) with Mangum, which translates API Gateway events into
ASGI calls and back. Importing this module has no effect on local runs — local
development continues to use `uvicorn app.api:app` directly.

Notes
  • `lifespan="auto"` lets Mangum run the FastAPI lifespan on cold start. The
    lifespan loads the pre-trained model artifact baked into the image at build
    time (see build_model.py / Dockerfile) rather than retraining — this keeps
    cold start sub-second. If no artifact is present (e.g. local dev) it falls
    back to training in-process, so the ML outputs are identical either way.
  • Credentials are provided by the Lambda execution role at runtime — nothing is
    read from a credentials file and nothing is hardcoded here.
"""

from __future__ import annotations

from mangum import Mangum

from .api import app

# API Gateway → ASGI adapter. `handler` is the Lambda function entry point
# referenced by the container CMD (app.lambda_handler.handler).
handler = Mangum(app, lifespan="auto")
