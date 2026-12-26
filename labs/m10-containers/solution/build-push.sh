#!/usr/bin/env bash
# build-push.sh VERSION [--dry-run]: builds the catalogue service image for linux/arm64 from the Dockerfile next to
# this script and pushes it to the repository kl-catalogue with the tag VERSION (1.5.0 first, then 1.6.0).
#   1. checks the Dockerfile (EXERCISE 1), the JAR and the repository;
#   2. logs Docker in to your private registry, builds linux/arm64 with docker buildx and pushes in one step;
#   3. reads back what ECR stored: the digest, the size, the CPU architecture and user of the image, the scan status.
# It needs Docker Engine with the buildx plugin in WSL 2, and the JAR from (cd ../shared/catalogue-service && mvn -q package).
# --dry-run does step 1 and prints the commands of step 2 without running them, so it also works without Docker.
# The repository has immutable tags: pushing a VERSION that is already there fails with ImageTagAlreadyExistsException.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
LAB="$(cd "$HERE/.." && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=SCRIPTDIR/../lab-env.sh
. "$LAB/lab-env.sh"
say() { printf '== %s\n' "$*"; }
stop() { printf 'STOP: %s\n' "$*" >&2; exit 1; }

VERSION="${1:-}"
DRY=0
if [ "${2:-}" = "--dry-run" ]; then DRY=1; fi
if ! [[ "$VERSION" =~ ^[0-9]+\.[0-9]+\.[0-9]+$ ]]; then
  echo "usage: $0 VERSION [--dry-run]   for example: $0 1.6.0" >&2
  exit 2
fi
# Work from the lab folder, so that the commands below (and the ones it prints) use short relative paths.
cd "$LAB"
DOCKERFILE="$(basename "$HERE")/Dockerfile"
JAR_DIR="../shared/catalogue-service/target"

say "1. Check the Dockerfile, the JAR and the repository"
grep -qE '^FROM public\.ecr\.aws/amazoncorretto/amazoncorretto:25\.[0-9]+\.[0-9]+-al2023-headless\b' "$DOCKERFILE" \
  || stop "Dockerfile: EXERCISE 1 is not done: no FROM line with the Corretto 25 headless image from ECR Public, pinned to a patch tag such as 25.0.5-al2023-headless."
grep -qE '^USER [1-9][0-9]*(:[1-9][0-9]*)?\s*$' "$DOCKERFILE" \
  || stop "Dockerfile: EXERCISE 1 is not done: no USER line with a numeric user that is not root (65534:65534)."
grep -qE '^ENTRYPOINT \["java",.*"-XX:MaxRAMPercentage=75".*"-jar", ?"/opt/kl/kl-catalogue\.jar"\]' "$DOCKERFILE" \
  || stop "Dockerfile: EXERCISE 1 is not done: no exec-form ENTRYPOINT that starts java with -XX:MaxRAMPercentage=75 and -jar /opt/kl/kl-catalogue.jar."
grep -E '^(FROM|USER|ENTRYPOINT) ' "$DOCKERFILE"
if grep -qE '^RUN ' "$DOCKERFILE"; then
  echo "note: the Dockerfile has a RUN step, so building linux/arm64 on an x86 laptop runs it under QEMU emulation (slow)"
fi
if grep -qE '^HEALTHCHECK ' "$DOCKERFILE"; then
  echo "note: ECS ignores a HEALTHCHECK built into the image; it uses the healthCheck in the task definition"
fi
[ -f "$JAR_DIR/kl-catalogue.jar" ] || stop "$JAR_DIR/kl-catalogue.jar is missing: run (cd ../shared/catalogue-service && mvn -q package) first."
echo "JAR: $(stat -c %s "$JAR_DIR/kl-catalogue.jar") bytes in $JAR_DIR"
[ "$REPO_URI" != "None" ] || stop "the repository kl-catalogue does not exist: run setup-ecr.sh first."
if aws ecr describe-images --repository-name kl-catalogue --image-ids "imageTag=$VERSION" >/dev/null 2>&1; then
  stop "kl-catalogue:$VERSION is already in the repository, and its tags are immutable: build the next version instead."
fi
echo "target: $REPO_URI:$VERSION"

say "2. Log in, build linux/arm64 and push $REPO_URI:$VERSION"
# The docker-container builder can produce images for other platforms on any Docker Engine; --push sends the result
# straight to ECR. --provenance=false keeps the tag a single arm64 image instead of an index with an attestation.
COMMANDS=$(cat <<EOF
aws ecr get-login-password --region $REGION | docker login --username AWS --password-stdin $REGISTRY
docker buildx inspect kl-builder >/dev/null 2>&1 || docker buildx create --name kl-builder --driver docker-container --bootstrap
docker buildx build --builder kl-builder --platform linux/arm64 --provenance=false --build-arg APP_VERSION=$VERSION -f $DOCKERFILE -t $REPO_URI:$VERSION --push $JAR_DIR
EOF
)
if [ "$DRY" = "1" ]; then
  echo "dry run: the commands this step runs are"
  printf '%s\n' "$COMMANDS" | sed 's/^/  /'
  exit 0
fi
command -v docker >/dev/null || stop "docker is not installed in this shell: install Docker Engine with the buildx plugin (see the lab setup)."
aws ecr get-login-password --region "$REGION" | docker login --username AWS --password-stdin "$REGISTRY"
docker buildx inspect kl-builder >/dev/null 2>&1 || docker buildx create --name kl-builder --driver docker-container --bootstrap
docker buildx build --builder kl-builder --platform linux/arm64 --provenance=false --build-arg "APP_VERSION=$VERSION" \
  -f "$DOCKERFILE" -t "$REPO_URI:$VERSION" --push "$JAR_DIR"

say "3. What ECR stored"
aws ecr describe-images --repository-name kl-catalogue --image-ids "imageTag=$VERSION" --output text \
  --query 'imageDetails[0].[imageTags[0], imageDigest, imageSizeInBytes, imageManifestMediaType]'
kl_image_config "$VERSION" | jq -c '{architecture, os, user: .config.User, entrypoint: .config.Entrypoint}'
aws ecr describe-image-scan-findings --repository-name kl-catalogue --image-id "imageTag=$VERSION" --output text \
  --query 'imageScanStatus.[status, description]' 2>/dev/null || echo "scan on push: not reported yet"
