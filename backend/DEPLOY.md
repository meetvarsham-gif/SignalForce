# SignalForce API — AWS Lambda deployment

FastAPI runs on **AWS Lambda** as a **container image**, fronted by an
**API Gateway HTTP API**. The existing local app is unchanged — Lambda only adds
a thin adapter (`app/lambda_handler.py`, Mangum).

## Architecture

```
client ──HTTPS──▶ API Gateway (HTTP API) ──▶ Lambda (container image)
                                               └─ FastAPI app (Mangum)
                                                  └─ trains RandomForest on cold start
                                                  └─ boto3 ──▶ S3 (existing bucket)
```

- **Image**, not zip: the scientific stack (scipy/pandas/sklearn/numpy ≈ 276 MB
  unzipped) exceeds Lambda's 250 MB zip limit; the 10 GB image limit fits easily.
- **Runtime:** `public.ecr.aws/lambda/python:3.13`.
- **Credentials:** the Lambda **execution role** — no keys in code or image.
- **S3 access:** least-privilege, `s3:PutObject` + `s3:ListBucket` on
  `signalforce-data-110704116882` only.

## Prerequisites

- AWS SAM CLI
- Docker running locally (SAM builds the image)
- Authenticated AWS session for account `110704116882` in `ap-south-1`
  (the same `aws login` session already in use)

## Build & deploy

```bash
cd backend
sam validate --lint        # template check
sam build                  # builds the container image
sam deploy --guided        # first time; afterwards: sam deploy
```

`sam deploy` prints the `ApiUrl` output — the HTTPS base URL of the API.

## Configuration (template parameters)

| Parameter        | Default                         | Purpose |
|------------------|---------------------------------|---------|
| `DataBucketName` | `signalforce-data-110704116882` | Existing bucket (not created by the stack). |
| `CorsOrigins`    | *(empty)*                       | Comma-separated allowed origins; empty = local-dev defaults. |
| `LambdaMemory`   | `2048`                          | MB; scales vCPU for cold-start training. |
| `LambdaTimeout`  | `60`                            | Seconds; must exceed cold-start training. |

Set the deployed site origin for CORS, e.g.:

```bash
sam deploy --parameter-overrides CorsOrigins=https://app.example.com
```

## Notes

- **Cold start** trains the model (option A, by design). First request after idle
  is slower; subsequent requests on a warm container are fast.
- The bucket is **not** managed by this stack — it already exists, is encrypted
  (AES-256) and has public access blocked. The stack only grants the function
  access to it.
- Local development is unaffected: `uvicorn app.api:app --port 8000`.
