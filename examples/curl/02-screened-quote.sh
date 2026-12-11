#!/usr/bin/env bash
# Request a pre-screened USDC quote (Ethereum -> Base) via POST /v1/quotes.
# Requires a server-side API key from sales@cointronix.com.
set -euo pipefail

: "${COINTRONIX_API_KEY:?Set COINTRONIX_API_KEY first (request a key at sales@cointronix.com)}"

BASE_URL="${COINTRONIX_API_BASE:-https://api.cointronix.com}"
SENDER="${SENDER_ADDRESS:-0x1111111111111111111111111111111111111111}"
RECIPIENT="${RECIPIENT_ADDRESS:-$SENDER}"

curl -sS -i -X POST "${BASE_URL}/v1/quotes" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${COINTRONIX_API_KEY}" \
  -d "{
    \"action\": \"swap_bridge\",
    \"src_chain_id\": \"1\",
    \"dst_chain_id\": \"8453\",
    \"src_token\": \"USDC\",
    \"dst_token\": \"USDC\",
    \"amount_raw\": \"1000000000\",
    \"sender\": \"${SENDER}\",
    \"recipient\": \"${RECIPIENT}\"
  }"
echo ""
