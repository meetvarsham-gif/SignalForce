# SignalForce — Backend

AI/ML Commercialization Decision Engine. FastAPI service that generates fresh
synthetic customer-interaction data, engineers 8 features, trains a Random
Forest to classify concepts into 5 commercial outcomes, and serves honest,
explainable predictions to the frontend.

## Stack
Python 3.14 · FastAPI · pandas · NumPy · scikit-learn · boto3 (AWS, later)

## Layout
```
app/
  domain.py     constants: 5 outcomes, 8 features, 3 segments, bands (mirrors frontend types)
  data.py       synthetic data generation (15 portfolio concepts + labeled training population)
  features.py   raw observations -> 8 engineered features (0..100), validation
  ml.py         RandomForest engine: training, held-out metrics, readiness/confidence, XAI
  store.py      service layer -> frontend-shaped concept records + read models
  schemas.py    pydantic request/response models
  api.py        FastAPI app, CORS, 7 endpoints
run.py          dev entry point (uvicorn on 127.0.0.1:8000)
tests/          pytest: pipeline unit tests + HTTP endpoint tests
```

## Run
```powershell
# from repo root, venv at ../.venv
..\.venv\Scripts\python.exe run.py          # http://127.0.0.1:8000
..\.venv\Scripts\python.exe -m pytest -q    # tests
```
Interactive docs at http://127.0.0.1:8000/docs

## Endpoints
| Method | Path | Purpose |
|---|---|---|
| GET  | `/health` (+ `/api/health`) | liveness + model status |
| GET  | `/api/dashboard` | KPIs, outcome/band counts, feature importance, leaderboard, model metrics |
| GET  | `/api/concepts` | ranked concept records (frontend contract) |
| GET  | `/api/concepts/{id}` | one concept + explanation + feature contributions |
| GET  | `/api/analytics` | feature means, segment means, per-concept scores |
| GET  | `/api/insights` | explainable recommendation cards |
| GET  | `/api/model` | honest held-out evaluation metrics |
| POST | `/api/analyze` | score ad-hoc observations or a feature vector |
| POST | `/api/upload` | validate + score an uploaded observations CSV |

## Honesty notes
- No fabricated accuracy. Metrics (accuracy, macro/weighted F1, Cohen's κ,
  5-fold CV) come from a stratified 25% held-out test split, computed at
  startup and surfaced via `/api/model` and `/api/dashboard`.
- Label noise (~12%) is injected into the training population so the problem is
  not trivially separable and reported metrics are realistic.
- Explanations are deterministic, derived from the actual fitted trees
  (per-path local attribution toward the predicted class) — not canned text.
- All data is generated fresh from NumPy RNGs; no external or prior-project data.
