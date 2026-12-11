#!/usr/bin/env python3
"""Verify a Cointronix Ed25519 Screening Receipt against published public keys.

Requires:
    pip install cryptography

Run:
    python3 examples/python/verify_receipt.py path/to/build-response.json

Note: A screening receipt records what was checked and what was found at the stated
times; it is not legal, sanctions, or AML clearance.
"""
import base64
import json
import re
import sys
import urllib.request

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

RECEIPT_KEYS_URL = "https://cointronix.com/.well-known/receipt-keys.json"


def canonicalize(value) -> str:
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, str):
        return json.dumps(value, ensure_ascii=False)
    if isinstance(value, int):
        return str(value)
    if isinstance(value, list):
        return "[" + ",".join(canonicalize(item) for item in value) + "]"
    if isinstance(value, dict):
        # RFC 8785 orders keys by UTF-16 code units.
        ordered = sorted(value.keys(), key=lambda k: k.encode("utf-16-be"))
        return "{" + ",".join(f"{json.dumps(k, ensure_ascii=False)}:{canonicalize(value[k])}" for k in ordered) + "}"
    raise ValueError(f"Unsupported value type in receipt: {type(value).__name__}")


def key_covers_date(key: dict, issued_at: str) -> bool:
    if not isinstance(issued_at, str) or len(issued_at) < 10:
        return False
    day = issued_at[:10]
    if not re.match(r"^\d{4}-\d{2}-\d{2}$", day):
        return False
    valid_from = key.get("valid_from")
    valid_to = key.get("valid_to")
    if valid_from and day < valid_from:
        return False
    if valid_to and day > valid_to:
        return False
    return True


def fetch_receipt_keys(url: str = RECEIPT_KEYS_URL) -> list[dict]:
    req = urllib.request.Request(
        url,
        headers={"Accept": "application/json", "User-Agent": "cointronix-api-examples/1.0"},
    )
    with urllib.request.urlopen(req, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8")).get("keys", [])


def verify_receipt(payload: dict, keys: list[dict]) -> dict:
    receipt_text = payload.get("receipt")
    sig_b64 = payload.get("receipt_sig")
    if not isinstance(receipt_text, str) or not isinstance(sig_b64, str):
        return {"valid": False, "reason": "missing_receipt_or_signature"}

    try:
        doc = json.loads(receipt_text)
        if canonicalize(doc) != receipt_text:
            return {"valid": False, "reason": "non_canonical_receipt"}
    except (ValueError, TypeError):
        return {"valid": False, "reason": "invalid_or_non_canonical_json"}

    key = next((k for k in keys if k.get("key_id") == doc.get("key_id")), None)
    if not key:
        return {"valid": False, "reason": f"unknown_key_id:{doc.get('key_id', '')}"}
    if not key_covers_date(key, doc.get("issued_at", "")):
        return {"valid": False, "reason": "key_not_valid_for_issued_at"}

    raw_pub = base64.b64decode(key["public_key"])
    sig = base64.b64decode(sig_b64)
    if len(raw_pub) != 32 or len(sig) != 64:
        return {"valid": False, "reason": "invalid_key_or_signature_length"}

    try:
        Ed25519PublicKey.from_public_bytes(raw_pub).verify(sig, receipt_text.encode("utf-8"))
    except InvalidSignature:
        return {"valid": False, "reason": "signature_mismatch"}

    return {
        "valid": True,
        "key_id": doc.get("key_id"),
        "schema": doc.get("schema"),
        "receipt_id": doc.get("receipt_id"),
        "issued_at": doc.get("issued_at"),
        "outcome": doc.get("outcome"),
        "route": doc.get("route"),
    }


def main() -> None:
    if len(sys.argv) < 2:
        print("Usage: python3 examples/python/verify_receipt.py <receipt-or-build-response.json>", file=sys.stderr)
        sys.exit(1)
    with open(sys.argv[1], "r", encoding="utf-8") as fh:
        payload = json.load(fh)
    result = verify_receipt(payload, fetch_receipt_keys())
    print(json.dumps(result, indent=2))
    if not result["valid"]:
        sys.exit(1)


if __name__ == "__main__":
    main()
