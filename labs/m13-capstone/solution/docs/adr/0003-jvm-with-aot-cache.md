# 0003. Run the services on the JVM with the AOT cache, not as native images

## Status

Accepted, 29 December 2026.

## Context

When a service crashes or the evening peak needs more replicas, start-up time decides how long the platform runs short. The services run all day, so peak throughput after warm-up matters more than the first second. They use Spring Boot 4.2, Kafka, Valkey and OpenTelemetry, which all rely on reflection and proxies.

The options were the plain JVM, the JVM with the JDK 25 AOT cache (JEP 483, 514, 515) and Spring AOT, and a GraalVM native image.

## Decision

Each image extracts the Boot jar into layers, trains an AOT cache during the image build with `-Dspring.context.exit=onRefresh` (the training run needs no database, broker or cache), checks it with `-XX:AOTMode=on` so a cache that would be ignored fails the build, and starts with `-XX:AOTCache=app.aot`. Spring AOT and native images are not used.

## Consequences

- Start-up to Spring's `Started` line, the faster of two starts on the shared build machine: 3.1 to 4.9 s on the plain JVM, 1.6 to 2.6 s with the AOT cache, a median saving of 51 %. The chaos test's restarts recovered within 11.2 s, including a 5 s outage.
- Peak throughput stays with the JIT, and nothing needs reachability metadata.
- The cache is tied to the JDK build, the operating system and the class path, so it is rebuilt with every image, and each cache file is about 80 MB.
- A native image would start in under a tenth of a second and use less memory (lesson 12.6), at the cost of minutes of build time and metadata for every dynamic feature.
- This would change if a service had to scale to zero, or if start-up dominated cost, for example for short-lived jobs.
