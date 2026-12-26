#!/usr/bin/env bash
# Installs the build tools into /root/.cache, where tools/sandbox-env.sh expects them.
# Run once in a fresh build sandbox (it is idempotent): bash tools/setup-sandbox.sh
# On your own machine you do not need this: install the tools normally.
set -euo pipefail

CACHE=/root/.cache
EMULATOR_VERSION="${EMULATOR_VERSION:-1.0.1367}"   # the version the stored example outputs were captured with (package names drop the 4th part of versions.json)
MAVEN_VERSION="${MAVEN_VERSION:-3.10.3}"
AWS_CLI_VERSION="${AWS_CLI_VERSION:-2.44.7}"
CDK_CLI_VERSION="${CDK_CLI_VERSION:-2.1152.0}"
SHELLCHECK_VERSION="${SHELLCHECK_VERSION:-v0.12.0}"
PY312=/root/.pyenv/versions/3.12.13/bin/python3
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

mkdir -p "$CACHE/bin" "$CACHE/m2" "$CACHE/pylib" "$CACHE/node-tools"

step() { printf '\n== %s\n' "$*"; }

step "AWS Emulator $EMULATOR_VERSION"
if [ ! -x "$CACHE/aws-emulator/opt/aws-emulator/bin/aws-emulator" ]; then
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/emu.rpm" "https://downloads.aws.com/aws-emulator/packages/aws-emulator/LTS/aws-emulator-${EMULATOR_VERSION}-1-x86_64.rpm"
  mkdir -p "$CACHE/aws-emulator"
  # rpm2archive writes <file>.tgz next to the package; no root, rpm database or cpio needed
  rpm2archive "$tmp/emu.rpm"
  tar -xzf "$tmp/emu.rpm.tgz" -C "$CACHE/aws-emulator"
  rm -rf "$tmp"
fi
"$CACHE/aws-emulator/opt/aws-emulator/bin/aws-emulator" -v | head -1

step "AWS CLI v2 $AWS_CLI_VERSION (official installer; the system CLI breaks when PYTHONPATH points at boto3)"
if [ ! -x "$CACHE/bin/aws" ] || ! grep -q "aws-cli/$AWS_CLI_VERSION " <<< "$("$CACHE/bin/aws" --version 2>/dev/null)"; then
  tmp="$(mktemp -d)"
  curl -fsSL -o "$tmp/awscliv2.zip" "https://awscli.amazonaws.com/awscli-exe-linux-x86_64-$AWS_CLI_VERSION.zip"
  unzip -q "$tmp/awscliv2.zip" -d "$tmp"
  "$tmp/aws/install" -i "$CACHE/aws-cli" -b "$CACHE/bin" --update > /dev/null
  rm -rf "$tmp"
fi
PYTHONPATH="$CACHE/pylib" "$CACHE/bin/aws" --version

step "Maven $MAVEN_VERSION"
if [ ! -x "$CACHE/apache-maven-$MAVEN_VERSION/bin/mvn" ]; then
  curl -fsSL "https://archive.apache.org/dist/maven/maven-3/$MAVEN_VERSION/binaries/apache-maven-$MAVEN_VERSION-bin.tar.gz" | tar -xz -C "$CACHE"
fi
"$CACHE/apache-maven-$MAVEN_VERSION/bin/mvn" -v | head -1

step "shellcheck $SHELLCHECK_VERSION"
if [ ! -x "$CACHE/bin/shellcheck" ]; then
  curl -fsSL "https://github.com/koalaman/shellcheck/releases/download/$SHELLCHECK_VERSION/shellcheck-$SHELLCHECK_VERSION.linux.x86_64.tar.xz" | tar -xJ -C "$CACHE"
  cp "$CACHE/shellcheck-$SHELLCHECK_VERSION/shellcheck" "$CACHE/bin/shellcheck"
fi
"$CACHE/bin/shellcheck" --version | sed -n 2p

step "Python 3.12 with boto3 (for python examples)"
"$PY312" -m pip install --quiet --disable-pip-version-check --upgrade --target "$CACHE/pylib" boto3
PYTHONPATH="$CACHE/pylib" "$PY312" -c 'import boto3; print("boto3", boto3.__version__)'

step "AWS CDK CLI $CDK_CLI_VERSION"
npm install --silent --no-audit --no-fund --prefix "$CACHE/node-tools" "aws-cdk@$CDK_CLI_VERSION"
"$CACHE/node-tools/node_modules/.bin/cdk" --version

export PATH="$CACHE/apache-maven-$MAVEN_VERSION/bin:$PATH"
export MAVEN_OPTS="-Dmaven.repo.local=$CACHE/m2"

step "Java runner classpath (AWS SDK for Java 2.x)"
mvn -q -B -f "$ROOT/tools/java-runner/pom.xml" dependency:build-classpath -Dmdep.outputFile="$CACHE/java-runner.cp"
printf 'classpath entries: %s\n' "$(tr ':' '\n' < "$CACHE/java-runner.cp" | wc -l)"

step "Browser test dependencies (Playwright, axe-core) and Chromium"
(cd "$ROOT" && npm install --silent --no-audit --no-fund)
(cd "$ROOT" && PLAYWRIGHT_BROWSERS_PATH="$CACHE/ms-playwright" npx playwright install chromium > /dev/null)
ls "$CACHE/ms-playwright"

step "Done. In each shell: . tools/sandbox-env.sh"
