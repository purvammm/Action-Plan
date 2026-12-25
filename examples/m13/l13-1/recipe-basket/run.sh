#!/usr/bin/env bash
# Builds the app and runs the five ChatClient calls against the in-process stub model.
set -euo pipefail
"$MVNW" -q -ntp -o package -DskipTests
java -jar target/app.jar
