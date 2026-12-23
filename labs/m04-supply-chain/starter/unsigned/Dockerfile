# syntax=docker/dockerfile:1
# A "quick hotfix" built on a laptop and pushed straight to the registry: the same
# notifier code with one new label, so it has a new digest and no signature.
#
#   docker build --build-arg BASE_IMAGE=localhost:5001/seatsaathi/notifier@sha256:... \
#     -t localhost:5001/seatsaathi/notifier:1.0.3-hotfix .
ARG BASE_IMAGE=localhost:5001/seatsaathi/notifier:1.0.3
FROM ${BASE_IMAGE}
LABEL org.opencontainers.image.description="notifier rebuilt outside the pipeline (lab04 test image, never signed)"
