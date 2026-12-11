#!/usr/bin/env python3
"""Keyless discovery example for the Cointronix Screened Stablecoin Routing API.

Uses the Python 3 standard library only (zero third-party packages required).

Run:
    python3 examples/python/public_catalog.py
"""
import json
import os
import urllib.request

BASE_URL = os.environ.get("COINTRONIX_API_BASE", "https://api.cointronix.com")


def get_json(path: str) -> dict:
    req = urllib.request.Request(
        f"{BASE_URL}{path}",
        headers={"Accept": "application/json", "User-Agent": "cointronix-api-examples/1.0"},
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def main() -> None:
    health = get_json("/v1/health")
    stats = get_json("/v1/stats")
    tokens = get_json("/v1/tokens?chain_id=8453&popular=true")
    allowlist = get_json("/v1/allowlist")

    ev = stats.get("eagle_virtual", {})
    restricted_cents = ev.get("restricted_usd_cents_total")
    restricted_usd = f"${int(restricted_cents) / 100:,.0f}" if restricted_cents else "n/a"

    print("Cointronix API Health:", {
        "ok": health.get("ok"),
        "chains": health.get("chains"),
        "vetted_deployments": health.get("tokens"),
    })

    print("\nEagle Virtual Crypto Sanctions & Blacklist Check (live):", {
        "chains_checked": ev.get("chains_checked"),
        "unique_coins": ev.get("coins"),
        "events": ev.get("events"),
        "restricted_usd_total": restricted_usd,
    })

    print("\nPopular Vetted Stablecoins on Base (chain_id=8453):")
    for token in tokens.get("tokens", []):
        print(
            f"  - {token['symbol']} ({token.get('issuer', 'n/a')}) | "
            f"{token['address']} | CCTP V2: {bool(token.get('is_cctp_v2'))}"
        )

    print("\nAudited Settlement Contract Allowlist:")
    for provider, addrs in allowlist.get("contracts", {}).items():
        print(f"  - {provider}: {len(addrs)} contract(s)")


if __name__ == "__main__":
    main()
