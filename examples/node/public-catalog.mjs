#!/usr/bin/env node
/**
 * Keyless discovery example for the Cointronix Screened Stablecoin Routing API.
 * Node.js 20+, zero external dependencies.
 *
 * Run:
 *   node examples/node/public-catalog.mjs
 */

const BASE_URL = process.env.COINTRONIX_API_BASE ?? 'https://api.cointronix.com';

async function getJson(path) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { Accept: 'application/json' },
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) {
    throw new Error(`GET ${path} failed with HTTP ${res.status}`);
  }
  return res.json();
}

async function main() {
  const [health, stats, baseTokens, allowlist] = await Promise.all([
    getJson('/v1/health'),
    getJson('/v1/stats'),
    getJson('/v1/tokens?chain_id=8453&popular=true'),
    getJson('/v1/allowlist'),
  ]);

  const ev = stats.eagle_virtual ?? {};
  const restrictedUsd = ev.restricted_usd_cents_total
    ? `$${(Number(ev.restricted_usd_cents_total) / 100).toLocaleString('en-US', { maximumFractionDigits: 0 })}`
    : 'n/a';

  console.log('Cointronix API Health:', {
    ok: health.ok,
    chains: health.chains,
    vetted_deployments: health.tokens,
  });

  console.log('\nEagle Virtual Crypto Sanctions & Blacklist Check (live):', {
    chains_checked: ev.chains_checked,
    unique_coins: ev.coins,
    events: ev.events,
    restricted_usd_total: restrictedUsd,
  });

  console.log('\nPopular Vetted Stablecoins on Base (chain_id=8453):');
  for (const t of baseTokens.tokens ?? []) {
    console.log(
      `  - ${t.symbol} (${t.issuer}) | ${t.address} | CCTP V2: ${Boolean(t.is_cctp_v2)} | providers: ${(t.providers ?? []).join(', ')}`
    );
  }

  console.log('\nAudited Settlement Contract Allowlist (providers):');
  for (const [provider, addrs] of Object.entries(allowlist.contracts ?? {})) {
    console.log(`  - ${provider}: ${Array.isArray(addrs) ? addrs.length : 0} contract(s)`);
  }
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
