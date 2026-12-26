#!/usr/bin/env bash
# emulator-images.sh VERSION...: pushes stand-in images of the catalogue service to kl-catalogue in AWS Emulator,
# one per version tag, with the registry API calls that docker push makes: BatchCheckLayerAvailability,
# InitiateLayerUpload, UploadLayerPart and CompleteLayerUpload for each blob, then PutImage with the manifest.
#
# Why stand-ins: the build sandbox has no Docker, and AWS Emulator performs a container's program itself, with a few
# built-in programs (sh, curl, httpd and others) and no Java. Each stand-in is a small linux/arm64 image that runs as
# user 65534. Its entrypoint is a short sh script that serves the catalogue service's /health and /api/info from files
# with the emulator's httpd on port 8080, and leaves /health out when FAIL_HEALTH=true. So health checks pass and fail
# in the emulator the way they do for the real service, which answers 503 where the stand-in answers 404.
# In your account you push the real image with build-push.sh instead. It refuses to run against a real account.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
WORK="$HERE/work/stand-in"
q() { aws "$@" --output text; }

if [ "$#" -eq 0 ]; then
  echo "usage: ./emulator-images.sh VERSION [VERSION ...]   for example: ./emulator-images.sh 1.5.0 1.6.0" >&2
  exit 2
fi
if [ "$(q sts get-caller-identity --query Account)" != "000000000000" ]; then
  echo "This script is only for AWS Emulator. In your account, build and push the real image with build-push.sh." >&2
  exit 1
fi
aws ecr describe-repositories --repository-names kl-catalogue >/dev/null 2>&1 \
  || { echo "kl-catalogue does not exist yet: run setup-ecr.sh first." >&2; exit 1; }

digest() { printf 'sha256:%s' "$(sha256sum "$1" | cut -d' ' -f1)"; }
# upload FILE: put one blob into the repository unless it is there already, and print its digest
upload() {
  local file=$1 d id
  d=$(digest "$file")
  if [ "$(q ecr batch-check-layer-availability --repository-name kl-catalogue --layer-digests "$d" \
      --query 'layers[0].layerAvailability')" != "AVAILABLE" ]; then
    id=$(q ecr initiate-layer-upload --repository-name kl-catalogue --query uploadId)
    aws ecr upload-layer-part --repository-name kl-catalogue --upload-id "$id" --part-first-byte 0 \
      --part-last-byte $(( $(stat -c %s "$file") - 1 )) --layer-part-blob "fileb://$file" >/dev/null
    aws ecr complete-layer-upload --repository-name kl-catalogue --upload-id "$id" --layer-digests "$d" >/dev/null
  fi
  printf '%s' "$d"
}

for VERSION in "$@"; do
  if aws ecr describe-images --repository-name kl-catalogue --image-ids "imageTag=$VERSION" >/dev/null 2>&1; then
    echo "kl-catalogue:$VERSION is already in the repository (tags are immutable): kept"
    continue
  fi
  D="$WORK/$VERSION"
  rm -rf "$D"; mkdir -p "$D/root/opt/kl"
  printf 'kl-catalogue %s (AWS Emulator stand-in)\n' "$VERSION" > "$D/root/opt/kl/VERSION"
  # One layer, built the same way every time (sorted names, fixed times and owners), so its digest never changes
  tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner -C "$D/root" -cf "$D/layer.tar" .
  gzip -n -9 -c "$D/layer.tar" > "$D/layer.tar.gz"
  # The program the emulator runs in place of java -jar: the service's two read-only endpoints, served from files
  SCRIPT=$(cat <<EOF
v="\${APP_VERSION:-$VERSION}"; p="\${PORT:-8080}"; mkdir -p /tmp/www/api
printf '{"service":"kl-catalogue","version":"%s","host":"stand-in","az":"local"}' "\$v" > /tmp/www/api/info
if [ "\$FAIL_HEALTH" = "true" ]; then echo "kl-catalogue \$v (stand-in): FAIL_HEALTH=true, so /health will fail"; else echo ok > /tmp/www/health; fi
echo "kl-catalogue \$v listening on port \$p (AWS Emulator stand-in)"
exec httpd -f -p "\$p" -h /tmp/www
EOF
)
  jq -n --arg v "$VERSION" --arg script "$SCRIPT" --arg diff "$(digest "$D/layer.tar")" '{
    architecture: "arm64", os: "linux",
    config: {User: "65534:65534", ExposedPorts: {"8080/tcp": {}}, WorkingDir: "/opt/kl",
      Env: ["PATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin", "APP_VERSION=\($v)", "PORT=8080"],
      Entrypoint: ["sh", "-c", $script]},
    rootfs: {type: "layers", diff_ids: [$diff]}}' > "$D/config.json"
  CONFIG=$(upload "$D/config.json")
  LAYER=$(upload "$D/layer.tar.gz")
  jq -n --arg c "$CONFIG" --argjson cs "$(stat -c %s "$D/config.json")" \
    --arg l "$LAYER" --argjson ls "$(stat -c %s "$D/layer.tar.gz")" '{
    schemaVersion: 2, mediaType: "application/vnd.oci.image.manifest.v1+json",
    config: {mediaType: "application/vnd.oci.image.config.v1+json", digest: $c, size: $cs},
    layers: [{mediaType: "application/vnd.oci.image.layer.v1.tar+gzip", digest: $l, size: $ls}]}' > "$D/manifest.json"
  aws ecr put-image --repository-name kl-catalogue --image-tag "$VERSION" --image-manifest "file://$D/manifest.json" \
    --image-manifest-media-type application/vnd.oci.image.manifest.v1+json \
    --query 'image.imageId.[imageTag,imageDigest]' --output text | sed 's/^/pushed stand-in /'
done
