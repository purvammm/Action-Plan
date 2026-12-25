# Local services and toolchain (build sandbox)

The course's labs run on the learner's laptop with Docker Compose. The build sandbox has no container runtime, no root package manager and a read-only home folder, so examples, lab solutions and tests run against **locally built services that live for exactly one shell command**. Everything below is sandbox-only; the [laptop equivalents](#laptop-equivalents-docker-images) are at the end.

Versions were checked on 2026-12-25 against the official release pages.

```bash
source /projects/sandbox/.work/env.sh                  # every shell call (it sources tools/sandbox/env.sh)
tools/sandbox/setup.sh                                 # install whatever is missing (idempotent)
tools/sandbox/with-services.sh postgres -- psql -c 'select version()'
```

## What is installed

Everything lives under `/projects/sandbox/.work/opt` (1.2 GB) and is on `PATH` after sourcing `env.sh`.

| Tool | Version | How it is built | Home (`env.sh`) | Check |
|---|---|---|---|---|
| PostgreSQL | 19.0 | source from ftp.postgresql.org, `make world-bin` (server, `psql`, `pgbench`, `pg_test_fsync`, and 46 extensions including `pg_stat_statements`, `pgcrypto`, `pg_trgm` and `postgres_fdw`), with OpenSSL, ICU and libxml2 | `PGHOME` | `postgres --version` |
| Valkey | 9.2.2 | source (GitHub tag, hash from valkey-io/valkey-hashes), TLS on; `valkey-server`, `valkey-cli`, `valkey-benchmark` | `VALKEY_HOME` | `valkey-server --version` |
| Apache Kafka | 4.4.0 (Scala 2.13) | binary release, KRaft | `KAFKA_HOME` | `kafka-topics.sh --version` |
| HAProxy | 3.4.11 (LTS branch, released 2026-12-23) | source, `TARGET=linux-glibc` with OpenSSL 3.5.8 (system headers), QUIC, PCRE2 JIT, zlib, Prometheus exporter | `HAPROXY_HOME` | `haproxy -vv` |
| OpenSSL CLI | 3.5.10 (3.5 is the LTS, supported until 2030-04-08) | source, static, trusts the system CA bundle | `OPENSSL_HOME` | `openssl version` |
| `dig`, `host`, `nslookup` | BIND 9.18.50 | Amazon Linux 2023 `bind-utils` RPMs unpacked without root (see [below](#dig)) | `BIND_UTILS_HOME` | `dig -v` |
| `curl-h3` | curl 8.24.0, OpenSSL 3.5.10, ngtcp2 1.27.0, nghttp3 1.20.0, nghttp2 1.72.0 | source, static; installed only as `curl-h3` (the system `curl` 8.21.0 has no HTTP/3 and stays as it is) | `CURL_H3_HOME` | `curl-h3 -V` |
| k6 | 2.4.0 | release binary | `K6_HOME` | `k6 version` |
| Toxiproxy | 2.13.0 | release binaries `toxiproxy-server`, `toxiproxy-cli` | `TOXIPROXY_HOME` | `toxiproxy-server -version` |
| PowerShell | 7.7.1 | Linux tarball, behind a `pwsh` wrapper (writable folders under `$WORK/home/pwsh`, telemetry off) | `PWSH_HOME` | `pwsh -v` |
| Eclipse Temurin JDK 25 | 25.0.5.1+2 | release tarball, `/projects/sandbox/.work/opt/jdk-25`; the default `JAVA_HOME` | `JDK25_HOME` | `java -version` |
| Eclipse Temurin JDK 27 | 27.0.1.1+4 | release tarball, `/projects/sandbox/.work/opt/jdk-27`; only for preview demos, not on `JAVA_HOME` | `JDK27_HOME` | `$JDK27_HOME/bin/java -version` |
| Maven | 3.9.16 | downloaded by `./mvnw` (wrapper 3.4.0, script-only) | `MAVEN_USER_HOME` | `./mvnw -v` |
| Playwright browsers | Playwright 1.66.1: Chromium 161.0.8219.4, Firefox 162.0.1 | `npx playwright install` (no `--with-deps`) | `PLAYWRIGHT_BROWSERS_PATH`, `SD_BROWSER_LIBS` | `LD_LIBRARY_PATH=$SD_BROWSER_LIBS node tools/sandbox/browser-smoke.mjs` |

JDK 27 runs preview code like this: `$JDK27_HOME/bin/java --enable-preview --source 27 Demo.java`.


> **JDK in this sandbox (25 December 2026).** The Eclipse Temurin 25.0.5.1+2 and 27.0.1.1+4 downloads were moved out of `/projects/sandbox/.work/opt/` by the lead while Adoptium investigates a security incident (adoptium/infrastructure#4634, opened 24 December 2026). The binaries predate the incident and their checksums and signatures verified, but the sandbox does not need them: `env.sh` falls back to the image's Amazon Corretto 25.0.5.1.2, the same OpenJDK 25.0.5.1 update, so recorded outputs show the Corretto version string. Learners are still told to install Temurin 25 (see research/notes/tech.md for the incident status and the alternatives).

## Installing: `tools/sandbox/setup.sh`

```bash
tools/sandbox/setup.sh                 # every component that is missing
tools/sandbox/setup.sh postgres kafka  # only these
tools/sandbox/setup.sh --list          # pinned and installed versions
tools/sandbox/setup.sh --check         # compare the pins with the newest upstream releases
```

Components: `jdk25 jdk27 postgres valkey kafka openssl haproxy curl-h3 dig k6 toxiproxy pwsh browsers`.

- **Idempotent.** Each component writes its version to `<home>/.sd-version` and is skipped when it matches the pin. A reinstall is staged in `<home>.staging` and swapped in with two renames, so other shells keep working. One `setup.sh` runs at a time (`flock` on `$WORK/env/build/setup.lock`).
- **Pinned and checked.** Versions and SHA-256 checksums (SHA-512 for Kafka) are pinned at the top of the script, copied from the official release pages. Every Temurin install also checks the GPG signature against the Adoptium key `3B04D753C9050D9A5D343F39843C48A565F8F04B`. The signatures of curl (Daniel Stenberg), OpenSSL (`openssl@openssl.org`, primary key `B146647E…2D40`), Kafka (Apache `KEYS`) and flex were checked once, when the checksums were pinned. To upgrade, change a version and its checksum together and rerun.
- **Caches.** Downloads in `$WORK/env/build/dl` (636 MB), logs in `$WORK/env/build/logs/<component>.log`. Source trees are deleted after a successful build.
- **Time.** A run from nothing (empty download cache and install folder) took **296 s** on this 8-core sandbox: PostgreSQL 79 s, Valkey 68 s, curl-h3 54 s, OpenSSL 42 s, HAProxy 28 s, the rest under 10 s each. A rerun with everything installed takes 3 s.
- **Build-only helpers** live in `/projects/sandbox/.work/opt/.build` (not on `PATH`): flex 2.6.4 (PostgreSQL release tarballs no longer ship the generated scanners) and the Perl modules that the PostgreSQL and OpenSSL builds load (`FindBin`, `IPC::Cmd`, `Time::Piece` and their dependencies, from Amazon Linux 2023 RPMs).
- **PostgreSQL and root.** PostgreSQL refuses to run as root and the sandbox cannot switch users, so `initdb`, `pg_ctl` and `postgres` run with a small `LD_PRELOAD` shim (`tools/sandbox/fakeuid.c`, built to `$SD_PG_SHIM`) that reports uid 65534. Only `with-services.sh` uses it.

### `dig`

There is no BIND package on the image and no root package manager. `tools/sandbox/al2023-rpms.py` reads the official Amazon Linux 2023 repository for this machine's release (`cdn.amazonlinux.com`), downloads `bind-utils`, `bind-libs`, `bind-license`, `libmaxminddb`, `fstrm`, `protobuf-c`, `jemalloc` and `lmdb-libs`, and checks each file against the repository's SHA-256; `rpmkeys --checksig` checks the Amazon Linux signature, and `rpm2archive` unpacks them into `$BIND_UTILS_HOME/root`. `dig`, `host` and `nslookup` in `$BIND_UTILS_HOME/bin` are wrapper scripts that put the unpacked libraries on `LD_LIBRARY_PATH`. The sandbox resolver is `127.0.0.11`, so query times are not those of a home network.

### HTTP/3 (`curl-h3`)

The system curl (8.21.0) has no HTTP/3. `curl-h3` is curl 8.24.0 built from source as curl's `docs/HTTP3.md` describes for OpenSSL 3.5's QUIC API (ngtcp2 with `libngtcp2_crypto_ossl`, nghttp3), linked statically, with the system CA bundle. UDP to port 443 works from the sandbox:

```bash
curl-h3 --http3-only -s -o /dev/null -w '%{http_version} %{time_connect} %{time_appconnect} %{time_starttransfer}\n' https://cloudflare-quic.com/
# 3 0.037435 0.039868 0.050555
```

`curlimages/curl` (8.24.0) cannot stand in on a laptop: curl-container's build uses `--with-openssl --with-nghttp2` and installs neither ngtcp2 nor nghttp3, so it has no HTTP/3. The course needs another image or a distribution curl with HTTP/3 (research item 4 in the brief).

## Running with services: `tools/sandbox/with-services.sh`

```bash
tools/sandbox/with-services.sh <postgres,valkey,kafka,haproxy> -- <command…>
```

It starts the requested services on free ports, waits until each is ready, exports the variables below, runs the command, then stops everything and deletes the data. The exit code is the command's, or **125** when a service cannot start (the reason and the service log go to stderr). Every run gets fresh, empty services, so a test never sees another run's data. Background processes die at the end of a shell call anyway, so start, use and stop services in one call.

```bash
tools/sandbox/with-services.sh postgres -- psql -c 'select version()'
tools/sandbox/with-services.sh valkey -- sh -c 'valkey-cli -p $VALKEY_PORT SET k v NX PX 5000 && valkey-cli -p $VALKEY_PORT PTTL k'
tools/sandbox/with-services.sh kafka -- sh -c 'kafka-topics.sh --bootstrap-server $KAFKA_BOOTSTRAP --create --topic orders --partitions 3 && kafka-topics.sh --bootstrap-server $KAFKA_BOOTSTRAP --list'
tools/sandbox/with-services.sh postgres,valkey,kafka -- ./mvnw -q -B verify
echo 'select 41 + 1' | tools/sandbox/with-services.sh postgres -- psql -At    # standard input reaches the command
```

| Service | Exported | Details | Ready in |
|---|---|---|---|
| always | `SD_EXTERNAL_SERVICES=true`, `SD_SERVICES_DIR` (this run's temporary folder under `/tmp`, deleted afterwards), `SD_FREE_PORT` (path of `free-port.sh`), bash function `sd_free_port [count]` | | |
| `postgres` | `PGHOST=localhost` `PGPORT` `PGUSER=sangam` `PGPASSWORD=sangam` `PGDATABASE=sangam`, `SD_PG_PORT`, `SD_PG_URL=jdbc:postgresql://localhost:<port>/sangam` | PostgreSQL 19.0 on 127.0.0.1; databases `sangam`, `payments`, `bookings`, `catalogue`, all owned by `sangam` (a superuser, local only); password (SCRAM) over TCP, trust on the Unix socket; locale `en_US.UTF-8`, like the official image; `fsync = off`, `max_connections = 300` | 0.6 s |
| `valkey` | `VALKEY_HOST=localhost` `VALKEY_PORT`, `SD_VALKEY_URL=redis://localhost:<port>` | Valkey 9.2.2, no persistence (`--save ""`, no AOF) | 0.2 s |
| `kafka` | `KAFKA_BOOTSTRAP=localhost:<port>` | Kafka 4.4.0, one KRaft node (broker and controller), topics auto-created with 1 partition, internal topics with replication factor 1 so transactions and share groups work, `group.initial.rebalance.delay.ms=0`, heap 256–512 MB | 3.6 s |
| `haproxy` | `HAPROXY_BIN`, `HAPROXY_PORT`, `HAPROXY_STATS_PORT` | nothing is started: labs start HAProxy with their own config on these ports | – |

Settings:

- `SD_PG_EXTRA_CONF`: lines appended to `postgresql.conf` (later lines win), for example `SD_PG_EXTRA_CONF='fsync = on'` to measure commits, or `SD_PG_EXTRA_CONF="shared_preload_libraries = 'pg_stat_statements'"` before `CREATE EXTENSION pg_stat_statements`. Only `fsync` is relaxed by default; `synchronous_commit` and `full_page_writes` keep their defaults, so `fsync = on` measures what a real server does.
- `SD_FIXED_PORTS=1`: the conventional ports 5432, 6379, 9092 (controller 9093), 8080 and 8404 instead of free ones. Each fixed port is locked (`$WORK/run/port-locks/<port>.lock`) for the whole run, so a second run waits instead of colliding (`SD_FIXED_PORTS_WAIT`, default 900 s).
- `SD_KAFKA_HEAP_OPTS` (default `-Xms256m -Xmx512m`) and `SD_SERVICES_ROOT` (default `/tmp`, a private tmpfs per shell call).

**Ports.** The network namespace is shared with other developers. `with-services.sh` asks the kernel for free ports (`tools/sandbox/free-port.sh`, which keeps every socket open until it has all the ports it needs) and, if another process takes a port before the service binds it, retries with new ports. Scripts that start their own servers do the same: `port=$(sd_free_port)` or `read -r a b <<<"$(sd_free_port 2 | tr '\n' ' ')"`. Two runs at the same time do not collide (tested with one run in the background and one in the foreground).

**HAProxy and `SO_REUSEPORT`.** HAProxy binds with `SO_REUSEPORT` by default, which would let two HAProxy processes of the same user share one port without an error. Start it with `-dR` in the sandbox (`$HAPROXY_BIN -dR -f haproxy.cfg`), or put `noreuseport` in the `global` section. It also warns that it runs as root without `chroot`; that is expected here.

**The example runner.** `tools/run-examples.mjs` wraps every tab whose `run.needs` lists services in `bash tools/sandbox/with-services.sh <services> -- bash <driver>` (`SD_WITH_SERVICES` points it at another wrapper). The wrapper's own messages go to stderr and end up in the runner's log, never in the recorded output. Examples read the variables above with the course defaults as fallbacks (`localhost:5432`, `localhost:6379`, `localhost:9092`), so the same file works with Docker Compose.

## `env.sh`

`tools/sandbox/env.sh` (sourced by `/projects/sandbox/.work/env.sh`) never prints and never fails, even when nothing is installed. It exports:

- the homes in the table above, plus `SD_OPT` (`$WORK/opt`), `SD_CACHE` (`$WORK/env/build`), `SD_TOOLS` (`tools/sandbox`), `SD_PG_SHIM` and `SD_BROWSER_LIBS`;
- `PATH` entries for every installed tool (added once, only when the folder exists); `JAVA_HOME` stays as `/projects/sandbox/.work/env.sh` sets it (Temurin 25);
- `LANG=C.UTF-8` and `TZ=UTC`;
- the shell function `sd_free_port [count]`.

`/projects/sandbox/.work/env.sh` also sets the Maven and npm caches: `MAVEN_ARGS=-Dmaven.repo.local=/projects/sandbox/.work/m2/repository` (read by Maven 3.9 itself), the same property in `MAVEN_OPTS`, `MAVEN_USER_HOME=/projects/sandbox/.work/m2home`, `npm_config_cache`, `PLAYWRIGHT_BROWSERS_PATH` and `TMPDIR=/projects/sandbox/.work/tmp`.

## Maven and Java projects

- **Starting a project.** Copy `tools/sandbox/pom-template.xml` to `pom.xml` and the wrapper files from `tools/sandbox/mvnw-template/` (`mvnw`, `mvnw.cmd`, `.mvn/wrapper/maven-wrapper.properties`; keep `mvnw` executable). Set `artifactId`, `name` and `exec.mainClass`. The template has Java 25 (`maven.compiler.release`), UTF-8, the JUnit 6.1.3 BOM with `junit-jupiter`, AssertJ 3.27.7, pinned plugins, Surefire with full stack traces and `--enable-native-access=ALL-UNNAMED` (Java 25 otherwise warns when H3 or the Kafka client's codecs load native code), and `exec:java` running `${exec.mainClass}`.
- **Versions.** `tools/sandbox/versions.properties` lists the course's versions as Maven property names (copy a line into `<properties>`): JUnit BOM 6.1.3, AssertJ 3.27.7, JMH 1.37, PostgreSQL JDBC 42.7.15, Jedis 8.1.0, kafka-clients 4.4.0, H3 4.6.0, SLF4J 2.0.20, maven-clean 3.5.0, maven-resources 3.5.0, maven-compiler 3.16.0, maven-surefire 3.7.0, maven-jar 3.5.1, exec-maven 3.8.0, maven-wrapper 3.4.0, Maven 3.9.16. With Jedis or kafka-clients, also declare `org.slf4j:slf4j-api` `${slf4j.version}`: both bring slf4j-api 1.7.36, which cannot load slf4j-simple 2.x.
- **Valkey client: Jedis 8.1.0.** It is pure Java with a small synchronous API (`jedis.set("hold:seat-12", "buyer-7", SetParams.setParams().nx().px(5000))`) and works with Valkey 9 unchanged (tested). The official clients were checked: `io.valkey:valkey-glide` 2.7.0 bundles a Rust core for six platforms in a 47 MB jar behind an asynchronous API, and `io.valkey:valkey-java` 5.5.0 (a Jedis fork) has had no release since 2025-10-10.
- **JMH** (M2, M4, M6). Add `org.openjdk.jmh:jmh-core` `${jmh.version}` as a dependency and list the generator in the compiler plugin, where the template's comment is (javac 23 and later no longer run processors found on the class path):

  ```xml
  <annotationProcessorPaths>
    <path>
      <groupId>org.openjdk.jmh</groupId>
      <artifactId>jmh-generator-annprocess</artifactId>
      <version>${jmh.version}</version>
    </path>
  </annotationProcessorPaths>
  ```

  Run a forked benchmark with `./mvnw -q package -DskipTests exec:exec -Dexec.executable=java -Dexec.args="-cp %classpath org.openjdk.jmh.Main SumBenchmark"`.
- **How `./mvnw` finds Maven here.** The script-only wrapper reads `distributionUrl` in `.mvn/wrapper/maven-wrapper.properties` (Maven 3.9.16 on Maven Central) and looks for it in `$MAVEN_USER_HOME/wrapper/dists/apache-maven-3.9.16/<hash>/`, which is `/projects/sandbox/.work/m2home/...` here. On the first run it compiles the installer embedded in `mvnw` with the JDK's `javac` (so it needs a JDK, not curl or unzip), downloads the zip, checks it against `distributionSha512Sum` (pinned from Maven Central's `.sha512`; a wrong value stops the build) and unpacks it. Later runs, including offline ones, use the unpacked copy. There is no `maven-wrapper.jar` in the repository. Regenerate with `./mvnw wrapper:wrapper -Dtype=only-script -Dmaven=<version>` and add the new SHA-512, or rerun `warm-maven.sh`.
- **Offline.** `tools/sandbox/warm-maven.sh` builds a throwaway project in `$WORK/env/warm/` from the template plus every library in `versions.properties`, regenerates the wrapper and copies it to `tools/sandbox/mvnw-template/`, then runs `./mvnw -B clean verify`, `exec:java`, a short JMH run and `./mvnw -o -q -B clean verify` (offline). It fails when the template and `versions.properties` disagree; `--check` lists newer releases on Maven Central. Inside `with-services.sh postgres,valkey,kafka -- tools/sandbox/warm-maven.sh` its tests also exercise the JDBC driver, Jedis (`SET … NX PX`) and a Kafka transaction read with `read_committed` (7 tests, 0 skipped). Without services those three tests are skipped.
- **Tests that need services** read the same variables (`PGHOST`, `PGPORT`, `VALKEY_PORT`, `KAFKA_BOOTSTRAP`, …) with the course defaults as fallbacks, and use `SD_EXTERNAL_SERVICES=true` to skip starting their own containers.

## Browsers (Playwright)

`npx playwright install chromium firefox webkit` (from the repository, `env.sh` sourced, no `--with-deps`) installs all three into `$PLAYWRIGHT_BROWSERS_PATH`. What starts here:

| Browser | Result |
|---|---|
| Chromium 161.0.8219.4 | works |
| Firefox 162.0.1 | works when `LD_LIBRARY_PATH=$SD_BROWSER_LIBS`: the image lacks GTK 3, so `setup.sh browsers` unpacks it and its dependencies (13 Amazon Linux 2023 packages, 31 MB) into `$SD_OPT/browser-libs`. Chromium keeps working with that path set, so one test process can drive both. |
| WebKit 27.2 (Playwright build 2413, the `webkit-ubuntu-24.04` download) | cannot start: it needs glibc 2.38 (this image has 2.34), GTK 4 and GStreamer |

`LD_LIBRARY_PATH=$SD_BROWSER_LIBS node tools/sandbox/browser-smoke.mjs` starts each browser and prints one line per browser.

## Known limitations

- **No Docker, WSL 2 or macOS here.** Compose files, `docker compose down -v`, Testcontainers and the WSL 2 and macOS steps cannot run in the sandbox; the services above stand in for the containers. `verify.sh` and `verify.ps1` run (bash and `pwsh`), but against these services rather than Compose.
- **Services last one shell call** and only one `with-services.sh` invocation; nothing persists between runs.
- **Temurin and the Adoptium API.** On 2026-12-25 `api.adoptium.net` answered "temporarily offline … while we investigate a security incident" (see adoptium/infrastructure#4634, opened 2026-12-24, about the `eclipse-temurin-bot` and `adoptium-bot` accounts). The installed JDKs come from the Adoptium release pages on GitHub (`adoptium/temurin25-binaries`, `adoptium/temurin27-binaries`), which is where the API's links point. Both tarballs were uploaded on 2026-11-18, before the incident, have not been changed since, match GitHub's digest and the published `.sha256.txt`, and carry a good signature from the Adoptium key, which keyserver.ubuntu.com and packages.adoptium.net serve with the same fingerprint. `setup.sh --check` falls back to the GitHub release list while the API is down.
- **Maven 3.10.** Maven 3.10.3 (2026-12-07) is newer than 3.9.16; the course stays on 3.9.x as the brief says.
- **HAProxy image lag.** HAProxy 3.4.11 is built here; Docker Hub's newest pinned 3.4 tag is `3.4.10`.
- **PostgreSQL locale.** Clusters use `en_US.UTF-8` (glibc 2.34), as the official Debian-based image does, so `ORDER BY` on text matches the image apart from rare characters.
- **DNS timings** come from the sandbox resolver at `127.0.0.11`.

## Laptop equivalents (Docker images)

Tags checked on Docker Hub (and GHCR for Toxiproxy) on 2026-12-25; all are multi-arch (amd64 and arm64).

| Service | Pinned tag | Moving tag | Notes |
|---|---|---|---|
| PostgreSQL 19 | `postgres:19.0` | `postgres:19` (= `19.0-trixie`) | Alpine: `postgres:19.0-alpine`. Extra databases need a script in `/docker-entrypoint-initdb.d/`. `pg_stat_statements` needs `command: postgres -c shared_preload_libraries=pg_stat_statements`. |
| Valkey 9 | `valkey/valkey:9.2.2` | `valkey/valkey:9.2`, `valkey/valkey:9` | Alpine: `valkey/valkey:9.2.2-alpine` |
| Kafka 4.4 | `apache/kafka:4.4.0` | `apache/kafka:latest` (= 4.4.0) | Single-node KRaft out of the box, advertised as `localhost:9092`. `4.4.1-rc1` is a release candidate; do not use it. |
| HAProxy LTS | `haproxy:3.4.10` | `haproxy:3.4` (= `haproxy:lts`) | 3.4.11 was not on Docker Hub yet |
| k6 | `grafana/k6:2.4.0` | `grafana/k6:latest` | |
| Toxiproxy | `ghcr.io/shopify/toxiproxy:2.13.0` | `ghcr.io/shopify/toxiproxy:latest` | |

Settings that make a Compose file match the sandbox:

```yaml
services:
  postgres:
    image: postgres:19.0
    environment: { POSTGRES_USER: sangam, POSTGRES_PASSWORD: sangam, POSTGRES_DB: sangam }
    ports: ["5432:5432"]
  valkey:
    image: valkey/valkey:9.2.2
    ports: ["6379:6379"]
  kafka:
    image: apache/kafka:4.4.0
    ports: ["9092:9092"]
```

## Files

`tools/sandbox/`: `setup.sh`, `with-services.sh`, `env.sh`, `free-port.sh`, `warm-maven.sh`, `al2023-rpms.py` (Amazon Linux package fetcher), `fakeuid.c` (PostgreSQL shim), `browser-smoke.mjs`, `pom-template.xml`, `versions.properties`, `mvnw-template/`.
