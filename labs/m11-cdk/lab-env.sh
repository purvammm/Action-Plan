# shellcheck shell=bash
# lab-env.sh: source it (source ./lab-env.sh) to set the names this lab uses in your shell:
#   ACCOUNT, ON_EMULATOR   the account the CLI talks to; ON_EMULATOR=1 for AWS Emulator (000000000000)
#   STACKS                 KlNetwork KlData KlApi KlAsync, in the order they are deployed
#   TABLE, POOL_NAME, CLIENT_NAME, API_NAME, FN, ALIAS, UPI_FN, SAGA, BUS, ARCHIVE, CONSUMERS   resource names
#   GITHUB_REPO            purvammm/kiranaloop-platform (override with KL_GITHUB_REPO)
#   DEPLOY_ROLE, READONLY_ROLE   kl-github-deploy (Module 2) and kl-github-readonly
#   EXPIRES                the expires tag for the session: two days from today unless you export EXPIRES
# It only reads. The other scripts of the lab source it too.
LAB_REGION="${AWS_REGION:-ap-south-1}"
ACCOUNT=$(aws sts get-caller-identity --query Account --output text)
ON_EMULATOR=0
if [ "$ACCOUNT" = "000000000000" ]; then ON_EMULATOR=1; fi
STACKS="KlNetwork KlData KlApi KlAsync"
TABLE=kl-orders
POOL_NAME=kl-store-users
CLIENT_NAME=kl-store-app
API_NAME=kl-orders-api
FN=kl-place-order
ALIAS=live
UPI_FN=kl-mock-upi-payment
SAGA=kl-order-saga
BUS=kl-orders-bus
ARCHIVE=kl-orders-archive
CONSUMERS="inventory notifications analytics"
GITHUB_REPO="${KL_GITHUB_REPO:-purvammm/kiranaloop-platform}"
DEPLOY_ROLE=kl-github-deploy
READONLY_ROLE=kl-github-readonly
EXPIRES="${EXPIRES:-$(date -u -d '+2 days' +%F)}"
export ACCOUNT ON_EMULATOR STACKS TABLE POOL_NAME CLIENT_NAME API_NAME FN ALIAS UPI_FN SAGA BUS ARCHIVE CONSUMERS \
  GITHUB_REPO DEPLOY_ROLE READONLY_ROLE EXPIRES LAB_REGION
if [ "${LAB_ENV_QUIET:-0}" != "1" ]; then
  _kl_where=""
  if [ "$ON_EMULATOR" = "1" ]; then _kl_where=" (AWS Emulator)"; fi
  printf 'account %s%s, Region %s, stacks %s, expires %s\n' "$ACCOUNT" "$_kl_where" "$LAB_REGION" "$STACKS" "$EXPIRES"
  unset _kl_where
fi
