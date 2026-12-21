# SignalForce API — AWS Lambda container image.
#
# Image-based Lambda is used (not a zip) because the scientific stack
# (scipy/pandas/sklearn/numpy) exceeds the 250 MB unzipped zip limit. The
# container limit is 10 GB, which this comfortably fits.
#
# The AWS base image ships the Lambda Runtime Interface Client, so no extra
# bootstrap is needed — we just point CMD at the Mangum handler.
FROM public.ecr.aws/lambda/python:3.13

# Install dependencies into the Lambda task root. Copy requirements first so
# this layer is cached across code-only changes.
COPY requirements.txt ${LAMBDA_TASK_ROOT}/
RUN pip install --no-cache-dir -r ${LAMBDA_TASK_ROOT}/requirements.txt

# Application code.
COPY app/ ${LAMBDA_TASK_ROOT}/app/

# Pre-train the Random Forest ONCE, at build time, and bake the artifact into
# the image. This removes the full train + cross-val + permutation-importance
# pipeline from the Lambda cold-start path — startup now just deserializes the
# fitted model (sub-second) instead of retraining (~20–34s, which tripped the
# init timeout). SIGNALFORCE_S3_ENABLED=0 keeps the build offline/credential-free.
COPY build_model.py ${LAMBDA_TASK_ROOT}/
RUN cd ${LAMBDA_TASK_ROOT} && SIGNALFORCE_S3_ENABLED=0 python build_model.py

# Lambda entry point: Mangum adapter wrapping the FastAPI app.
CMD [ "app.lambda_handler.handler" ]
