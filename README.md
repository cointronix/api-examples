# Cointronix Screened Stablecoin Routing API — Examples

> **The first swap, bridge and send with a built-in stablecoin blacklist check.**

Public, runnable `curl`, Node.js (zero dependencies), Python, and OpenAPI 3.1 examples for the [Cointronix Screened Stablecoin Routing API](https://cointronix.com/api) (`https://api.cointronix.com/v1`).

**Cointronix** ([cointronix.com](https://cointronix.com)) is a non-custodial stablecoin routing software interface built for stablecoin users, corporate treasury software, settlement tools, and wallets — with **`$0 Cointronix fee`**.

---

## Why Teams Integrate the Cointronix API

- **Automatic Pre-Sign Blacklist & Sanctions Screening (Eagle Virtual Crypto Sanctions & Blacklist Check):** Every `POST /v1/quotes` and `POST /v1/tx/build` request screens both sender and recipient addresses against stablecoin issuer Blacklist, Freeze & Seize records (including cross-network blocking for Ethereum-compatible addresses) before returning a route or unsigned transaction. Cointronix also checks the sending and receiving addresses against government sanctions lists. The checks match addresses only. They do not identify people or trace funds.
- **Ed25519 Signed Screening Receipts:** Every successful `POST /v1/tx/build` returns a canonical JSON `receipt` and detached Ed25519 signature (`receipt_sig`) recording what was checked and found at the stated times, with list and rule versions. Verify any receipt offline against [`https://cointronix.com/.well-known/receipt-keys.json`](https://cointronix.com/.well-known/receipt-keys.json) or in the browser at [`https://cointronix.com/receipts`](https://cointronix.com/receipts).
- **Non-Custodial Unsigned Payloads & Contract Allowlist:** Cointronix never holds custody of funds or private keys. Every built Ethereum-compatible transaction is checked server-side against audited third-party settlement contracts (`/v1/allowlist`) and bound to the route; your own wallet or signing system inspects, signs, and broadcasts independently.
- **Multi-Provider Stablecoin Routing:** Compares Circle CCTP V2 (native USDC transfers with automatic 1-step delivery), Across, KyberSwap, LI.FI, and NEAR Intents 1Click across 19 networks (17 EVM networks, Solana, and Tron) in one API.
- **`$0 Cointronix fee`:** Cointronix adds nothing to the provider's price. Network gas and third-party provider fees are quoted explicitly.

---

## Quick Start (No API Key Needed)

The read-only discovery endpoints (`GET /v1/health`, `GET /v1/stats`, `GET /v1/tokens`, `GET /v1/allowlist`) work immediately without an API key:

```bash
# 1. Try with curl
./examples/curl/01-public-catalog.sh

# 2. Try with Node.js (Node 20+, zero dependencies)
node examples/node/public-catalog.mjs

# 3. Try with Python (Python 3.10+, standard library only)
python3 examples/python/public_catalog.py
```

---

## Authenticated Examples (`POST /v1/quotes` & `POST /v1/tx/build`)

`POST /v1/quotes` and `POST /v1/tx/build` require an API key sent in the `X-API-Key` header from your server (never embed your key in a browser page or mobile app). Requests without a key return `403 api_key_or_web_session_required`.

```bash
export COINTRONIX_API_KEY="your-api-key"

# Screened Ethereum -> Base USDC quote (curl)
./examples/curl/02-screened-quote.sh

# End-to-end quote -> allowlist check -> build -> local Ed25519 receipt verification (Node.js)
node examples/node/screened-quote-and-build.mjs

# Screened quote (Python)
python3 examples/python/screened_quote.py
```

### Verify a Signed Screening Receipt Locally

Every `POST /v1/tx/build` response includes `receipt` (canonical JSON string) and `receipt_sig` (base64 Ed25519 signature). Verify them offline using Cointronix's published keys at `https://cointronix.com/.well-known/receipt-keys.json`:

```bash
# Node.js (zero external dependencies; uses built-in node:crypto)
node examples/node/verify-receipt.mjs path/to/build-response.json

# Python (requires `pip install cryptography`)
python3 examples/python/verify_receipt.py path/to/build-response.json
```

---

## Public API Endpoints

Base URL: `https://api.cointronix.com/v1` · Full machine-readable spec: [`openapi.yaml`](./openapi.yaml)

| Method & Path | Auth | Purpose |
|---|---|---|
| `GET /v1/health` | None | Service liveness and loaded network/coin counts. |
| `GET /v1/stats` | None | Live Eagle Virtual Crypto Sanctions & Blacklist Check coverage totals (`chains_checked`, `coins`, `events`, `restricted_usd_cents_total`). |
| `GET /v1/tokens` | None | Verified stablecoin and native gas catalog (`?chain_id=8453&popular=true&cctp_only=true`). |
| `GET /v1/allowlist` | None | Audited third-party settlement contract addresses for client-side verification. |
| `POST /v1/quotes` | `X-API-Key` | Screens `sender` and `recipient` addresses first (`403` if restricted, `503` if screening is unavailable), then returns ranked quotes. |
| `POST /v1/tx/build` | `X-API-Key` | Re-screens addresses, checks EVM calldata against the contract allowlist and route, and returns unsigned transaction payload(s) with an Ed25519 signed screening receipt. |
| `GET /v1/tx/{srcChain}/{txHash}` | None | Reads live Circle CCTP V2 confirmation or cross-network settlement status directly from blockchains and bridge protocols. |

**Rate limits & request limits:** Read-only `GET` endpoints allow up to 120 requests/minute per caller and endpoint. Request bodies over 64 KiB return `413`. Unlisted paths return `404`. API-key callers cannot currently build LI.FI routes starting on Solana (`403 provider_not_available_for_api_keys`).

---

## Need a Standalone Address Lookup API?

Cointronix does not expose a standalone address-lookup endpoint — screening runs inside quote and transaction-build requests. If your system needs standalone address screening against stablecoin blacklists and government sanctions lists in one API call, use the [Eagle Virtual Crypto Sanctions & Blacklist Check (Verdict) API](https://eaglevirtual.com/api?utm_source=cointronix&utm_medium=referral&utm_campaign=github_api_examples).

---

## What the API Keeps

For each transfer it builds, the API keeps a signed screening receipt (addresses, transfer details, networks, and check results) for up to 10 years, along with limited technical and security records — such as IP addresses and API usage metrics — as needed to protect the service and meet legal obligations. It does not keep accounts or saved wallet names. See [cointronix.com/what-we-keep](https://cointronix.com/what-we-keep) and [cointronix.com/privacy](https://cointronix.com/privacy).

A screening receipt records what was checked and what was found at the stated times; it is not legal, sanctions, or AML clearance. Always inspect every unsigned transaction in your own signing system before signing.

---

## Request an API Key & Contact

- **API keys & corporate treasury integrations:** [sales@cointronix.com](mailto:sales@cointronix.com) (include your company name, use case, networks, and expected volumes)
- **Technical API support:** [support@cointronix.com](mailto:support@cointronix.com)
- **General inquiries:** [hello@cointronix.com](mailto:hello@cointronix.com)
- **Documentation:** [https://cointronix.com/api](https://cointronix.com/api) · [https://cointronix.com/solutions/corporate-treasury](https://cointronix.com/solutions/corporate-treasury) · [https://cointronix.com/fees](https://cointronix.com/fees)

---

*Technical software documentation and examples only — Cointronix is a non-custodial stablecoin routing software interface and does not hold private keys, accept deposits, or provide financial or legal advice.*
