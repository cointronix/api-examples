#!/usr/bin/env python3
"""Request a pre-screened USDC quote (Ethereum -> Base) via POST /v1/quotes.

Uses the Python 3 standard library only. Requires a server-side API key from
sales@cointronix.com set in COINTRONIX_API_KEY.

Run:
    export COINTRONIX_API_KEY="your-api-key"
    python3 examples/python/screened_quote.py
"""
import json
import os
import sys
import urllib.error
import urllib.request

BASE_URL = os.environ.get("COINTRONIX_API_BASE", "https://api.cointronix.com")


def main() -> None:
    api_key = os.environ.get("COINTRONIX_API_KEY")
    if not api_key:
        print("Set COINTRONIX_API_KEY first (request a key at sales@cointronix.com).", file=sys.stderr)
        sys.exit(1)

    sender = os.environ.get("SENDER_ADDRESS", "0x1111111111111111111111111111111111111111")
    recipient = os.environ.get("RECIPIENT_ADDRESS", sender)

    payload = json.dumps({
        "action": "swap_bridge",
        "src_chain_id": "1",
        "dst_chain_id": "8453",
        "src_token": "USDC",
        "dst_token": "USDC",
        "amount_raw": "1000000000",  # 1,000 USDC (6 decimals)
        "sender": sender,
        "recipient": recipient,
    }).encode("utf-8")

    req = urllib.request.Request(
        f"{BASE_URL}/v1/quotes",
        data=payload,
        method="POST",
        headers={
            "Accept": "application/json",
            "Content-Type": "application/json",
            "X-API-Key": api_key,
            "User-Agent": "cointronix-api-examples/1.0",
        },
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as err:
        body = err.read().decode("utf-8", errors="replace")
        if err.code == 403:
            print(f"Quote refused (HTTP 403 - restricted address or invalid API key): {body}", file=sys.stderr)
        elif err.code == 503:
            print(f"Screening or valuation temporarily unavailable (fail-closed HTTP 503): {body}", file=sys.stderr)
        else:
            print(f"POST /v1/quotes failed with HTTP {err.code}: {body}", file=sys.stderr)
        sys.exit(1)

    quotes = data.get("quotes", [])
    print(f"Quote ID: {data.get('quote_id')} ({len(quotes)} route(s))")
    for q in quotes:
        print(
            f"  - {q.get('provider_label')} ({q.get('provider')}) | "
            f"out_raw={q.get('amount_out_raw')} | "
            f"cointronix_fee_bps={q.get('cointronix_fee_bps')} | "
            f"est={q.get('estimated_seconds')}s"
        )


if __name__ == "__main__":
    main()
