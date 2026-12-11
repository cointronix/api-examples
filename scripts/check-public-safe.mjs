#!/usr/bin/env node
/**
 * Public-repository safety guard for github.com/cointronix/api-examples.
 *
 * Ensures this public repo NEVER contains:
 *   - Proprietary Cointronix source files (.go, .svelte, wrangler.toml, coins.json, *.sql, .env*)
 *   - Any reference to the private eaglevirtual/cointronix repository
 *   - Pasted secrets or API tokens
 *   - Prohibited marketing/compliance phrasing or common-ownership text
 *   - Wrong git remote or non-Cointronix commit identity
 */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FORBIDDEN_FILE_RE = /\.(go|svelte|sql|pem|key|p12|pfx)$|^(wrangler\.toml|coins\.json|\.env(\..+)?|\.dev\.vars(\..+)?)$/i;
const FORBIDDEN_CONTENT = [
  { name: 'private repo reference', re: /eaglevirtual\/cointronix/i },
  { name: 'GitHub token', re: /gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}/ },
  { name: 'common ownership outside /terms', re: /under common ownership/i },
  { name: 'prohibited compliance claim', re: /\b(sanctions compliance|OFAC compliant|audit-ready|guaranteed safe|risk-free|stores nothing|zero hidden markups|free for life)\b/i },
  { name: 'private stats metric', re: /\b(coins_checked|contracts_checked|token_deployments)\b/i },
  { name: 'prohibited category term', re: /\b(crypto exchange|stablecoin exchange|custodian)\b/i },
];

const errors = [];

function walk(dir) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === '.git' || ent.name === 'node_modules' || ent.name === '__pycache__') continue;
    const full = path.join(dir, ent.name);
    const rel = path.relative(ROOT, full).replace(/\\/g, '/');
    if (ent.isDirectory()) {
      if (['cmd', 'internal', 'workers', 'web', 'schema'].includes(ent.name) && path.dirname(rel) === '.') {
        errors.push(`Forbidden proprietary directory detected: ${rel}`);
      }
      walk(full);
    } else if (ent.isFile()) {
      if (FORBIDDEN_FILE_RE.test(ent.name)) {
        errors.push(`Forbidden proprietary or secret file detected: ${rel}`);
        continue;
      }
      if (rel === 'scripts/check-public-safe.mjs') continue;
      const text = fs.readFileSync(full, 'utf8');
      for (const rule of FORBIDDEN_CONTENT) {
        if (rule.re.test(text)) {
          errors.push(`Forbidden content (${rule.name}) in ${rel}`);
        }
      }
    }
  }
}

walk(ROOT);

const remoteRes = spawnSync('git', ['remote', '-v'], { cwd: ROOT, encoding: 'utf8' });
if (remoteRes.status === 0 && remoteRes.stdout.trim()) {
  for (const line of remoteRes.stdout.trim().split('\n')) {
    const [, url] = line.trim().split(/\s+/);
    if (url && !/^(https:\/\/github\.com\/|git@github\.com:)cointronix\/api-examples(\.git)?$/i.test(url)) {
      errors.push(`Disallowed git remote for public examples repo: ${url}`);
    }
  }
}

const emailRes = spawnSync('git', ['config', '--local', '--get', 'user.email'], { cwd: ROOT, encoding: 'utf8' });
if (emailRes.status === 0 && emailRes.stdout.trim() && emailRes.stdout.trim() !== 'hello@cointronix.com') {
  errors.push(`Repo-local git user.email must be hello@cointronix.com (got: ${emailRes.stdout.trim()})`);
}

if (errors.length > 0) {
  for (const e of errors) console.error(`FAIL [public-safe]: ${e}`);
  process.exit(1);
}
console.log('OK: cointronix-api-examples passed all public-safety, wording, secret, and isolation checks.');
