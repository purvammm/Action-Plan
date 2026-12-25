# Task: local services and toolchain for examples, labs and tests

Read `docs/tasks/_common.md` first. The course's labs use Docker Compose on the learner's laptop, but this sandbox has no container runtime, so examples, lab solutions and tests run against **locally built services** that live for exactly one shell command. A sibling course in this repository already solved the same problem; its scripts are at `/projects/sandbox/.work/ref/spring-boot-microservices-course/tools/sandbox/` (`setup.sh`, `with-services.sh`, `env.sh`, `fakeuid.c`, `port-lock.sh`). Reuse their approach (read them first), adapted to this course.

## Files you own

`tools/sandbox/` (all files), `docs/ENV.md`, and you may append to `/projects/sandbox/.work/env.sh` (keep what is there; add `source /projects/sandbox/Action-Plan/tools/sandbox/env.sh` or the equivalent exports). Other developers source that file all the time while you work: change it only by writing a complete new version to a temporary file next to it and renaming it over the old one (`mv`), and make sure sourcing it never fails or prints anything when an optional tool is not installed yet. Install everything under `/projects/sandbox/.work/opt/` (persistent). Do not use `/root/.cache` for installs.

## What to build

1. `tools/sandbox/setup.sh` (idempotent; skips what is installed) that installs:
   - **PostgreSQL 19** (the current 19.x release from ftp.postgresql.org, built from source with `world-bin` so contrib modules such as `pg_stat_statements` and `pgcrypto` exist; flex and Perl FindBin workarounds as in the sibling script; the `fakeuid` LD_PRELOAD shim because PostgreSQL refuses to run as root).
   - **Valkey 9.x** (latest 9.x tag, from source, `valkey-server` and `valkey-cli`).
   - **Apache Kafka 4.4.x** (binary tarball, KRaft single node).
   - **HAProxy**: the current LTS branch (check haproxy.org: the branch marked LTS with the latest patch), built from source (`TARGET=linux-glibc`; with OpenSSL if headers are available, otherwise without; the M3 lab only needs HTTP).
   - **OpenSSL command-line tool** (`openssl s_client` for the M2 lab), for example built from the current OpenSSL 3.x LTS source into its own prefix.
   - **`dig`**: find a way that works without root or a package manager (for example download the Amazon Linux 2023 `bind-utils` and library RPMs from the official AL2023 repository and unpack them with `rpm2cpio | cpio` into a prefix with an `LD_LIBRARY_PATH` wrapper script, or build BIND's `dig` from source). Document the method.
   - **curl with HTTP/3** if the system curl lacks it (`curl -V | grep -i http3`): for example a static curl build with HTTP/3 from a reputable release page (record the source URL and checksum), installed as `curl-h3` so the system curl stays untouched.
   - **k6** (latest release binary) and **Toxiproxy** (server and CLI binaries) for optional fault-injection examples.
   - **PowerShell 7** (Linux tarball) so `verify.ps1` scripts can be executed.
   - **Eclipse Temurin JDK 25** (latest GA patch from the Adoptium API) in `/projects/sandbox/.work/opt/jdk-25` (env.sh already prefers it), and **JDK 27** (latest GA, for preview demos) in `/projects/sandbox/.work/opt/jdk-27`. Record exact versions.
   - Playwright: try `npx playwright install firefox webkit` (from the repository, with env.sh sourced) and record what works; Chromium is already installed. Do not use `--with-deps` (no root package manager).
2. `tools/sandbox/env.sh`: exports the homes (`PGHOME`, `VALKEY_HOME`, `KAFKA_HOME`, `HAPROXY_HOME`, `OPENSSL_HOME`, …), PATH entries, the PostgreSQL shim path, `LANG=C.UTF-8`, `TZ=UTC`.
3. `tools/sandbox/with-services.sh postgres,valkey,kafka,haproxy -- <command…>`: starts the requested services on **free ports** (several developers run at once; never fixed ports unless `SD_FIXED_PORTS=1`), waits until each is ready, exports the variables below, runs the command, stops everything and removes its temporary data, and exits with the command's exit code. Variables:
   - `postgres`: `PGHOST=localhost PGPORT PGUSER=sangam PGPASSWORD=sangam PGDATABASE=sangam`, `SD_PG_URL=jdbc:postgresql://localhost:<port>/sangam`, `SD_PG_PORT`; `fsync=off`, `max_connections=300`; databases `sangam`, `payments`, `bookings`, `catalogue` owned by `sangam` (superuser, local only). Allow extra config through `SD_PG_EXTRA_CONF` (some examples need `fsync=on` to measure it).
   - `valkey`: `VALKEY_HOST=localhost VALKEY_PORT`, `SD_VALKEY_URL=redis://localhost:<port>`.
   - `kafka`: `KAFKA_BOOTSTRAP=localhost:<port>` (KRaft, one node, auto-create topics, transactions allowed with replication factor 1).
   - `haproxy`: only exports `HAPROXY_BIN` (labs start HAProxy with their own config) plus a free `HAPROXY_PORT` and `HAPROXY_STATS_PORT`.
   - Always: `SD_EXTERNAL_SERVICES=true`, `SD_SERVICES_DIR` (a temp folder), and helper `sd_free_port` available to scripts as `tools/sandbox/free-port.sh`.
4. `tools/sandbox/warm-maven.sh`: creates a throwaway Maven project under `/projects/sandbox/.work/env/warm/` that resolves and caches (in `/projects/sandbox/.work/m2/repository`): JUnit (the latest **stable 6.x** `junit-bom`; not a milestone), AssertJ (latest), JMH (core and annotation processor, latest), the PostgreSQL JDBC driver (latest), a Valkey-compatible Java client (check whether an official `valkey-java`/`valkey-glide` artifact is practical; Jedis latest works with Valkey; pick one and record why), `kafka-clients` 4.4.x, `com.uber:h3` (latest 4.x), SLF4J simple (for Kafka client logging), and the Maven plugins used by labs (`maven-compiler-plugin`, `maven-surefire-plugin`, `maven-jar-plugin`, `exec-maven-plugin`, `maven-wrapper-plugin`). Generate a Maven wrapper with the **script-only** distribution (`mvn -N wrapper:wrapper -Dtype=only-script` with the current Maven 3.9.x) and keep a copy of the wrapper files in `tools/sandbox/mvnw-template/` (`mvnw`, `mvnw.cmd`, `.mvn/wrapper/maven-wrapper.properties`) so lab authors can copy them (no binary jar in the repository). Write the chosen versions to `tools/sandbox/versions.properties` (one `key=value` per dependency), and a ready-to-copy `tools/sandbox/pom-template.xml` (Java 25, UTF-8, JUnit 6 BOM, AssertJ, surefire configured, `exec:java` main class property) that every lab and machine-coding project can start from.
5. `docs/ENV.md`: what is installed (exact versions), how to install it (`tools/sandbox/setup.sh`), how to run with services (examples), the exported variables, the Maven settings (`MAVEN_ARGS`/`-Dmaven.repo.local` from env.sh), how `./mvnw` finds its distribution in this sandbox, known limitations (WSL 2 and macOS not available here; HTTP/3 method; Playwright browsers that work), and the equivalent Docker Compose images and tags a learner uses on their laptop (PostgreSQL 19, Valkey 9.x, `apache/kafka:4.4.x`, HAProxy LTS): check the real image tags on Docker Hub and record them.

## How to test

In one shell call each (services die at the end of a call):
- `tools/sandbox/with-services.sh postgres -- psql -c 'select version()'` prints PostgreSQL 19.
- `tools/sandbox/with-services.sh valkey -- sh -c 'valkey-cli -p $VALKEY_PORT SET k v NX PX 5000 && valkey-cli -p $VALKEY_PORT PTTL k'`.
- `tools/sandbox/with-services.sh kafka -- <kafka-topics.sh --bootstrap-server $KAFKA_BOOTSTRAP --create … && list>`.
- `tools/sandbox/with-services.sh postgres,valkey,kafka -- env | grep -E 'PG|VALKEY|KAFKA'` (all three at once).
- Two concurrent runs do not collide (start one in the background inside a call with `&` and another in the foreground; both succeed).
- `haproxy -vv`, `openssl version`, `dig -v` (and `dig +short example.com`), `curl-h3 -V` (if built), `k6 version`, `toxiproxy-server -version`, `pwsh -v`, `$WORK/opt/jdk-25/bin/java -version`, `$WORK/opt/jdk-27/bin/java -version`.
- In the warm-up project: `./mvnw -q -B verify` with one JUnit 6 test passes offline after the first run (`-o`).
- Report total disk used under `/projects/sandbox/.work/opt` and the time `setup.sh` took.
