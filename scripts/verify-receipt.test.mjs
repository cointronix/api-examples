#!/usr/bin/env node
/**
 * Unit tests for examples/node/verify-receipt.mjs.
 * Generates an ephemeral Ed25519 keypair in memory to verify canonicalization,
 * valid signatures, tamper rejection, and key validity date bounds.
 */
import crypto from 'node:crypto';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalize, verifyReceiptSignature } from '../examples/node/verify-receipt.mjs';

function makeSignedFixture(overrides = {}) {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const rawPub = publicKey.export({ format: 'der', type: 'spki' }).subarray(-32);
  const doc = {
    schema: 'cointronix.screening-receipt/2',
    receipt_id: 'rcpt_example_01',
    issued_at: '2026-12-10T12:00:00Z',
    issuer: 'Cointronix LLC',
    key_id: 'ctx-test-key',
    outcome: 'allowed',
    route: { provider: 'circle_cctp_v2', src_chain: '1', dst_chain: '8453' },
    ...overrides,
  };
  const receipt = canonicalize(doc);
  const receipt_sig = crypto.sign(null, Buffer.from(receipt, 'utf8'), privateKey).toString('base64');
  const keys = [
    {
      key_id: 'ctx-test-key',
      public_key: rawPub.toString('base64'),
      valid_from: '2026-11-24',
      valid_to: null,
    },
  ];
  return { payload: { receipt, receipt_sig }, keys };
}

test('verifies a valid canonical Ed25519 screening receipt', () => {
  const { payload, keys } = makeSignedFixture();
  const res = verifyReceiptSignature(payload, keys);
  assert.equal(res.valid, true);
  assert.equal(res.receipt_id, 'rcpt_example_01');
  assert.equal(res.key_id, 'ctx-test-key');
});

test('rejects tampered receipt content', () => {
  const { payload, keys } = makeSignedFixture();
  const tampered = { ...payload, receipt: payload.receipt.replace('rcpt_example_01', 'rcpt_example_02') };
  const res = verifyReceiptSignature(tampered, keys);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'signature_mismatch');
});

test('rejects receipt outside key validity window', () => {
  const { payload, keys } = makeSignedFixture({ issued_at: '2026-11-01T00:00:00Z' });
  const res = verifyReceiptSignature(payload, keys);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'key_not_valid_for_issued_at');
});

test('rejects non-canonical JSON formatting', () => {
  const { payload, keys } = makeSignedFixture();
  const pretty = JSON.stringify(JSON.parse(payload.receipt), null, 2);
  const res = verifyReceiptSignature({ receipt: pretty, receipt_sig: payload.receipt_sig }, keys);
  assert.equal(res.valid, false);
  assert.equal(res.reason, 'non_canonical_receipt');
});
