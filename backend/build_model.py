"""
Pre-train the SignalForce Random Forest and bake the artifact into the image.

Run at Docker build time (see Dockerfile). Training the model here — once, at
build — means the Lambda cold start only has to deserialize a fitted model
instead of running the full train + cross-val + permutation-importance pipeline
on every cold start.

The artifact is written to app/artifacts/model.joblib by default, which ships
inside the container next to the `app` package. Override the destination with
SIGNALFORCE_MODEL_PATH.

Usage:
    python build_model.py
"""

from __future__ import annotations

import sys
from pathlib import Path

from app.ml import DEFAULT_MODEL_PATH, MLEngine


def main() -> int:
    dest = Path(DEFAULT_MODEL_PATH)
    print(f"Training SignalForce model (this runs once, at build time)...")
    engine = MLEngine().train()
    engine.save(dest)
    e = engine.evaluation
    assert e is not None
    size_kb = dest.stat().st_size / 1024
    print(
        f"Saved model artifact -> {dest} ({size_kb:.0f} KB)\n"
        f"  held-out accuracy={e.accuracy}  macro_f1={e.macro_f1}  "
        f"cv_acc={e.cv_accuracy_mean}±{e.cv_accuracy_std}  "
        f"n_train={e.n_train} n_test={e.n_test}"
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
