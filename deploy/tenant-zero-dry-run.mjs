/**
 * Tenant-zero dry run — pilot workflow acceptance probe against PRODUCTION.
 *
 * Why (2026-12-01 multi-model consensus): the highest-value dev work is
 * "making the first yes survivable" — walking every flow a pilot tenant
 * (Hank) would touch, timed, with a written breakage list, BEFORE the
 * signature lands. No synthetic passes: every check is a real HTTP request
 * against https://excellegacyrealtygroup.site.
 *
 * Usage:
 *   node deploy/tenant-zero-dry-run.mjs            # full run, table output
 *   node deploy/tenant-zero-dry-run.mjs --no-write  # skip the lead write probe
 *
 * Break-glass auth: reads %TEMP%/prod-admin-email.txt + prod-admin-pw.txt
 * (same as smoke-auth.mjs). NEVER print those values.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE = process.env.PROD_BASE_URL || 'https://excellegacyrealtygroup.site';
const NO_WRITE = process.argv.includes('--no-write');

const email = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-email.txt'), 'utf8').trim();
const pw = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-pw.txt'), 'utf8').trim();

const results = [];
async function check(name, fn) {
  const t0 = Date.now();
  try {
    const detail = await fn();
    results.push({ name, status: 'PASS', ms: Date.now() - t0, detail });
  } catch (e) {
    results.push({ name, status: 'FAIL', ms: Date.now() - t0, detail: e.message });
  }
}

// --- auth ------------------------------------------------------------------
let authCookie = '';
async function login() {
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
  const cookies = [cookie, ...loginRes.headers.getSetCookie().map((c) => c.split(';')[0])];
  authCookie = cookies.join('; ');
  const session = await (
    await fetch(`${BASE}/api/auth/session`, { headers: { cookie: authCookie } })
  ).json();
  if (!session?.user) throw new Error('sign-in produced no session');
  return `signed in as ${session.user.email}`;
}

async function page(name, url, marker) {
  await check(name, async () => {
    const r = await fetch(`${BASE}${url}`, { headers: { cookie: authCookie }, redirect: 'manual' });
    const body = await r.text();
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    if (marker && !body.includes(marker)) throw new Error(`marker missing: ${marker}`);
    return `200 (${body.length} bytes)`;
  });
}

async function api(name, url, expect, marker) {
  await check(name, async () => {
    const r = await fetch(`${BASE}${url}`, { headers: { cookie: authCookie } });
    const body = await r.text();
    if (r.status !== expect)
      throw new Error(`HTTP ${r.status} (want ${expect}): ${body.slice(0, 120)}`);
    if (marker && !body.includes(marker)) throw new Error(`marker missing: ${marker}`);
    return `HTTP ${r.status}`;
  });
}

// --- the walk --------------------------------------------------------------
await check('Sign-in (break-glass)', login);

// A. Public surfaces a prospect sees first
await check('Public /', async () => {
  const r = await fetch(`${BASE}/`);
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  return '200';
});
for (const p of ['/trust-services', '/trust-course', '/universal', '/auth/signin']) {
  await check(`Public ${p}`, async () => {
    const r = await fetch(`${BASE}${p}`);
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    return '200';
  });
}

// B. The daily-driver dashboard pages a pilot uses
for (const [p, marker] of [
  ['/dashboard', 'Version'],
  ['/dashboard/leads', null],
  ['/dashboard/deals', null],
  ['/dashboard/tasks', null],
  ['/dashboard/campaigns', null],
  ['/dashboard/contracts', null],
  ['/dashboard/marketing', null],
  ['/dashboard/workflows', 'Foreclosure Intake'],
  ['/dashboard/settings', null],
  ['/dashboard/reporting', null],
]) {
  await page(`Dashboard ${p}`, p, marker);
}

// C. Data surfaces a pilot's business runs on
await api('API /api/reporting', '/api/reporting', 200);
await api('API /api/listings', '/api/listings', 200);
await api('API /api/universal/tenant', '/api/universal/tenant', 200);
await api('API /api/system/health', '/api/system/health', 200);
await check('CSV export /api/export?entity=leads', async () => {
  const r = await fetch(`${BASE}/api/export?entity=leads`, { headers: { cookie: authCookie } });
  const body = await r.text();
  if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
  if (!/firstName|LastName|email/i.test(body)) throw new Error('CSV lacks expected headers');
  return `200 (${body.split('\n').length} lines)`;
});

// D. Write probe (the lead-create flow the external forms hit)
if (!NO_WRITE) {
  await check('WRITE probe: create lead', async () => {
    const r = await fetch(`${BASE}/api/leads`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', cookie: authCookie },
      body: JSON.stringify({
        firstName: 'DryRun',
        lastName: `Probe ${Date.now()}`,
        email: `dryrun-probe-${Date.now()}@test.local`,
        phone: '5555550100',
        source: 'TENANT_ZERO_DRY_RUN',
      }),
    });
    const body = await r.text();
    if (r.status !== 201 && r.status !== 200)
      throw new Error(`HTTP ${r.status}: ${body.slice(0, 140)}`);
    return `created (label source=TENANT_ZERO_DRY_RUN; test.local address)`;
  });
}

// E. MCP surface (BYOAI promise)
await check('MCP /api/mcp initialize + tools/list', async () => {
  const init = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: authCookie },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2024-11-05',
        capabilities: {},
        clientInfo: { name: 'tenant-zero-dry-run', version: '1' },
      },
    }),
  });
  const list = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: authCookie },
    body: JSON.stringify({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} }),
  });
  const listBody = await list.text();
  if (init.status >= 400) throw new Error(`initialize HTTP ${init.status}`);
  if (list.status >= 400) throw new Error(`tools/list HTTP ${list.status}`);
  if (!listBody.includes('tools')) throw new Error('tools/list missing tools');
  return `initialize ${init.status}, tools/list ${list.status}`;
});

// F. Sub-app mounts (the pilot will click into these)
for (const p of [
  '/leadg/login',
  '/foreclosure/login',
  '/leadcaller/login',
  '/aicrm/login',
  '/contentplanner/login',
  '/legacyleads',
]) {
  await check(`Sub-app ${p}`, async () => {
    const r = await fetch(`${BASE}${p}`, { redirect: 'manual' });
    if (r.status !== 200) throw new Error(`HTTP ${r.status}`);
    return '200';
  });
}

// F2. Mounted-asset integrity — the /legacyleads basePath bug (v0.67.95): the mount
// returned 200 for 34 days while every /_next asset 404'd to the MAIN app (unstyled,
// non-hydrated shell). A status-only mount check CANNOT see that class, so probe one
// real asset ref from each base-pathed mount's HTML. Applies wherever a sub-app emits
// /<mount>/_next refs (basePath'd apps); skipped silently for mounts that don't.
for (const mount of [
  '/legacyleads',
  '/contentplanner',
  '/leadg',
  '/foreclosure',
  '/leadcaller',
  '/aicrm',
]) {
  await check(`Mount assets ${mount}`, async () => {
    // Follow redirects: bare mount roots legitimately 301 (slash normalization) or
    // 307 (app login redirects) — the first hop's status is not the page's truth.
    // (Initial version demanded 200 at hop 1 and false-failed 4 healthy mounts.)
    const page = await fetch(`${BASE}${mount}`, { redirect: 'follow' });
    if (page.status !== 200) throw new Error(`mount HTTP ${page.status}`);
    const html = await page.text();
    const ref = html.match(/(?:src|href)="(\/[^"]*_next\/[^"]+)"/);
    if (!ref) return 'no _next refs (mount emits none — nothing to probe)';
    const asset = await fetch(`${BASE}${ref[1]}`);
    if (asset.status !== 200) {
      throw new Error(
        `asset ${ref[1].slice(0, 80)} -> HTTP ${asset.status} (basePath/nginx drift)`,
      );
    }
    return `asset 200 (${ref[1].slice(0, 60)}...)`;
  });
}

// F3. Trailing-slash transparency — the redirect-loop class (v0.67.101). Every Next
// mount canonicalises /mount/ -> /mount with a bare 308 carrying NO Cache-Control;
// browsers heuristically cache "permanent" redirects, so clients holding both
// directions cached looped bare<->slash to ERR_TOO_MANY_REDIRECTS (reproduced in
// Edge 2026-12-08 — it also masqueraded as "sections vanish on reload" flakiness).
// The nginx rewrite serves slashed forms transparently; this pin FAILS if any mount
// ever emits that cacheable 308 again (status 308 = the exact poison we removed).
for (const mount of [
  '/legacyleads',
  '/leadg',
  '/foreclosure',
  '/contentplanner',
  '/aicrm',
  '/leadcaller',
  '/prototype',
]) {
  await check(`Trailing-slash transparency ${mount}/`, async () => {
    const r = await fetch(`${BASE}${mount}/`, { redirect: 'manual' });
    if (r.status === 308) {
      throw new Error(
        `HTTP 308 on ${mount}/ — cacheable canonicalisation redirect is back (see v0.67.101 notes)`,
      );
    }
    // 200 (served) or 307 (the app's own session gate) are both correct; nothing
    // else should appear at this boundary.
    if (r.status !== 200 && r.status !== 307) throw new Error(`HTTP ${r.status}`);
    return `HTTP ${r.status} (no cacheable redirect)`;
  });
}

// G. Client-facing portal
await check('Portal /portal (public render)', async () => {
  const r = await fetch(`${BASE}/portal`, { redirect: 'manual' });
  if (r.status !== 200 && r.status !== 307) throw new Error(`HTTP ${r.status}`);
  return `HTTP ${r.status}`;
});

// --- report ----------------------------------------------------------------
const pass = results.filter((r) => r.status === 'PASS').length;
const fail = results.filter((r) => r.status === 'FAIL');
console.log('');
for (const r of results) {
  console.log(
    `${r.status}  ${String(r.ms).padStart(5)}ms  ${r.name}${r.status === 'FAIL' ? ' — ' + r.detail : ''}`,
  );
}
console.log(`\nTENANT-ZERO DRY RUN: ${pass}/${results.length} PASS`);
if (fail.length) {
  console.log('BREAKAGE LIST:');
  for (const f of fail) console.log(` - ${f.name}: ${f.detail}`);
  process.exit(1);
}
