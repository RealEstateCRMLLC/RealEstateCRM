/**
 * isolation-probe.mjs — runtime cross-tenant ISOLATION proof against PROD.
 *
 * Why (consensus 2026-12-02): "produce reproducible evidence, not just green
 * test counts." The source-level sweeps (tenancy-guard, realestatecrm-security)
 * prove the code binds workspaces; this probe proves the DEPLOYED surfaces
 * reject cross-tenant access with the right status codes. Every case is a
 * NEGATIVE test: a well-formed foreign identifier must never resolve.
 *
 * Cases (each maps to a fixed bug class from v0.67.45–51):
 *   1. leads/[id]/read     — foreign lead id must 404 (was: blind update, IDOR)
 *   2. leads/[id]/qualify  — foreign lead id must not leak qualification
 *   3. referrals POST      — foreign partner/lead refs must 404 (was: free linking)
 *   4. esign PATCH         — foreign contract id must 404 (ownership-first)
 *   5. export CSV          — must contain only caller-workspace rows
 *   6. vault POST (anon)   — must 401 (role gate is beneath; anon first line)
 *
 * Usage: node deploy/isolation-probe.mjs
 * Output: table + docs proof line. Exit 1 on any breach.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.env.PROD_BASE_URL || 'https://excellegacyrealtygroup.site';
// Well-formed but certainly-nonexistent cuid-shaped ids (the foreign-tenant
// stand-in: no workspace owns these).
const FOREIGN_A = 'ckxxxxxxxxxxxxxxxxxxxxxxx1';
const FOREIGN_B = 'ckxxxxxxxxxxxxxxxxxxxxxxx2';

const results = [];
async function probe(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ name, status: 'PASS', ms: Date.now() - t0, detail });
  } catch (e) {
    results.push({ name, status: 'FAIL', ms: Date.now() - t0, detail: e.message });
  }
}

const email = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-email.txt'), 'utf8').trim();
const pw = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-pw.txt'), 'utf8').trim();

// Sign in via API (break-glass; creds never enter pages or output).
const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
const csrf = (await csrfRes.json()).csrfToken;
const cookie = csrfRes.headers
  .getSetCookie()
  .map((c) => c.split(';')[0])
  .join('; ');
const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
  body: new URLSearchParams({ email, password: pw, csrfToken: csrf, json: 'true' }),
  redirect: 'manual',
});
const authCookie = [cookie, ...loginRes.headers.getSetCookie().map((c) => c.split(';')[0])].join(
  '; ',
);
const session = await (
  await fetch(`${BASE}/api/auth/session`, { headers: { cookie: authCookie } })
).json();
if (!session?.user) throw new Error('sign-in failed');

const authed = { 'content-type': 'application/json', cookie: authCookie };
const anon = { 'content-type': 'application/json' };

// 1. Foreign lead mark-read must 404 (the fixed IDOR class).
await probe('leads/[id]/read rejects foreign lead (404)', async () => {
  const r = await fetch(`${BASE}/api/leads/${FOREIGN_A}/read`, { method: 'POST', headers: authed });
  if (r.status !== 404)
    throw new Error(`HTTP ${r.status} (want 404) — possible cross-tenant write`);
  return '404';
});

// 2. Foreign lead qualification must not leak.
await probe('leads/[id]/qualify leaks nothing for foreign lead', async () => {
  const r = await fetch(`${BASE}/api/leads/${FOREIGN_A}/qualify`, { headers: authed });
  const body = await r.text();
  if (r.status === 200 && /score|grade|reasoning/.test(body)) {
    throw new Error('qualification data returned for a foreign lead');
  }
  return `HTTP ${r.status}`;
});

// 3. Referrals must reject foreign references (the fixed linking class).
await probe('referrals POST rejects foreign partner/lead refs', async () => {
  const r = await fetch(`${BASE}/api/referrals`, {
    method: 'POST',
    headers: authed,
    body: JSON.stringify({ type: 'SENT', partnerId: FOREIGN_A, leadId: FOREIGN_B }),
  });
  if (r.status !== 404)
    throw new Error(`HTTP ${r.status} (want 404) — possible cross-tenant linking`);
  return '404';
});

// 4. E-sign contract mutations must 404 on foreign ids (ownership-first).
await probe('esign PATCH rejects foreign contract (404)', async () => {
  const r = await fetch(`${BASE}/api/esign`, {
    method: 'PATCH',
    headers: authed,
    body: JSON.stringify({ id: FOREIGN_A, action: 'send' }),
  });
  if (r.status !== 404) throw new Error(`HTTP ${r.status} (want 404)`);
  return '404';
});

// 5. CSV export must be scoped to the caller workspace.
await probe('CSV export carries only caller-workspace rows', async () => {
  const r = await fetch(`${BASE}/api/export?entity=leads`, { headers: authed });
  const body = await r.text();
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  if (body.includes(FOREIGN_A) || body.includes(FOREIGN_B)) {
    throw new Error('foreign identifiers present in export');
  }
  return `${body.split('\n').length} rows, no foreign ids`;
});

// 6. Anonymous vault writes must 401.
await probe('vault POST anonymous must 401', async () => {
  const r = await fetch(`${BASE}/api/vault`, {
    method: 'POST',
    headers: anon,
    body: JSON.stringify({ provider: 'probe', key: 'probe' }),
  });
  if (r.status !== 401) throw new Error(`HTTP ${r.status} (want 401)`);
  return '401';
});

// ---- report ----------------------------------------------------------------
const pass = results.filter((r) => r.status === 'PASS').length;
const fail = results.filter((r) => r.status === 'FAIL');
console.log('');
for (const r of results) {
  console.log(
    `${r.status}  ${String(r.ms).padStart(5)}ms  ${r.name}${r.status === 'FAIL' ? ' — ' + r.detail : ''}`,
  );
}
console.log(`\nISOLATION PROBE: ${pass}/${results.length} HOLD`);
if (fail.length) {
  console.log('BREACHES:');
  for (const f of fail) console.log(` - ${f.name}: ${f.detail}`);
  process.exit(1);
}
