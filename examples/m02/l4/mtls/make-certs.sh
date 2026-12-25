#!/usr/bin/env bash
# Makes a tiny internal PKI for the mTLS demo with the JDK's keytool:
#   ca.p12          the "SangamOne internal CA" (the only certificate both sides trust)
#   ledger.p12      server certificate for the ledger service, signed by the CA
#   payments.p12    client certificate for payments-api, signed by the CA
#   notify.p12      client certificate for notify-worker, signed by the CA (may connect, may not post)
#   rogue.p12       a self-signed certificate that claims to be payments-api
#   trust.p12       the trust store: only the CA's certificate
# Identities are SPIFFE-style URIs in the subject alternative name; leaf certificates live one day.
# The keystore password comes from the environment, never from this file:
#   export KEYSTORE_PASS=$(openssl rand -hex 16) && bash make-certs.sh && java MtlsDemo.java
set -euo pipefail
: "${KEYSTORE_PASS:?export KEYSTORE_PASS first (see the comment at the top)}"
cd "$(dirname "$0")"
rm -f ./*.p12 ./*.pem ./*.csr
kt() { keytool -storetype PKCS12 -storepass "$KEYSTORE_PASS" "$@" 2>/dev/null; }

kt -genkeypair -keystore ca.p12 -alias ca -keyalg EC -groupname secp256r1 \
   -dname "CN=SangamOne internal CA" -ext bc:c -validity 30
kt -exportcert -keystore ca.p12 -alias ca -rfc -file ca.pem

issue() {   # issue <file> <subject CN> <subject alternative names> <extended key usage>
  kt -genkeypair -keystore "$1.p12" -alias "$1" -keyalg EC -groupname secp256r1 -dname "CN=$2"
  kt -certreq -keystore "$1.p12" -alias "$1" -file "$1.csr"
  kt -gencert -keystore ca.p12 -alias ca -infile "$1.csr" -outfile "$1.pem" -rfc -validity 1 \
     -ext "san=$3" -ext "eku=$4"
  kt -importcert -keystore "$1.p12" -alias ca -file ca.pem -noprompt
  kt -importcert -keystore "$1.p12" -alias "$1" -file "$1.pem"
}
issue ledger   "ledger"        "dns:ledger.pay.sangam.example,ip:127.0.0.1,uri:spiffe://sangam.example/ns/pay/sa/ledger" serverAuth
issue payments "payments-api"  "uri:spiffe://sangam.example/ns/pay/sa/payments-api" clientAuth
issue notify   "notify-worker" "uri:spiffe://sangam.example/ns/notify/sa/notify-worker" clientAuth
kt -genkeypair -keystore rogue.p12 -alias rogue -keyalg EC -groupname secp256r1 -dname "CN=payments-api" \
   -ext "san=uri:spiffe://sangam.example/ns/pay/sa/payments-api" -validity 1
kt -importcert -keystore trust.p12 -alias ca -file ca.pem -noprompt
echo "Issued ledger, payments-api and notify-worker (signed by the internal CA) and rogue (self-signed)"
