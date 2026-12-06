#!/usr/bin/env bash
set -euo pipefail

DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$DIR"

if [ -f "ca-cert.pem" ] && [ -f "community-service-cert.pem" ]; then
  echo "[mesh-certs] Existing mTLS certificates found in $DIR"
  exit 0
fi

echo "[mesh-certs] Generating Mesh Root CA..."
openssl req -x509 -newkey rsa:2048 -nodes \
  -keyout ca-key.pem -out ca-cert.pem -days 365 \
  -subj "/CN=bottradeforex-mesh-ca/O=BotTradeForex"

SERVICES=(
  "envoy-gateway"
  "auth-service"
  "market-data-service"
  "workspace-service"
  "alert-service"
  "community-service"
)

for SVC in "${SERVICES[@]}"; do
  echo "[mesh-certs] Issuing mTLS workload certificate for ${SVC}..."
  cat > "${SVC}.ext" <<EOF
authorityKeyIdentifier=keyid,issuer
basicConstraints=CA:FALSE
keyUsage = digitalSignature, keyEncipherment
extendedKeyUsage = serverAuth, clientAuth
subjectAltName = DNS:${SVC},DNS:${SVC}-sidecar,DNS:localhost,IP:127.0.0.1,URI:spiffe://cluster.local/ns/bottradeforex/sa/${SVC}
EOF

  openssl req -newkey rsa:2048 -nodes \
    -keyout "${SVC}-key.pem" -out "${SVC}.csr" \
    -subj "/CN=${SVC}/O=BotTradeForex"

  openssl x509 -req -in "${SVC}.csr" \
    -CA ca-cert.pem -CAkey ca-key.pem -CAcreateserial \
    -out "${SVC}-cert.pem" -days 365 -extfile "${SVC}.ext"

  rm -f "${SVC}.csr" "${SVC}.ext"
done

chmod 644 ./*.pem
echo "[mesh-certs] Generated mTLS certificates for all mesh workloads."
