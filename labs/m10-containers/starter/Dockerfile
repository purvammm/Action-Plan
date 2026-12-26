# KiranaLoop catalogue service (labs/shared/catalogue-service) as a container image for ECS Fargate on arm64.
# JRE-only: Maven builds and tests the JAR on your machine first, and this file only adds it to the Amazon Corretto 25
# headless runtime on Amazon Linux 2023. With no RUN step nothing executes during the build, so docker buildx can
# build the linux/arm64 image on an x86 laptop without emulating an Arm processor.
# EXERCISE 1: write the three missing instructions; build-push.sh checks them before it calls Docker.
#   a. FROM, first: the Amazon Corretto 25 headless runtime on Amazon Linux 2023 from ECR Public, pinned to a patch
#      tag: public.ecr.aws/amazoncorretto/amazoncorretto:25.0.5-al2023-headless (lesson 10.3).
#   b. USER, after EXPOSE: the unprivileged user nobody by number, 65534:65534, so that the service never runs as root.
#   c. ENTRYPOINT, last, in exec form (a JSON array): java with -XX:MaxRAMPercentage=75 and
#      -XX:+ExitOnOutOfMemoryError, then -jar /opt/kl/kl-catalogue.jar. The comments above it say why.

# The version label travels with the image: build-push.sh passes the tag it pushes, for example 1.6.0.
ARG APP_VERSION=1.0.0
ENV APP_VERSION=${APP_VERSION} \
    PORT=8080

WORKDIR /opt/kl
COPY kl-catalogue.jar /opt/kl/kl-catalogue.jar
EXPOSE 8080

# The base image runs as root. nobody (65534) exists in its /etc/passwd and needs no write access here.

# No HEALTHCHECK: ECS ignores one that is built into an image; the health check lives in the task definition.
# Exec form, so that java is process 1 and receives the SIGTERM that ECS sends before it stops a task.
# -XX:MaxRAMPercentage=75 lets the heap use 75% of the task's memory (the default is 25%) and leaves the rest for
# metaspace, thread stacks and the JIT; -XX:+ExitOnOutOfMemoryError makes a JVM that runs out of heap exit, so that
# ECS replaces the task instead of leaving a broken JVM running.
