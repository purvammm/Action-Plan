# shellcheck shell=bash
# Source this file in the build sandbox: `. tools/sandbox-env.sh`
# It points the build at tools installed under /root/.cache (the sandbox's only
# persistent, writable location outside the repository). On your own machine you
# do not need it: install the tools normally and the scripts find them on PATH.

export PATH="/root/.cache/bin:/root/.cache/apache-maven-3.10.3/bin:/root/.cache/node-tools/node_modules/.bin:/root/.cache/aws-emulator/opt/aws-emulator/bin:$PATH"
export MAVEN_OPTS="-Dmaven.repo.local=/root/.cache/m2 ${MAVEN_OPTS:-}"
export EMULATOR_BIN="/root/.cache/aws-emulator/opt/aws-emulator/bin/aws-emulator"
export EMULATOR_TELEMETRY=off
export JAVA_RUNNER_CP_FILE="/root/.cache/java-runner.cp"
export PYTHON_BIN="/root/.pyenv/versions/3.12.13/bin/python3"
export PYTHONPATH="/root/.cache/pylib${PYTHONPATH:+:$PYTHONPATH}"
export NODE_TOOLS="/root/.cache/node-tools/node_modules"
export PLAYWRIGHT_BROWSERS_PATH="/root/.cache/ms-playwright"
export CDK_DISABLE_VERSION_CHECK=1
export CDK_DISABLE_CLI_TELEMETRY=true
export npm_config_cache="/root/.npm"
