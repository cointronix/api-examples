#!/usr/bin/env node
/**
 * Standalone Ed25519 Screening Receipt verifier for Cointronix.
 * Node.js 20+, zero external dependencies (uses built-in node:crypto).
 *
 * Verifies:
 *   1. Exact RFC 8785 canonical JSON format of `receipt`
 *   2. Signing key lookup against https://cointronix.com/.well-known/receipt-keys.json
 *   3. UTC date-window coverage (`valid_from` .. `valid_to`) for `issued_at`
 *   4. Detached Ed25519 signature (`receipt_sig`) over the exact UTF-8 bytes of `receipt`
 *
 * CLI usage:
 *   node examples/node/verify-receipt.mjs path/to/build-response.json
 *
 * Note: A screening receipt records what was checked and what was found at the stated
 * times; it is not legal, sanctions, or AML clearance.
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const RECEIPT_KEYS_URL = 'https://cointronix.com/.well-known/receipt-keys.json';
const ED25519_SPKI_PREFIX = Buffer.from('302a300506032b6570032100', 'hex');

export function canonicalize(value) {
  if (value === null) return 'null';
  if (typeof value === 'boolean') return value ? 'true' : 'false';
  if (typeof value === 'string') return JSON.stringify(value);
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) {
      throw new Error('Receipt contains non-integer number; cannot canonicalize');
    }
    return String(value);
  }
  if (Array.isArray(value)) return `[${value.map(canonicalize).join(',')}]`;
  if (typeof value === 'object') {
    const keys = Object.keys(value).sort();
    return `{${keys.map((k) => `${JSON.stringify(k)}:${canonicalize(value[k])}`).join(',')}}`;
  }
  throw new Error('Unsupported value type in receipt');
}

export function keyCoversDate(key, issuedAt) {
  if (typeof issuedAt !== 'string' || issuedAt.length < 10) return false;
  const day = issuedAt.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  if (key.valid_from && day < key.valid_from) return false;
  if (key.valid_to && day > key.valid_to) return false;
  return true;
}

export function verifyReceiptSignature({ receipt, receipt_sig }, keys) {
  if (typeof receipt !== 'string' || typeof receipt_sig !== 'string') {
    return { valid: false, reason: 'missing_receipt_or_signature' };
  }

  let doc;
  try {
    doc = JSON.parse(receipt);
  } catch {
    return { valid: false, reason: 'invalid_json' };
  }

  // Ensure the signed bytes match RFC 8785 canonical JSON identically.
  try {
    if (canonicalize(doc) !== receipt) {
      return { valid: false, reason: 'non_canonical_receipt' };
    }
  } catch {
    return { valid: false, reason: 'uncanonicalizable_receipt' };
  }

  const key = (keys ?? []).find((k) => k.key_id === doc.key_id);
  if (!key) {
    return { valid: false, reason: `unknown_key_id:${doc.key_id ?? ''}` };
  }
  if (!keyCoversDate(key, doc.issued_at)) {
    return { valid: false, reason: 'key_not_valid_for_issued_at' };
  }

  const rawPub = Buffer.from(key.public_key, 'base64');
  const sig = Buffer.from(receipt_sig, 'base64');
  if (rawPub.length !== 32 || sig.length !== 64) {
    return { valid: false, reason: 'invalid_key_or_signature_length' };
  }

  const pubKeyObj = crypto.createPublicKey({
    key: Buffer.concat([ED25519_SPKI_PREFIX, rawPub]),
    format: 'der',
    type: 'spki',
  });

  const ok = crypto.verify(null, Buffer.from(receipt, 'utf8'), pubKeyObj, sig);
  if (!ok) {
    return { valid: false, reason: 'signature_mismatch' };
  }

  return {
    valid: true,
    key_id: doc.key_id,
    schema: doc.schema,
    receipt_id: doc.receipt_id,
    issued_at: doc.issued_at,
    outcome: doc.outcome,
    route: doc.route,
  };
}

export async function fetchReceiptKeys(url = RECEIPT_KEYS_URL) {
  const res = await fetch(url, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`Failed to fetch receipt keys (${url}): HTTP ${res.status}`);
  }
  const body = await res.json();
  return body.keys ?? [];
}

async function cli() {
  const filePath = process.argv[2];
  if (!filePath) {
    console.error('Usage: node examples/node/verify-receipt.mjs <receipt-or-build-response.json>');
    process.exit(1);
  }
  const payload = JSON.parse(fs.readFileSync(filePath, 'utf8'));
  const keys = await fetchReceiptKeys();
  const result = verifyReceiptSignature(payload, keys);
  console.log(JSON.stringify(result, null, 2));
  if (!result.valid) process.exit(1);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  cli().catch((err) => {
    console.error(err.message);
    process.exit(1);
  });
}
