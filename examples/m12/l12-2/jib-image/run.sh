#!/usr/bin/env bash
# Build an OCI image of catalogue-service with Jib: no Dockerfile and no Docker daemon.
set -uo pipefail
export MAVEN_OPTS="${MAVEN_OPTS:-} --sun-misc-unsafe-memory-access=allow"   # Jib's Guava warns on JDK 25 otherwise
build() { "$MVNW" -q -ntp compile jib:buildTar || exit 1; }
layers() { tar -xOf target/jib-image.tar manifest.json | jq -r '.[0].Layers[]'; }
say() { echo "\$ $1"; eval "$1"; }

echo '$ ./mvnw -q compile jib:buildTar'
build
say "jq -r .imageDigest target/jib-image.json"
say "tar -xOf target/jib-image.tar config.json | jq -c '{created, User: .config.User, Entrypoint: .config.Entrypoint, ExposedPorts: (.config.ExposedPorts | keys)}'"
say "tar -xOf target/jib-image.tar config.json | jq -r '(.config.Env[] | select(startswith(\"JAVA_VERSION\"))), \"ubuntu \" + .config.Labels[\"org.opencontainers.image.version\"]'"
echo '$ tar -tvf target/jib-image.tar   # layer sizes, with the step that made each of the last four'
tar -xOf target/jib-image.tar config.json \
  | jq -r '.history[] | select(.empty_layer != true) | if (.created_by | startswith("jib")) then "jib: " + .comment else "eclipse-temurin:25-jre" end' > steps.txt
echo "  $(wc -l < steps.txt) layers: $(grep -vc '^jib' steps.txt) from the base image, $(grep -c '^jib' steps.txt) from Jib"
layers > before.txt
paste -d' ' <(for l in $(cat before.txt); do tar -tvf target/jib-image.tar "$l" | awk '{ print $3 }'; done) steps.txt \
  | awk '{ size = $1; $1 = ""; printf "%12s bytes %s\n", size, $0 }' | tail -5
echo '== build again without changes'
build
say "jq -r .imageDigest target/jib-image.json"
echo '== change one line of application code and rebuild'
sed -i 's/Toned milk 500 ml/Toned milk 500 ml (pouch)/' src/main/java/in/rasoirush/catalogue/CatalogueApplication.java
build
layers > after.txt
paste -d' ' before.txt after.txt steps.txt | awk '{ $3 = $3; printf "%-16s %s\n", ($1 == $2 ? "unchanged" : "CHANGED"), substr($0, index($0, $3)) }' | tail -5
sed -i 's/Toned milk 500 ml (pouch)/Toned milk 500 ml/' src/main/java/in/rasoirush/catalogue/CatalogueApplication.java
rm -f steps.txt before.txt after.txt
