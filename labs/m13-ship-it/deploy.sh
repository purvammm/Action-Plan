#!/usr/bin/env bash
# Deploy Pravah Mitra's service to Cloud Run in Mumbai with the course's cost guardrails: a USD 1 budget alert first,
# a USD 1 spend cap on Cloud Run, scale to zero, at most one instance, no GPU, keys in Secret Manager, the IAM
# invoker check on. Not run in the build sandbox: it needs a Google Cloud project with billing, the gcloud CLI and
# Docker, and it creates billable resources. verify.sh runs it against a simulated cloud CLI (tools/sim-cloud/).
#
# Needs, exported in this shell (they go straight into Secret Manager and nowhere else):
#   PRAVAH_API_KEYS          client:key pairs for the calling systems, e.g. pravah-app:<long random key>
#   PRAVAH_HOSTED_API_KEY    the hosted model provider's key, a project key with its own monthly limit
#   PRAVAH_CUSTOMER_REF_KEY  the HMAC key that turns customer IDs into references on spans
# Usage: ./deploy.sh                       build, push and deploy (the first deploy creates everything)
#        ./deploy.sh --rollback REVISION   move all traffic back to REVISION (no build, no new revision)
set -euo pipefail
cd "$(dirname "$0")"
PROJECT=${PROJECT:-pravah-mitra-lab13}                 # your own project ID
REGION=asia-south1                                     # Mumbai: a Tier 1 price region, close to Pravah's users
REPO=pravah
SERVICE=pravah-mitra-api
TAG=${TAG:-2027.02.1}
IMAGE=$REGION-docker.pkg.dev/$PROJECT/$REPO/$SERVICE:$TAG
SA=pravah-mitra-run@$PROJECT.iam.gserviceaccount.com
EMBED=${EMBED:-text-embedding-3-small}                 # the hosted embedding model the index is built with
CLOUD_RUN_SERVICE_ID=152E-C115-5142                    # Cloud Run's billing service ID, for the spend cap

gcloud config set project "$PROJECT"

if [ "${1:-}" = "--rollback" ]; then
  # Every deploy is an immutable revision; moving traffic back takes seconds because the old image is still stored.
  gcloud run services update-traffic "$SERVICE" --region="$REGION" --to-revisions="${2:?name a revision}=100"
  exit 0
fi
: "${PRAVAH_API_KEYS:?export PRAVAH_API_KEYS}" "${PRAVAH_HOSTED_API_KEY:?export PRAVAH_HOSTED_API_KEY}"
: "${PRAVAH_CUSTOMER_REF_KEY:?export PRAVAH_CUSTOMER_REF_KEY}"

gcloud services enable run.googleapis.com artifactregistry.googleapis.com secretmanager.googleapis.com \
  billingbudgets.googleapis.com

# 1. The guardrails come first. A USD 1 budget for this project, alerting at 50%, 90% and 100%: it only alerts.
BILLING=$(gcloud billing projects describe "$PROJECT" --format='value(billingAccountName)')
BILLING=${BILLING#billingAccounts/}
gcloud billing budgets create --billing-account="$BILLING" --display-name="pravah-lab13 alert USD 1" \
  --budget-amount=1USD --filter-projects="projects/$PROJECT" \
  --threshold-rule=percent=0.5 --threshold-rule=percent=0.9 --threshold-rule=percent=1.0
#    A spend cap pauses new Cloud Run usage in this project for the rest of the month once estimated costs pass
#    USD 1. gcloud has no flag for it, so it goes through the Budget API; it is not instant, and overage is billed.
cat > spend-cap.json <<JSON
{"displayName": "pravah-lab13 cap USD 1",
 "budgetFilter": {"projects": ["projects/$PROJECT"], "services": ["services/$CLOUD_RUN_SERVICE_ID"],
                  "creditTypesTreatment": "EXCLUDE_ALL_CREDITS", "calendarPeriod": "MONTH"},
 "amount": {"specifiedAmount": {"units": "1", "nanos": 0}},
 "thresholdRules": [{"thresholdPercent": 0.5}, {"thresholdPercent": 0.8}, {"thresholdPercent": 1.0}],
 "notificationsRule": {"enableProjectLevelRecipients": true},
 "spendCap": {"inputState": "CONFIGURED"}}
JSON
curl -fsS -X POST -H "Authorization: Bearer $(gcloud auth print-access-token)" \
  -H "x-goog-user-project: $PROJECT" -H "Content-Type: application/json; charset=utf-8" -d @spend-cap.json \
  "https://billingbudgets.googleapis.com/v1/billingAccounts/$BILLING/budgets"
rm -f spend-cap.json

# 2. The chunk vectors for the hosted embedding model (about 39,000 tokens, a fraction of a cent). The local
#    vectors came from embeddinggemma; two embedding models must never share an index.
if [ "${SKIP_INDEX:-0}" != 1 ] && [ ! -f "index/$EMBED.npz" ]; then
  (cd solution && PRAVAH_BACKEND=hosted PRAVAH_HOSTED_EMBED="$EMBED" uv run python -m pravah_ship.index)
fi

# 3. The image: built for linux/amd64 (an Apple silicon Mac builds arm64 otherwise) and pushed to Artifact Registry.
gcloud artifacts repositories create "$REPO" --repository-format=docker --location="$REGION" \
  --description="Pravah Mitra images for lab 13"
gcloud auth configure-docker "$REGION-docker.pkg.dev" --quiet
docker build --platform linux/amd64 -f Dockerfile -t "$IMAGE" ..
docker push "$IMAGE"

# 4. Secrets live in Secret Manager; the service's own account may read only these three.
printf '%s' "$PRAVAH_API_KEYS" | gcloud secrets create pravah-api-keys --data-file=-
printf '%s' "$PRAVAH_HOSTED_API_KEY" | gcloud secrets create pravah-hosted-api-key --data-file=-
printf '%s' "$PRAVAH_CUSTOMER_REF_KEY" | gcloud secrets create pravah-customer-ref-key --data-file=-
gcloud iam service-accounts create pravah-mitra-run --display-name="Pravah Mitra on Cloud Run"
for secret in pravah-api-keys pravah-hosted-api-key pravah-customer-ref-key; do
  gcloud secrets add-iam-policy-binding "$secret" --member="serviceAccount:$SA" --role=roles/secretmanager.secretAccessor
done

# 5. Deploy. --min/--max are service-level limits; a hosted model replaces Ollama, which cannot run in 1 GiB.
gcloud run deploy "$SERVICE" --image="$IMAGE" --region="$REGION" --service-account="$SA" \
  --min=0 --max=1 --concurrency=20 --cpu=1 --memory=1Gi --timeout=60 \
  --no-allow-unauthenticated \
  --set-secrets=PRAVAH_API_KEYS=pravah-api-keys:latest,PRAVAH_HOSTED_API_KEY=pravah-hosted-api-key:latest,PRAVAH_CUSTOMER_REF_KEY=pravah-customer-ref-key:latest \
  --set-env-vars=PRAVAH_BACKEND=hosted,PRAVAH_HOSTED_SMALL=gpt-6-luna,PRAVAH_HOSTED_LARGE=gpt-6.2-sol,PRAVAH_HOSTED_EMBED=$EMBED,PRAVAH_DEADLINE_S=30,PRAVAH_MAX_STREAMS=16,PRAVAH_DAILY_TOKENS=2000000,OTEL_INSTRUMENTATION_GENAI_CAPTURE_CONTENT=NO_CONTENT \
  --startup-probe=httpGet.path=/readyz,periodSeconds=5,failureThreshold=24 \
  --liveness-probe=httpGet.path=/healthz,periodSeconds=30,failureThreshold=3 \
  --labels=course=genai,lab=13

# 6. A smoke test as the deployer: an ID token for Cloud Run's invoker check, the API key for the service itself.
URL=$(gcloud run services describe "$SERVICE" --region="$REGION" --format='value(status.url)')
curl -fsS "$URL/healthz" -H "X-Serverless-Authorization: Bearer $(gcloud auth print-identity-token)"
echo
echo "deployed $IMAGE to $URL"
# Release the next version safely: deploy with --no-traffic --tag=next, test the tag's URL, then shift traffic;
# roll back with ./deploy.sh --rollback <previous revision> (gcloud run revisions list --service=$SERVICE).
# Remove everything with ./teardown.sh when the lab is done.
