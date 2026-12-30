#!/usr/bin/env bash
# Remove every resource deploy.sh created, then show that nothing is left. Run it when lab 13 is done. Not run in
# the build sandbox against a real project; verify.sh runs it against the simulated cloud CLI after deploy.sh and
# checks that the simulated project is empty afterwards.
# Exit status: 0 when every listing is empty, 1 when something is left.
set -uo pipefail
PROJECT=${PROJECT:-pravah-mitra-lab13}
REGION=asia-south1
SA=pravah-mitra-run@$PROJECT.iam.gserviceaccount.com
gcloud config set project "$PROJECT"

gcloud run services delete pravah-mitra-api --region="$REGION" --quiet          # every revision goes with it
gcloud artifacts repositories delete pravah --location="$REGION" --quiet        # images are billed storage
for secret in pravah-api-keys pravah-hosted-api-key pravah-customer-ref-key; do
  gcloud secrets delete "$secret" --quiet                                       # every version, and its IAM binding
done
gcloud iam service-accounts delete "$SA" --quiet
BILLING=$(gcloud billing projects describe "$PROJECT" --format='value(billingAccountName)')
BILLING=${BILLING#billingAccounts/}
for budget in $(gcloud billing budgets list --billing-account="$BILLING" --filter='displayName~^pravah-lab13' \
                --format='value(name)'); do
  gcloud billing budgets delete "$budget" --quiet                               # the alert and the spend cap
done

echo "--- what is left (each list should be empty):"
left=$( {
  gcloud run services list --region="$REGION" --format='value(metadata.name)'
  gcloud artifacts repositories list --location="$REGION" --format='value(name)'
  gcloud secrets list --format='value(name)'
  gcloud iam service-accounts list --filter="email:pravah-mitra-run@" --format='value(email)'
  gcloud billing budgets list --billing-account="$BILLING" --filter='displayName~^pravah-lab13' --format='value(name)'
} 2>/dev/null )
if [ -n "$left" ]; then
  echo "$left"
  echo "NOT EMPTY: delete the resources above, or shut the project down (below)"
  exit 1
fi
echo "nothing left"
# To stop everything for good: unlink billing first (charges can otherwise run to the end of the billing cycle),
# then shut the project down; it can be restored for 30 days.
#   gcloud billing projects unlink "$PROJECT" && gcloud projects delete "$PROJECT"
