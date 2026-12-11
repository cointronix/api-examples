#!/usr/bin/env bash
# Build an unsigned transaction + Ed25519 signed screening receipt via POST /v1/tx/build.
#
# Usage:
#   export COINTRONIX_API_KEY="your-key"
#   ./examples/curl/03-build-tx.sh [quote-response.json]
#
# Requires jq (or use examples/node/screened-quote-and-build.mjs with zero dependencies).
set -euo pipefail

: "${COINTRONIX_API_KEY:?Set COINTRONIX_API_KEY first (request a key at sales@cointronix.com)}"
command -v jq >/dev/null 2>&1 || { echo "Install jq or run: node examples/node/screened-quote-and-build.mjs" >&2; exit 1; }

BASE_URL="${COINTRONIX_API_BASE:-https://api.cointronix.com}"
SENDER="${SENDER_ADDRESS:-0x1111111111111111111111111111111111111111}"
RECIPIENT="${RECIPIENT_ADDRESS:-$SENDER}"
QUOTE_FILE="${1:-}"

if [[ -z "$QUOTE_FILE" ]]; then
  QUOTE_JSON="$(curl -fsS -X POST "${BASE_URL}/v1/quotes" \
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
    }")"
else
  QUOTE_JSON="$(cat "$QUOTE_FILE")"
fi

SELECTED="$(echo "$QUOTE_JSON" | jq '.quotes[0]')"
if [[ "$SELECTED" == "null" ]]; then
  echo "No quotes returned in response." >&2
  exit 1
fi

PAYLOAD="$(jq -n \
  --arg sender "$SENDER" \
  --arg recipient "$RECIPIENT" \
  --argjson selected "$SELECTED" \
  '{
    action: "swap_bridge",
    src_chain_id: "1",
    dst_chain_id: "8453",
    src_token: "USDC",
    dst_token: "USDC",
    amount_raw: "1000000000",
    sender: $sender,
    recipient: $recipient,
    selected_option: $selected
  }')"

curl -fsS -X POST "${BASE_URL}/v1/tx/build" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: ${COINTRONIX_API_KEY}" \
  -d "$PAYLOAD"
echo ""
