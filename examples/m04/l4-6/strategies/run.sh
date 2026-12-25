#!/usr/bin/env bash
# The same controllers under four configurations: query parameter, media type, path, none.
set -uo pipefail
source ./lib.sh
"$MVNW" -q -ntp -o package -DskipTests || exit 1
P="\$BASE/products/RR-SKU-0042"

echo '### --spring.mvc.apiversion.use.query-parameter=api-version'
start --spring.mvc.apiversion.use.query-parameter=api-version
say "curl -s \"$P?api-version=2\"; echo"
say "curl -s $P; echo"
stop

echo '### --spring.mvc.apiversion.use.media-type-parameter[application/json]=v --spring.mvc.apiversion.default=1.0'
start '--spring.mvc.apiversion.use.media-type-parameter[application/json]=v' --spring.mvc.apiversion.default=1.0
say "curl -s $P -H 'Accept: application/json;v=2'; echo"
say "curl -s $P; echo"
stop

echo '### --spring.mvc.apiversion.use.path-segment=1'
start --spring.mvc.apiversion.use.path-segment=1
say "curl -s \$BASE/api/v2/products/RR-SKU-0042; echo"
say "curl -s \$BASE/api/v1/products/RR-SKU-0042; echo"
say "curl -s $P; echo"
stop

echo '### no strategy configured'
say "java -jar target/app.jar --server.port=0 2>&1 | grep -o 'API version specified, but no ApiVersionStrategy configured' | head -n 1"
exit 0   # the failed start-up above is the expected result
