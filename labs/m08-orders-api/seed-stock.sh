#!/usr/bin/env bash
# shellcheck source-path=SCRIPTDIR
# seed-stock.sh: writes the profile of Sharma Kirana Stores (ST-PUN-0042) and its three stock items with their
# starting quantities and prices, in kl-orders (AWS Emulator or your account). Run it again to reset the stock.
#   PR-ATTA-5KG  Whole wheat atta, 5 kg      40 bags     reorder at 12   Rs 310
#   PR-TOOR-1KG  Toor dal, 1 kg              25 packets  reorder at 15   Rs 160
#   PR-OIL-1L    Sunflower oil, 1 litre      30 bottles  reorder at 20   Rs 155
# The prices live on the stock items so that kl-place-order prices every order on the server, never from the body.
set -euo pipefail
REGION="${AWS_REGION:-ap-south-1}"
export AWS_REGION="$REGION"
HERE="$(cd "$(dirname "$0")" && pwd)"
export LAB_ENV_QUIET=1
# shellcheck source=lab-env.sh
. "$HERE/lab-env.sh"
cat > "$HERE/.seed.json" <<EOF
{ "$TABLE": [
  { "PutRequest": { "Item": { "PK": { "S": "STORE#$STORE_ID" }, "SK": { "S": "PROFILE" },
      "storeName": { "S": "Sharma Kirana Stores" }, "city": { "S": "Pune" }, "pin": { "S": "411038" } } } },
  { "PutRequest": { "Item": { "PK": { "S": "STORE#$STORE_ID" }, "SK": { "S": "STOCK#PR-ATTA-5KG" },
      "productName": { "S": "Whole wheat atta, 5 kg" }, "qty": { "N": "40" }, "reorderLevel": { "N": "12" }, "priceInr": { "N": "310" } } } },
  { "PutRequest": { "Item": { "PK": { "S": "STORE#$STORE_ID" }, "SK": { "S": "STOCK#PR-TOOR-1KG" },
      "productName": { "S": "Toor dal, 1 kg" }, "qty": { "N": "25" }, "reorderLevel": { "N": "15" }, "priceInr": { "N": "160" } } } },
  { "PutRequest": { "Item": { "PK": { "S": "STORE#$STORE_ID" }, "SK": { "S": "STOCK#PR-OIL-1L" },
      "productName": { "S": "Sunflower oil, 1 litre" }, "qty": { "N": "30" }, "reorderLevel": { "N": "20" }, "priceInr": { "N": "155" } } } }
] }
EOF
aws dynamodb batch-write-item --request-items "file://$HERE/.seed.json" --query 'length(UnprocessedItems)' --output text > /dev/null
rm -f "$HERE/.seed.json"
aws dynamodb query --table-name "$TABLE" --consistent-read \
  --key-condition-expression 'PK = :pk AND begins_with(SK, :s)' \
  --expression-attribute-values "{\":pk\":{\"S\":\"STORE#$STORE_ID\"},\":s\":{\"S\":\"STOCK#\"}}" \
  --query 'Items[].[SK.S, qty.N, priceInr.N]' --output text | sed 's/^STOCK#/stock /'
