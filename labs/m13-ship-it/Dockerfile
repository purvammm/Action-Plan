# syntax=docker/dockerfile:1
# Pravah Mitra's service image (lab 13). Not run in the build sandbox: it has no Docker. preflight.py checks this file
# and rebuilds the build context from Dockerfile.dockerignore to prove the service starts from exactly those files.
#
# The build context is labs/ (this folder's parent), because the service imports the earlier labs instead of copying
# them; Dockerfile.dockerignore, next to this file, lets only the folders it needs into the context.
#   cd labs/m13-ship-it
#   docker build --platform linux/amd64 -f Dockerfile -t pravah-mitra-api:2027.02.1 ..
#   docker run --rm -p 127.0.0.1:8080:8080 --env-file .env pravah-mitra-api:2027.02.1

# ---- build stage: uv installs the locked dependencies, then the project
FROM python:3.13-slim-trixie AS build
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy UV_PYTHON_DOWNLOADS=0 UV_NO_DEV=1
WORKDIR /labs/m13-ship-it
# The two path dependencies and the lock file first: this layer is rebuilt only when one of them changes.
COPY m02-llmkit/solution /labs/m02-llmkit/solution
COPY shared/pravah_api /labs/shared/pravah_api
RUN --mount=type=cache,target=/root/.cache/uv \
    --mount=type=bind,source=m13-ship-it/uv.lock,target=uv.lock \
    --mount=type=bind,source=m13-ship-it/pyproject.toml,target=pyproject.toml \
    uv sync --locked --no-install-project --no-editable
COPY . /labs
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-editable

# ---- runtime stage: the virtual environment and the code; no uv, no build tools, not root
FROM python:3.13-slim-trixie AS runtime
RUN useradd --create-home --uid 10001 mitra
COPY --from=build --chown=mitra:mitra /labs /labs
WORKDIR /labs/m13-ship-it
# MALLOC_ARENA_MAX=2: the agent's worker threads would otherwise spread allocations over dozens of glibc arenas and the
# memory they free is not reused across them (the soak test's finding); one BLAS thread per process for the same reason.
ENV PATH="/labs/m13-ship-it/.venv/bin:$PATH" PYTHONUNBUFFERED=1 PRAVAH_BACKEND=hosted MALLOC_ARENA_MAX=2 \
    OMP_NUM_THREADS=1 OPENBLAS_NUM_THREADS=1
USER mitra
EXPOSE 8080
# Cloud Run sends SIGTERM and kills the container 10 seconds later: finish streams and flush traces in 8.
CMD ["uvicorn", "pravah_ship.service:app", "--app-dir", "solution", "--host", "0.0.0.0", "--port", "8080", \
     "--timeout-graceful-shutdown", "8", "--no-access-log"]
