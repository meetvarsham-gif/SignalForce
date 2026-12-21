"""
AWS S3 storage service for SignalForce.

A thin, modular wrapper around a boto3 S3 client. It is the *only* place the app
talks to AWS, so the rest of the codebase stays cloud-agnostic and testable.

Design goals
  • Credentials are resolved from the ambient AWS environment (the AWS CLI's
    authenticated session / env vars / instance role). Nothing is hardcoded.
  • Every AWS call is wrapped so a missing/expired credential or an unreachable
    bucket degrades gracefully: the API keeps working and reports the failure
    instead of crashing the request.
  • Objects are written under organised prefixes with AES-256 server-side
    encryption (matching the bucket's default) and the real object key is
    returned to the caller.

Toggle with env vars:
  SIGNALFORCE_S3_ENABLED   "1"/"0"  (default "1"; tests set "0" to stay offline)
  SIGNALFORCE_S3_BUCKET    bucket name (default signalforce-data-110704116882)
  AWS_REGION               region    (default ap-south-1)
"""

from __future__ import annotations

import json
import os
from dataclasses import dataclass
from datetime import datetime, timezone
from functools import lru_cache
from typing import Any

# boto3 is a declared dependency, but import defensively so the app can still
# boot (with S3 reported "unavailable") if the library is somehow missing.
try:
    import boto3
    from botocore.exceptions import BotoCoreError, ClientError, NoCredentialsError
    _BOTO_IMPORT_ERROR: Exception | None = None
except Exception as exc:  # noqa: BLE001
    boto3 = None  # type: ignore[assignment]
    BotoCoreError = ClientError = NoCredentialsError = Exception  # type: ignore[misc,assignment]
    _BOTO_IMPORT_ERROR = exc


DEFAULT_BUCKET = "signalforce-data-110704116882"
DEFAULT_REGION = "ap-south-1"
SSE_ALGORITHM = "AES256"

RAW_UPLOAD_PREFIX = "raw-uploads"
ANALYSIS_RESULTS_PREFIX = "analysis-results"


def _enabled() -> bool:
    return os.getenv("SIGNALFORCE_S3_ENABLED", "1").strip() not in ("0", "false", "False", "")


def _bucket() -> str:
    return os.getenv("SIGNALFORCE_S3_BUCKET", DEFAULT_BUCKET)


def _region() -> str:
    return os.getenv("AWS_REGION") or os.getenv("AWS_DEFAULT_REGION") or DEFAULT_REGION


def _utc_stamp() -> str:
    # e.g. 20261221T174233Z — sortable, filename-safe
    return datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")


@dataclass
class PutResult:
    """Outcome of a single object write — never raises; always inspectable."""
    ok: bool
    key: str | None = None
    bucket: str | None = None
    uri: str | None = None
    size: int | None = None
    error: str | None = None

    def as_dict(self) -> dict[str, Any]:
        return {
            "ok": self.ok,
            "key": self.key,
            "bucket": self.bucket,
            "uri": self.uri,
            "size": self.size,
            "error": self.error,
        }


class S3Storage:
    """Modular S3 gateway. One instance is shared via `get_storage()`."""

    def __init__(self, bucket: str | None = None, region: str | None = None, enabled: bool | None = None):
        self.bucket = bucket or _bucket()
        self.region = region or _region()
        self.enabled = _enabled() if enabled is None else enabled
        self._client = None
        self._client_error: str | None = None

    # ── client lifecycle ────────────────────────────────────────────────────
    @property
    def configured(self) -> bool:
        """True when S3 is switched on and boto3 is importable."""
        return self.enabled and boto3 is not None

    def _get_client(self):
        """Lazily build (and cache) the boto3 client. Returns None on failure."""
        if not self.configured:
            if boto3 is None and _BOTO_IMPORT_ERROR is not None:
                self._client_error = f"boto3 unavailable: {_BOTO_IMPORT_ERROR}"
            elif not self.enabled:
                self._client_error = "S3 disabled (SIGNALFORCE_S3_ENABLED=0)"
            return None
        if self._client is None:
            try:
                session = boto3.Session(region_name=self.region)
                self._client = session.client("s3")
                self._client_error = None
            except Exception as exc:  # noqa: BLE001
                self._client = None
                self._client_error = f"{type(exc).__name__}: {exc}"
        return self._client

    # ── health ────────────────────────────────────────────────────────────────
    def health(self) -> dict[str, Any]:
        """
        Live connectivity probe. Does a cheap head_bucket when possible.
        Always returns a dict (never raises) so the endpoint is safe.
        """
        base: dict[str, Any] = {
            "service": "s3",
            "enabled": self.enabled,
            "bucket": self.bucket,
            "region": self.region,
            "sse": SSE_ALGORITHM,
            "connected": False,
            "detail": None,
        }
        if not self.enabled:
            base["detail"] = "S3 integration disabled by configuration."
            return base
        client = self._get_client()
        if client is None:
            base["detail"] = self._client_error or "S3 client could not be created."
            return base
        try:
            client.head_bucket(Bucket=self.bucket)
            base["connected"] = True
            base["detail"] = "Bucket reachable."
        except NoCredentialsError:
            base["detail"] = "No AWS credentials found in the environment."
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "ClientError")
            base["detail"] = f"Bucket check failed ({code})."
        except BotoCoreError as exc:
            base["detail"] = f"AWS connection error: {type(exc).__name__}."
        except Exception as exc:  # noqa: BLE001
            base["detail"] = f"Unexpected error: {type(exc).__name__}."
        return base

    # ── writes ────────────────────────────────────────────────────────────────
    def _put(self, key: str, body: bytes, content_type: str) -> PutResult:
        if not self.enabled:
            return PutResult(ok=False, key=key, bucket=self.bucket,
                             error="S3 integration disabled by configuration.")
        client = self._get_client()
        if client is None:
            return PutResult(ok=False, key=key, bucket=self.bucket,
                             error=self._client_error or "S3 client unavailable.")
        try:
            client.put_object(
                Bucket=self.bucket,
                Key=key,
                Body=body,
                ContentType=content_type,
                ServerSideEncryption=SSE_ALGORITHM,
            )
            return PutResult(
                ok=True, key=key, bucket=self.bucket,
                uri=f"s3://{self.bucket}/{key}", size=len(body),
            )
        except NoCredentialsError:
            return PutResult(ok=False, key=key, bucket=self.bucket,
                             error="No AWS credentials found in the environment.")
        except ClientError as exc:
            code = exc.response.get("Error", {}).get("Code", "ClientError")
            return PutResult(ok=False, key=key, bucket=self.bucket,
                             error=f"S3 rejected the upload ({code}).")
        except BotoCoreError as exc:
            return PutResult(ok=False, key=key, bucket=self.bucket,
                             error=f"AWS connection error: {type(exc).__name__}.")
        except Exception as exc:  # noqa: BLE001
            return PutResult(ok=False, key=key, bucket=self.bucket,
                             error=f"Unexpected error: {type(exc).__name__}.")

    def put_raw_upload(self, data: bytes, filename: str, dataset_id: str) -> PutResult:
        """Store an uploaded CSV verbatim under raw-uploads/."""
        safe = os.path.basename(filename or "upload.csv").replace("/", "_").replace("\\", "_")
        key = f"{RAW_UPLOAD_PREFIX}/{_utc_stamp()}_{dataset_id}_{safe}"
        return self._put(key, data, "text/csv")

    def put_analysis_results(self, results: Any, dataset_id: str) -> PutResult:
        """Store the scored analysis results as JSON under analysis-results/."""
        key = f"{ANALYSIS_RESULTS_PREFIX}/{_utc_stamp()}_{dataset_id}.json"
        payload = json.dumps(results, default=str, indent=2).encode("utf-8")
        return self._put(key, payload, "application/json")


@lru_cache(maxsize=1)
def get_storage() -> S3Storage:
    """Process-wide singleton (cheap: the boto3 client itself is lazy)."""
    return S3Storage()
