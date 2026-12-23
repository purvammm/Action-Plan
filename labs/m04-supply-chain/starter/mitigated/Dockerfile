# syntax=docker/dockerfile:1
# The planted agent with Apache's December 2021 mitigation applied: the class that
# performs JNDI lookups is deleted from the JAR. Scanners still match the JAR by its
# version, so this image needs a VEX statement (lab step 6), not a scanner exception.
#
#   docker build --build-arg BASE_IMAGE=localhost:5001/seatsaathi/seat-search@sha256:... \
#     -t localhost:5001/seatsaathi/seat-search:1.4.2-mitigated .
ARG BASE_IMAGE=localhost:5001/seatsaathi/seat-search:1.4.2

FROM alpine:3.25.1@sha256:deacde40308b959536d03736c06b3d40e090189155a25fe244ec5c606cf9dc2e AS strip
RUN apk add --no-cache zip
ADD --checksum=sha256:ade7402a70667a727635d5c4c29495f4ff96f061f12539763f6f123973b465b0 \
    https://repo1.maven.org/maven2/org/apache/logging/log4j/log4j-core/2.14.1/log4j-core-2.14.1.jar \
    /work/log4j-core-2.14.1.jar
RUN zip -q -d /work/log4j-core-2.14.1.jar org/apache/logging/log4j/core/lookup/JndiLookup.class \
 && ! unzip -l /work/log4j-core-2.14.1.jar | grep -q JndiLookup

FROM ${BASE_IMAGE}
COPY --from=strip --chmod=644 /work/log4j-core-2.14.1.jar /opt/legacy-reporting/lib/log4j-core-2.14.1.jar
LABEL org.opencontainers.image.description="seat-search with log4j-core 2.14.1 minus JndiLookup.class (lab04 VEX exercise)"
