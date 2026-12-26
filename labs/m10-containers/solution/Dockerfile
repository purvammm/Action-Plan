# KiranaLoop catalogue service (labs/shared/catalogue-service) as a container image for ECS Fargate on arm64.
# JRE-only: Maven builds and tests the JAR on your machine first, and this file only adds it to the Amazon Corretto 25
# headless runtime on Amazon Linux 2023. With no RUN step nothing executes during the build, so docker buildx can
# build the linux/arm64 image on an x86 laptop without emulating an Arm processor.
FROM public.ecr.aws/amazoncorretto/amazoncorretto:25.0.5-al2023-headless

# The version label travels with the image: build-push.sh passes the tag it pushes, for example 1.6.0.
ARG APP_VERSION=1.0.0
ENV APP_VERSION=${APP_VERSION} \
    PORT=8080

WORKDIR /opt/kl
COPY kl-catalogue.jar /opt/kl/kl-catalogue.jar
EXPOSE 8080

# The base image runs as root. nobody (65534) exists in its /etc/passwd and needs no write access here.
USER 65534:65534

# No HEALTHCHECK: ECS ignores one that is built into an image; the health check lives in the task definition.
# Exec form, so that java is process 1 and receives the SIGTERM that ECS sends before it stops a task.
# -XX:MaxRAMPercentage=75 lets the heap use 75% of the task's memory (the default is 25%) and leaves the rest for
# metaspace, thread stacks and the JIT; -XX:+ExitOnOutOfMemoryError makes a JVM that runs out of heap exit, so that
# ECS replaces the task instead of leaving a broken JVM running.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-XX:+ExitOnOutOfMemoryError", "-jar", "/opt/kl/kl-catalogue.jar"]
