# Network toolbox for the M2 lab (see ../compose.yaml).
# debian:trixie-20261218-slim is the trixie-slim build of 18 December 2026 (the tag trixie-slim pointed to it when
# Docker Hub was checked on 25 December 2026). Debian 13's libcurl is configured with --with-openssl-quic and
# --with-nghttp3, so its curl 8.14.1 speaks HTTP/3; curl itself still calls that support experimental.
FROM debian:trixie-20261218-slim
RUN apt-get update \
 && apt-get install -y --no-install-recommends ca-certificates curl openssl bind9-dnsutils \
 && rm -rf /var/lib/apt/lists/*
