#!/usr/bin/env bash
# Inside a Spring Boot uber jar, and the layers a container image is built from.
set -uo pipefail
# No -o: the CycloneDX goal skips itself when Maven runs offline.
"$MVNW" -q -ntp package -DskipTests || exit 1
rm -rf extracted app before.txt
say() { echo "\$ $1"; eval "$1"; }
layer_hashes() { # one content hash per layer directory (file contents only, not timestamps)
  for d in dependencies spring-boot-loader snapshot-dependencies application; do
    printf '%-22s %s\n' "$d" "$( (cd "extracted/$d" 2>/dev/null && find . -type f | sort | xargs -r sha256sum) | sha256sum | cut -c1-12)"
  done
}

say "ls -l target/app.jar | awk '{ print \$5, \$NF }'"
say "unzip -l target/app.jar | awk '{ print \$4 }' | grep -E '^(BOOT-INF/lib/|BOOT-INF/classes/|org/springframework/boot/loader/).+[^/]\$' | cut -d/ -f1-2 | sort | uniq -c"
say "unzip -p target/app.jar META-INF/MANIFEST.MF | grep -E 'Main-Class|Start-Class|Spring-Boot-(Version|Classes|Lib|Layers-Index)'"
say "java -Djarmode=tools -jar target/app.jar list-layers"
say "java -Djarmode=tools -jar target/app.jar extract --layers --launcher --destination extracted > /dev/null"
say "du -sh extracted/* | sort -h"
layer_hashes > before.txt
say "java -Djarmode=tools -jar target/app.jar extract --destination app > /dev/null && ls app && ls app/lib | wc -l"
say "java -Djarmode=tools -jar target/app.jar sbom | jq -r '.metadata.component.name + \" \" + .metadata.component.version + \": \" + (.components | length | tostring) + \" components\"'"
say "java -Djarmode=tools -jar target/app.jar sbom | jq -r '.components[] | select(.name == \"tomcat-embed-core\") | .purl'"

echo "== change one line of application code, rebuild, extract again"
sed -i 's/Toned milk 500 ml/Toned milk 500 ml (pouch)/' src/main/java/in/rasoirush/catalogue/CatalogueApplication.java
"$MVNW" -q -ntp package -DskipTests || exit 1
rm -rf extracted && java -Djarmode=tools -jar target/app.jar extract --layers --launcher --destination extracted > /dev/null
layer_hashes | paste - <(cut -c24- before.txt) | awk '{ printf "%-22s %s\n", $1, ($2 == $3 ? "unchanged" : "CHANGED") }'
sed -i 's/Toned milk 500 ml (pouch)/Toned milk 500 ml/' src/main/java/in/rasoirush/catalogue/CatalogueApplication.java
rm -rf extracted app before.txt
