#!/usr/bin/env bash
# Caches every Maven artifact that the labs, examples and machine-coding projects
# use, so builds also work offline (-o), and refreshes the Maven wrapper template.
#
#   tools/sandbox/warm-maven.sh           warm the cache, test the POM template, refresh mvnw-template/
#   tools/sandbox/warm-maven.sh --check   compare versions.properties with Maven Central
#
# It builds a throwaway project in $WORK/env/warm/ from tools/sandbox/pom-template.xml
# plus the libraries in tools/sandbox/versions.properties (JMH, the PostgreSQL driver,
# Jedis, kafka-clients, H3, SLF4J), generates the script-only Maven wrapper there,
# copies it to tools/sandbox/mvnw-template/ and runs ./mvnw verify, exec:java, a short
# JMH run and an offline (-o) verify. Run inside the services wrapper to exercise the
# clients too:  tools/sandbox/with-services.sh postgres,valkey,kafka -- tools/sandbox/warm-maven.sh
set -euo pipefail
here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export SD_TOOLS="$here"
# shellcheck source=tools/sandbox/env.sh
source "$here/env.sh"
props="$here/versions.properties"
template="$here/pom-template.xml"
proj="$WORK/env/warm"
say() { printf '%s\n' "$*"; }
die() { printf 'warm-maven.sh: %s\n' "$*" >&2; exit 1; }
v() { awk -F= -v k="$1" '$1 == k { print substr($0, length(k) + 2); found = 1 } END { exit !found }' "$props" || die "$1 is missing from $props"; }

# ---------------------------------------------------------------- --check
if [ "${1:-}" = "--check" ]; then
  newest() { # group artifact prefix: newest stable version that starts with prefix
    curl -fsSL "https://repo.maven.apache.org/maven2/${1//.//}/$2/maven-metadata.xml" \
      | grep -oE '<version>[^<]+</version>' | sed -E 's#</?version>##g' \
      | grep -E "^[0-9]" | grep -E "^$3" | grep -viE 'alpha|beta|rc|-M[0-9]|milestone|snapshot' | sort -V | tail -1
  }
  printf '%-30s %-10s %-12s %s\n' key pinned "same line" "newest stable"
  while read -r key coord line; do
    pin="$(v "$key")"
    g="${coord%%:*}" a="${coord#*:}"
    case "$line" in major) pre="${pin%%.*}." ;; minor) pre="${pin%.*}." ;; esac
    printf '%-30s %-10s %-12s %s\n' "$key" "$pin" "$(newest "$g" "$a" "$pre")" "$(newest "$g" "$a" "")"
  done <<'EOF'
maven.version org.apache.maven:apache-maven minor
junit.version org.junit:junit-bom major
assertj.version org.assertj:assertj-core major
jmh.version org.openjdk.jmh:jmh-core major
postgresql.version org.postgresql:postgresql major
jedis.version redis.clients:jedis major
kafka-clients.version org.apache.kafka:kafka-clients minor
h3.version com.uber:h3 major
slf4j.version org.slf4j:slf4j-simple major
maven-clean-plugin.version org.apache.maven.plugins:maven-clean-plugin major
maven-resources-plugin.version org.apache.maven.plugins:maven-resources-plugin major
maven-compiler-plugin.version org.apache.maven.plugins:maven-compiler-plugin major
maven-surefire-plugin.version org.apache.maven.plugins:maven-surefire-plugin major
maven-jar-plugin.version org.apache.maven.plugins:maven-jar-plugin major
exec-maven-plugin.version org.codehaus.mojo:exec-maven-plugin major
maven-wrapper-plugin.version org.apache.maven.plugins:maven-wrapper-plugin major
EOF
  exit 0
fi

# ---------------------------------------------------------------- the throwaway project
# The template and versions.properties must agree (the template cannot read the file).
python3 - "$template" "$props" <<'PY'
import re, sys
pom = open(sys.argv[1], encoding="utf-8").read()
props = dict(l.split("=", 1) for l in open(sys.argv[2], encoding="utf-8").read().splitlines() if l and not l.startswith("#"))
props["maven.compiler.release"] = props["java.release"]
bad = [f"{k}: template {v}, versions.properties {props.get(k)}"
       for k, v in re.findall(r"<([\w.-]+)>([^<]+)</\1>", pom.split("<properties>")[1].split("</properties>")[0])
       if k in props and props[k] != v]
if bad:
    sys.exit("warm-maven.sh: pom-template.xml and versions.properties disagree:\n  " + "\n  ".join(bad))
PY

rm -rf "$proj"
mkdir -p "$proj/src/main/java/example/sangam/warm" "$proj/src/test/java/example/sangam/warm" "$proj/src/test/resources"
python3 - "$template" "$props" "$proj/pom.xml" <<'PY'
import sys
pom = open(sys.argv[1], encoding="utf-8").read()
props = dict(l.split("=", 1) for l in open(sys.argv[2], encoding="utf-8").read().splitlines() if l and not l.startswith("#"))
def sub(old, new):
    global pom
    if old not in pom:
        sys.exit(f"warm-maven.sh: pom-template.xml no longer contains {old!r}")
    pom = pom.replace(old, new, 1)
sub("<artifactId>sangam-lab</artifactId>", "<artifactId>sd-warm-up</artifactId>")
sub("<name>Sangam lab</name>", "<name>Maven cache warm-up (tools/sandbox/warm-maven.sh)</name>")
sub("<exec.mainClass>example.sangam.Main</exec.mainClass>", "<exec.mainClass>example.sangam.warm.Main</exec.mainClass>")
extra = ["jmh.version", "postgresql.version", "jedis.version", "kafka-clients.version", "h3.version", "slf4j.version"]
sub("    <assertj.version>", "".join(f"    <{k}>{props[k]}</{k}>\n" for k in extra) + "    <assertj.version>")
deps = [("org.openjdk.jmh", "jmh-core", "jmh.version"), ("org.postgresql", "postgresql", "postgresql.version"),
        ("redis.clients", "jedis", "jedis.version"), ("org.apache.kafka", "kafka-clients", "kafka-clients.version"),
        ("com.uber", "h3", "h3.version"), ("org.slf4j", "slf4j-api", "slf4j.version"),
        ("org.slf4j", "slf4j-simple", "slf4j.version")]
sub("    <!-- The project's own dependencies go here. -->\n", "".join(
    f"    <dependency>\n      <groupId>{g}</groupId>\n      <artifactId>{a}</artifactId>\n      <version>${{{k}}}</version>\n    </dependency>\n"
    for g, a, k in deps))
sub("          <!-- Annotation processors (JMH) are listed here: see docs/ENV.md. -->\n",
    "          <annotationProcessorPaths>\n            <path>\n              <groupId>org.openjdk.jmh</groupId>\n"
    "              <artifactId>jmh-generator-annprocess</artifactId>\n              <version>${jmh.version}</version>\n"
    "            </path>\n          </annotationProcessorPaths>\n")
open(sys.argv[3], "w", encoding="utf-8").write(pom)
PY

cat >"$proj/src/main/java/example/sangam/warm/Main.java" <<'EOF'
package example.sangam.warm;

public class Main {
    public static void main(String[] args) {
        System.out.println("exec:java ran " + Main.class.getName() + " on Java " + Runtime.version());
    }
}
EOF
cat >"$proj/src/main/java/example/sangam/warm/SumBenchmark.java" <<'EOF'
package example.sangam.warm;

import java.util.concurrent.TimeUnit;
import java.util.stream.LongStream;
import org.openjdk.jmh.annotations.Benchmark;
import org.openjdk.jmh.annotations.BenchmarkMode;
import org.openjdk.jmh.annotations.Mode;
import org.openjdk.jmh.annotations.OutputTimeUnit;
import org.openjdk.jmh.annotations.Scope;
import org.openjdk.jmh.annotations.State;

@State(Scope.Benchmark)
@BenchmarkMode(Mode.AverageTime)
@OutputTimeUnit(TimeUnit.NANOSECONDS)
public class SumBenchmark {
    private final long[] values = LongStream.range(0, 1_000).toArray();

    @Benchmark
    public long sum() {
        long total = 0;
        for (long v : values) {
            total += v;
        }
        return total;
    }
}
EOF
cat >"$proj/src/test/java/example/sangam/warm/TemplateTest.java" <<'EOF'
package example.sangam.warm;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

class TemplateTest {
    @Test
    void runsOnJava25OrNewer() {
        assertThat(Runtime.version().feature()).isGreaterThanOrEqualTo(25);
    }

    @ParameterizedTest
    @CsvSource({"100, 250, 350", "1, 99, 100"})
    void addsPaise(long a, long b, long total) {
        assertThat(Math.addExact(a, b)).isEqualTo(total);
    }
}
EOF
cat >"$proj/src/test/java/example/sangam/warm/ClientsTest.java" <<'EOF'
package example.sangam.warm;

import static org.assertj.core.api.Assertions.assertThat;

import com.uber.h3core.H3Core;
import java.sql.DriverManager;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.apache.kafka.clients.consumer.ConsumerConfig;
import org.apache.kafka.clients.consumer.KafkaConsumer;
import org.apache.kafka.clients.producer.KafkaProducer;
import org.apache.kafka.clients.producer.ProducerConfig;
import org.apache.kafka.clients.producer.ProducerRecord;
import org.apache.kafka.common.serialization.StringDeserializer;
import org.apache.kafka.common.serialization.StringSerializer;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import redis.clients.jedis.Jedis;
import redis.clients.jedis.params.SetParams;

/** The client libraries against the services of tools/sandbox/with-services.sh (skipped without them). */
class ClientsTest {
    static String env(String name, String fallback) {
        String value = System.getenv(name);
        return value == null || value.isBlank() ? fallback : value;
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "PGPORT", matches = "\\d+")
    void postgresJdbc() throws Exception {
        String url = "jdbc:postgresql://" + env("PGHOST", "localhost") + ":" + env("PGPORT", "5432") + "/" + env("PGDATABASE", "sangam");
        try (var connection = DriverManager.getConnection(url, env("PGUSER", "sangam"), env("PGPASSWORD", "sangam"));
             var rs = connection.createStatement().executeQuery("select version()")) {
            assertThat(rs.next()).isTrue();
            assertThat(rs.getString(1)).startsWith("PostgreSQL 19");
        }
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "VALKEY_PORT", matches = "\\d+")
    void valkeyHoldWithExpiry() {
        try (var valkey = new Jedis(env("VALKEY_HOST", "localhost"), Integer.parseInt(env("VALKEY_PORT", "6379")))) {
            assertThat(valkey.set("hold:seat-12", "buyer-7", SetParams.setParams().nx().px(5000))).isEqualTo("OK");
            assertThat(valkey.set("hold:seat-12", "buyer-8", SetParams.setParams().nx().px(5000))).isNull();
            assertThat(valkey.pttl("hold:seat-12")).isBetween(1L, 5000L);
            assertThat(valkey.info("server")).contains("valkey_version:9.");
        }
    }

    @Test
    @EnabledIfEnvironmentVariable(named = "KAFKA_BOOTSTRAP", matches = ".+")
    void kafkaTransactionIsReadOnceCommitted() {
        String bootstrap = env("KAFKA_BOOTSTRAP", "localhost:9092");
        Map<String, Object> producerConfig = Map.of(
                ProducerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap,
                ProducerConfig.TRANSACTIONAL_ID_CONFIG, "warm-up-relay",
                ProducerConfig.KEY_SERIALIZER_CLASS_CONFIG, StringSerializer.class,
                ProducerConfig.VALUE_SERIALIZER_CLASS_CONFIG, StringSerializer.class);
        try (var producer = new KafkaProducer<String, String>(producerConfig)) {
            producer.initTransactions();
            producer.beginTransaction();
            producer.send(new ProducerRecord<>("ledger-events", "pay-1", "captured"));
            producer.commitTransaction();
        }
        Map<String, Object> consumerConfig = Map.of(
                ConsumerConfig.BOOTSTRAP_SERVERS_CONFIG, bootstrap,
                ConsumerConfig.GROUP_ID_CONFIG, "warm-up",
                ConsumerConfig.AUTO_OFFSET_RESET_CONFIG, "earliest",
                ConsumerConfig.ISOLATION_LEVEL_CONFIG, "read_committed",
                ConsumerConfig.KEY_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class,
                ConsumerConfig.VALUE_DESERIALIZER_CLASS_CONFIG, StringDeserializer.class);
        try (var consumer = new KafkaConsumer<String, String>(consumerConfig)) {
            consumer.subscribe(List.of("ledger-events"));
            List<String> values = new ArrayList<>();
            long deadline = System.nanoTime() + Duration.ofSeconds(30).toNanos();
            while (values.isEmpty() && System.nanoTime() < deadline) {
                consumer.poll(Duration.ofMillis(200)).forEach(r -> values.add(r.value()));
            }
            assertThat(values).containsExactly("captured");
        }
    }

    @Test
    void h3IndexesBengaluru() throws Exception {
        H3Core h3 = H3Core.newInstance();
        String cell = h3.latLngToCellAddress(12.9716, 77.5946, 9);
        assertThat(cell).hasSize(15);
        assertThat(h3.getResolution(cell)).isEqualTo(9);
    }
}
EOF
printf 'org.slf4j.simpleLogger.defaultLogLevel=warn\n' >"$proj/src/test/resources/simplelogger.properties"

# ---------------------------------------------------------------- the Maven wrapper
maven_version="$(v maven.version)"
cd "$proj"
if command -v mvn >/dev/null 2>&1; then
  say "== Maven wrapper (script-only, Maven $maven_version) with $(mvn -v 2>/dev/null | head -1)"
  mvn -N -B -q wrapper:wrapper -Dtype=only-script -Dmaven="$maven_version"
elif [ -x "$here/mvnw-template/mvnw" ]; then
  say "== Maven wrapper (script-only, Maven $maven_version) with the existing template"
  cp "$here/mvnw-template/mvnw" "$here/mvnw-template/mvnw.cmd" . && mkdir -p .mvn/wrapper
  cp "$here/mvnw-template/.mvn/wrapper/maven-wrapper.properties" .mvn/wrapper/
  ./mvnw -N -B -q wrapper:wrapper -Dtype=only-script -Dmaven="$maven_version"
else
  die "neither mvn nor tools/sandbox/mvnw-template/mvnw is available"
fi
[ -f mvnw ] && [ -f mvnw.cmd ] && [ -f .mvn/wrapper/maven-wrapper.properties ] || die "wrapper:wrapper did not create mvnw, mvnw.cmd and .mvn/wrapper/maven-wrapper.properties"
[ ! -e .mvn/wrapper/maven-wrapper.jar ] || die "the wrapper must be script-only (no maven-wrapper.jar)"
grep -q "apache-maven-$maven_version-bin.zip" .mvn/wrapper/maven-wrapper.properties || die "the wrapper does not point at Maven $maven_version"
# Pin the distribution's SHA-512 (published next to it on Maven Central); mvnw checks it after downloading.
sha512="$(curl -fsSL "https://repo.maven.apache.org/maven2/org/apache/maven/apache-maven/$maven_version/apache-maven-$maven_version-bin.zip.sha512" | grep -oE '^[0-9a-f]{128}')" \
  || die "cannot read the SHA-512 of apache-maven-$maven_version-bin.zip from Maven Central"
printf 'distributionSha512Sum=%s\n' "$sha512" >>.mvn/wrapper/maven-wrapper.properties

# ---------------------------------------------------------------- build, run, offline
say "== ./mvnw -B clean verify (downloads what is missing into $WORK/m2/repository)"
if ! ./mvnw -B -ntp clean verify >"$proj/build.log" 2>&1; then
  tail -n 60 "$proj/build.log" >&2
  die "./mvnw clean verify failed in $proj (log: $proj/build.log)"
fi
grep -E '^\[(INFO|WARNING)\] Tests run:|BUILD SUCCESS' "$proj/build.log" | tail -n 3
say "== ./mvnw -q exec:java"
./mvnw -B -q exec:java
say "== JMH through exec:java (one short iteration, no fork)"
./mvnw -B -q exec:java -Dexec.mainClass=org.openjdk.jmh.Main \
  -Dexec.args="-f 0 -wi 0 -i 1 -r 200ms -foe true -rf text -rff $proj/target/jmh.txt SumBenchmark" >"$proj/target/jmh.log" 2>&1 \
  || { tail -n 30 "$proj/target/jmh.log" >&2; die "the JMH run failed"; }
grep -E 'SumBenchmark\.sum' "$proj/target/jmh.txt" || die "no JMH result in target/jmh.txt"
say "== offline: ./mvnw -o -q -B clean verify"
./mvnw -o -q -B clean verify
say "   offline build OK; Surefire: $(cat target/surefire-reports/*.txt | grep -o 'Tests run: [0-9]*, Failures: [0-9]*, Errors: [0-9]*, Skipped: [0-9]*' | awk -F'[:,] *' '{r+=$2; f+=$4; e+=$6; s+=$8} END {print r " tests, " f " failures, " e " errors, " s " skipped"}')"

# ---------------------------------------------------------------- the template copy
mkdir -p "$here/mvnw-template/.mvn/wrapper"
cp mvnw mvnw.cmd "$here/mvnw-template/"
cp .mvn/wrapper/maven-wrapper.properties "$here/mvnw-template/.mvn/wrapper/"
chmod 755 "$here/mvnw-template/mvnw"
say "== wrapper template refreshed in tools/sandbox/mvnw-template/; local repository $(du -sh "$WORK/m2/repository" | cut -f1)"
