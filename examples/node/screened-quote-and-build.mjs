#!/usr/bin/env node
/**
 * End-to-end screened quote -> allowlist check -> unsigned tx build -> local Ed25519 receipt verification.
 * Node.js 20+, zero external dependencies.
 *
 * Run:
 *   export COINTRONIX_API_KEY="your-api-key"
 *   node examples/node/screened-quote-and-build.mjs
 */
import { fetchReceiptKeys, verifyReceiptSignature } from './verify-receipt.mjs';

const BASE_URL = process.env.COINTRONIX_API_BASE ?? 'https://api.cointronix.com';
const API_KEY = process.env.COINTRONIX_API_KEY;
const SENDER = process.env.SENDER_ADDRESS ?? '0x1111111111111111111111111111111111111111';
const RECIPIENT = process.env.RECIPIENT_ADDRESS ?? SENDER;

if (!API_KEY) {
  console.error('Set COINTRONIX_API_KEY first (request a server-side key at sales@cointronix.com).');
  process.exit(1);
}

async function apiJson(path, init = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init.headers ?? {}),
    },
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json().catch(() => ({}));
  return { status: res.status, ok: res.ok, body };
}

async function main() {
  const intent = {
    action: 'swap_bridge',
    src_chain_id: '1',
    dst_chain_id: '8453',
    src_token: 'USDC',
    dst_token: 'USDC',
    amount_raw: '1000000000', // 1,000 USDC (6 decimals)
    sender: SENDER,
    recipient: RECIPIENT,
  };

  // 1. Fetch audited router allowlist for client-side verification.
  const allowRes = await apiJson('/v1/allowlist');
  if (!allowRes.ok) throw new Error(`GET /v1/allowlist failed: HTTP ${allowRes.status}`);
  const allowedByProvider = new Map(
    Object.entries(allowRes.body.contracts ?? {}).map(([p, list]) => [
      p,
      new Set((list ?? []).map((a) => String(a).toLowerCase())),
    ])
  );

  // 2. Request screened quotes (screens both sender and recipient addresses first).
  const quoteRes = await apiJson('/v1/quotes', {
    method: 'POST',
    headers: { 'X-API-Key': API_KEY },
    body: JSON.stringify(intent),
  });

  if (quoteRes.status === 403) {
    console.error('Quote refused (HTTP 403): restricted address or invalid API key.', quoteRes.body);
    process.exit(1);
  }
  if (quoteRes.status === 503) {
    console.error('Screening or valuation temporarily unavailable (fail-closed HTTP 503). Retry later.');
    process.exit(1);
  }
  if (!quoteRes.ok || !Array.isArray(quoteRes.body.quotes) || quoteRes.body.quotes.length === 0) {
    throw new Error(`POST /v1/quotes returned HTTP ${quoteRes.status} with no executable quotes.`);
  }

  const selected = quoteRes.body.quotes[0];
  console.log('Selected route:', {
    provider: selected.provider,
    provider_label: selected.provider_label,
    amount_out_raw: selected.amount_out_raw,
    cointronix_fee_bps: selected.cointronix_fee_bps,
    estimated_seconds: selected.estimated_seconds,
  });

  // 3. Build unsigned transaction + signed screening receipt.
  const buildRes = await apiJson('/v1/tx/build', {
    method: 'POST',
    headers: { 'X-API-Key': API_KEY },
    body: JSON.stringify({ ...intent, selected_option: selected }),
  });

  if (buildRes.status === 409) {
    console.error('Price moved below quoted floor (HTTP 409 price_moved). Fetch a fresh quote.');
    process.exit(1);
  }
  if (!buildRes.ok) {
    throw new Error(`POST /v1/tx/build failed: HTTP ${buildRes.status} ${JSON.stringify(buildRes.body)}`);
  }

  // 4. Verify returned EVM target contract against /v1/allowlist before signing.
  const evmTx = buildRes.body.execute_evm;
  if (evmTx?.to) {
    const allowed = allowedByProvider.get(buildRes.body.provider);
    if (allowed && !allowed.has(evmTx.to.toLowerCase())) {
      throw new Error(`Refusing unsigned tx: target ${evmTx.to} is not in allowlist for ${buildRes.body.provider}`);
    }
    console.log('Unsigned EVM transaction verified against contract allowlist:', {
      chain_id: evmTx.chain_id,
      to: evmTx.to,
      value: evmTx.value,
      has_approve_step: Boolean(buildRes.body.approve_tx),
    });
  }

  // 5. Verify the attached Ed25519 screening receipt locally against published keys.
  const keys = await fetchReceiptKeys();
  const receiptCheck = verifyReceiptSignature(buildRes.body, keys);
  console.log('Screening receipt verification:', receiptCheck);
  if (!receiptCheck.valid) {
    throw new Error(`Screening receipt verification failed: ${receiptCheck.reason}`);
  }

  console.log('\nReady for your own signing infrastructure to inspect, sign, and broadcast.');
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
