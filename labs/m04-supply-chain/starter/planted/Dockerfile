# syntax=docker/dockerfile:1
# A planted fault for lab04: seat-search plus a vendor "reporting agent" that
# bundles log4j-core 2.14.1 (CVE-2021-44228 and CVE-2021-45046, both Critical and
# in CISA KEV). The gate must refuse this image.
#
# Build it on the real image, by digest:
#   docker build --build-arg BASE_IMAGE=localhost:5001/seatsaathi/seat-search@sha256:... \
#     -t localhost:5001/seatsaathi/seat-search:1.4.2-cve .
ARG BASE_IMAGE=localhost:5001/seatsaathi/seat-search:1.4.2
FROM ${BASE_IMAGE}
# ADD --checksum makes the build fail if Maven Central ever serves different bytes.
ADD --chmod=644 --checksum=sha256:ade7402a70667a727635d5c4c29495f4ff96f061f12539763f6f123973b465b0 \
    https://repo1.maven.org/maven2/org/apache/logging/log4j/log4j-core/2.14.1/log4j-core-2.14.1.jar \
    /opt/legacy-reporting/lib/log4j-core-2.14.1.jar
LABEL org.opencontainers.image.description="seat-search with a planted log4j-core 2.14.1 (lab04 test image)"
