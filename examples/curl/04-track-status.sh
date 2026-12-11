#!/usr/bin/env bash
# Check live Circle CCTP V2 or cross-network settlement status via GET /v1/tx/{srcChain}/{txHash}.
#
# Usage:
#   ./examples/curl/04-track-status.sh <src_chain_id> <tx_hash> [dst_chain_id] [provider]
# Example:
#   ./examples/curl/04-track-status.sh 1 0xYourTxHash 8453 circle_cctp_v2
set -euo pipefail

SRC_CHAIN="${1:?Usage: $0 <src_chain_id> <tx_hash> [dst_chain_id] [provider]}"
TX_HASH="${2:?Usage: $0 <src_chain_id> <tx_hash> [dst_chain_id] [provider]}"
DST_CHAIN="${3:-}"
PROVIDER="${4:-}"
BASE_URL="${COINTRONIX_API_BASE:-https://api.cointronix.com}"

QUERY=""
[[ -n "$DST_CHAIN" ]] && QUERY="${QUERY}&dst_chain=${DST_CHAIN}"
[[ -n "$PROVIDER" ]] && QUERY="${QUERY}&provider=${PROVIDER}"
[[ -n "$QUERY" ]] && QUERY="?${QUERY#&}"

curl -fsS "${BASE_URL}/v1/tx/${SRC_CHAIN}/${TX_HASH}${QUERY}"
echo ""
