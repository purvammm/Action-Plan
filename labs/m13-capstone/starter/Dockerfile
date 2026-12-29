# syntax=docker/dockerfile:1
# One recipe for the six images: docker build --build-arg SERVICE=order-service -t rasoi-rush/order-service .
# compose.yaml builds all six. Stage 1 compiles every module once (the six builds share its layers),
# stage 2 splits the service's jar into layers, stage 3 copies them onto a JRE, trains the AOT cache
# and drops root (lessons 12.2 and 12.6).
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
COPY . .
RUN --mount=type=cache,target=/root/.m2 sh ./mvnw -B -q -DskipTests package \
    -pl gateway,catalogue-service,inventory-service,order-service,payment-service,notification-service

FROM eclipse-temurin:25-jre AS extract
ARG SERVICE
WORKDIR /build
COPY --from=build /src/${SERVICE}/target/${SERVICE}.jar app.jar
RUN java -Djarmode=tools -jar app.jar extract --layers --destination extracted

FROM eclipse-temurin:25-jre
RUN groupadd --system --gid 10001 rasoi && useradd --system --uid 10001 --gid rasoi rasoi
WORKDIR /app
COPY --from=extract /build/extracted/dependencies/ ./
COPY --from=extract /build/extracted/spring-boot-loader/ ./
COPY --from=extract /build/extracted/snapshot-dependencies/ ./
COPY --from=extract /build/extracted/application/ ./
# The training run needs no database, broker or cache: the context refreshes and the JVM exits.
# The second run fails the build if the cache would be ignored at start-up.
RUN java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -Dspring.flyway.enabled=false -jar app.jar \
 && java -XX:AOTCache=app.aot -XX:AOTMode=on -Dspring.context.exit=onRefresh -Dspring.flyway.enabled=false -jar app.jar
USER 10001:10001
# Exec form: java is PID 1 and receives SIGTERM. compose.yaml adds -XX:MaxRAMPercentage through JAVA_TOOL_OPTIONS.
ENTRYPOINT ["java", "-XX:AOTCache=app.aot", "-jar", "app.jar"]
