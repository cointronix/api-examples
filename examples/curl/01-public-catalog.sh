#!/usr/bin/env bash
# Keyless read-only endpoints on https://api.cointronix.com/v1
# Works immediately without an API key (rate limit: 120 req/min per endpoint).
set -euo pipefail

BASE_URL="${COINTRONIX_API_BASE:-https://api.cointronix.com}"

echo "=== 1. GET /v1/health ==="
curl -fsS "${BASE_URL}/v1/health"
echo -e "\n"

echo "=== 2. GET /v1/stats (live Eagle Virtual Crypto Sanctions & Blacklist Check totals) ==="
curl -fsS "${BASE_URL}/v1/stats"
echo -e "\n"

echo "=== 3. GET /v1/tokens?chain_id=8453&popular=true (popular vetted stablecoins on Base) ==="
curl -fsS "${BASE_URL}/v1/tokens?chain_id=8453&popular=true"
echo -e "\n"

echo "=== 4. GET /v1/allowlist (audited third-party settlement contracts) ==="
curl -fsS "${BASE_URL}/v1/allowlist"
echo ""
