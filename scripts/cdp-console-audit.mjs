/**
 * cdp-console-audit.mjs — walk the live site in msedge CDP (:9222) and capture
 * console errors, page exceptions, and failed/4xx/5xx network requests per page.
 *
 * Why: the demo kit demands the demo run on a clean console. This is the tool
 * that proves it (and re-proves it before every demo). Route list is derived
 * from the app directory so pages can't drift from the audit.
 *
 * Usage:
 *   node scripts/cdp-console-audit.mjs                # public + authed sweep
 *   node scripts/cdp-console-audit.mjs --public       # public pages only
 *   node scripts/cdp-console-audit.mjs --auth         # dashboard sweep only
 *   node scripts/cdp-console-audit.mjs --base https://excellegacyrealtygroup.site
 *
 * Auth uses the break-glass files (%TEMP%/prod-admin-email.txt + prod-admin-pw.txt):
 * it signs in via the API, then injects the session cookie into the browser
 * context — no password typing into pages, values never printed.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const BASE =
  (process.argv.find((a) => a.startsWith('--base=')) || '').split('=')[1] ||
  process.env.PROD_BASE_URL ||
  'https://excellegacyrealtygroup.site';
const DO_PUBLIC = !process.argv.includes('--auth');
const DO_AUTH = !process.argv.includes('--public');
const SETTLE_MS = 2500;

// ---- route discovery (drift-proof: derive from the app itself) -------------
const repoRoot = fileURLToPath(new URL('..', import.meta.url));

function routesUnder(dir, prefix) {
  const out = [];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (e.name.startsWith('[') || e.name.startsWith('@')) continue; // dynamic / parallel
      // Route groups (parenthesized) contribute NO URL segment — recurse transparently.
      const seg = e.name.startsWith('(') ? '' : `/${e.name}`;
      out.push(...routesUnder(path.join(dir, e.name), `${prefix}${seg}`));
    } else if (e.name === 'page.tsx') {
      out.push(prefix || '/');
    }
  }
  return out;
}

// DYNAMIC-ROUTE INSTANCE REGISTRY (v0.67.73)
// Static routes are derived from the filesystem, but dynamic segments ([id], [slug],
// [domain]...) are an unbounded instance surface the static sweep never exercises —
// detail views are exactly where rendering bugs hide. Strategy: during every sweep,
// collect anchor hrefs; match them against patterns DERIVED FROM src/app (no hardcoded
// route lists — the catalog cannot drift); then run a bounded follow-up sweep on real
// instances (<= 3 per pattern). Patterns with zero discovered instances are reported
// as coverage gaps rather than silently skipped. Root-level wildcards (e.g.
// (websites)/[domain] -> /*) are reported as unenumerable: they need DNS/DB-level
// discovery, not link scraping. SECRET_MANAGED families (/site/* LandingPage slugs,
// /sign/* e-sign tokens) likewise cannot be link-scraped BY DESIGN — their instances
// live in the DB or travel in email links — so zero public discovery is expected, not
// a gap (label refinement v0.67.91: 'GAP' now means exactly 'link-discoverable but
// not found').
function discoverDynamicRoutePatterns() {
  const src = path.join(repoRoot, 'src', 'app');
  const patterns = [];
  (function walk(dir, urlParts) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory()) {
        if (/^\(.+\)$/.test(e.name)) {
          walk(path.join(dir, e.name), urlParts); // route group — no URL segment
        } else if (/^\[.+\]$/.test(e.name)) {
          patterns.push({
            pattern: '/' + [...urlParts, '*'].join('/'),
            enumerable: urlParts.length > 0,
          });
        } else {
          walk(path.join(dir, e.name), [...urlParts, e.name]);
        }
      }
    }
  })(src, []);
  return patterns;
}

const allRoutes = [
  ...routesUnder(path.join(repoRoot, 'src/app'), ''),
  // Dynamic-route concrete instances: the walker skips [param] dirs by design
  // (can't self-instantiate). Instances now come from THREE layers — live
  // anchors, production sitemap.xml, and the curated manifest
  // scripts/cdp-dynamic-instances.json (the old hardcoded seat list lived
  // here; it is now manifest-driven and drift-pinned by
  // tests/cdp-dynamic-instances.test.mts against src/lib/agent-seats.ts).
];
// AUDIT_FILTER: substring filter over the derived routes (fast iteration on
// one surface without hand-editing the manifest).
const FILTER = process.env.AUDIT_FILTER || '';
const filteredRoutes = FILTER ? allRoutes.filter((r) => r.includes(FILTER)) : allRoutes;
const publicRoutes = filteredRoutes;
const dashboardRoutes = filteredRoutes.filter((r) => r.startsWith('/dashboard'));
const authPages = ['/auth/signin'].filter((r) => !FILTER || r.includes(FILTER));
const portalPages = filteredRoutes.filter((r) => r.startsWith('/portal'));

// ---- CDP plumbing ----------------------------------------------------------
async function json(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
}

async function newTab(url = 'about:blank') {
  const tab = await json('PUT', `${CDP}/json/new?${encodeURIComponent(url)}`);
  return tab;
}

function connect(tab) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(tab.webSocketDebuggerUrl);
    let id = 0;
    const pending = new Map();
    const listeners = [];
    ws.onopen = () =>
      resolve({
        send(method, params = {}) {
          return new Promise((res) => {
            const msgId = ++id;
            pending.set(msgId, res);
            ws.send(JSON.stringify({ id: msgId, method, params }));
          });
        },
        on(fn) {
          listeners.push(fn);
        },
        // Detach support — without it handlers accumulate across the whole
        // run and every event gets painted onto every already-audited page
        // (the bug that turned 3 real errors into "64 pages dirty").
        off(fn) {
          const i = listeners.indexOf(fn);
          if (i >= 0) listeners.splice(i, 1);
        },
        close() {
          ws.close();
        },
      });
    ws.onerror = () => reject(new Error('CDP ws error'));
    ws.onmessage = (ev) => {
      // Corrupt-frame guard (v0.67.92 precision pass): an unparseable CDP frame used to
      // THROW here, dropping the response — the pending call then hung FOREVER (the audit
      // stall that once ate a 420s tool timeout). Now it logs loudly and flushes pending
      // callers with a __corrupt marker so evaluators can report 'UNVERIFIED' instead of
      // silently reporting clean (the manifest-corruption lesson: silent empty payloads
      // hide whole failure classes).
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (e) {
        console.error(
          `[audit] corrupt CDP frame dropped (${String(e).slice(0, 80)}); flushing ${pending.size} pending call(s) as UNVERIFIED`,
        );
        for (const [, resolve] of pending) resolve({ __corrupt: true });
        pending.clear();
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg.result || msg.error);
        pending.delete(msg.id);
      } else {
        for (const fn of listeners) fn(msg);
      }
    };
  });
}

async function auditPage(cdp, url) {
  const issues = { console: [], exceptions: [], network: [] };
  let title = '';

  const handler = (msg) => {
    if (
      msg.method === 'Runtime.consoleAPICalled' &&
      (msg.params.type === 'error' || msg.params.type === 'warning')
    ) {
      // Errors get a deeper slice: React dev appends "The above error occurred
      // in the <X> component" AFTER the message args, and the 300-char cut was
      // eating the component name we need to attribute hook-count races.
      const slice = msg.params.type === 'error' ? 1400 : 300;
      const text = (msg.params.args || [])
        .map((a) => a.value ?? a.description ?? '')
        .join(' ')
        .slice(0, slice);
      issues.console.push(`[${msg.params.type}] ${text}`);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {};
      // Capture the call-frame chain (chunk:line) — the only way to attribute
      // minified React errors to a component in production builds.
      const frames = ((d.stackTrace && d.stackTrace.callFrames) || [])
        .slice(0, 16)
        .map((f) => `${(f.url || '').split('/').pop()}:${f.lineNumber}:${f.columnNumber}`)
        .join(' <- ');
      // The thrown Error's `description` is multi-line in dev: line 1 is the
      // message, the following `at X (...tsx:...)` lines carry REAL component
      // names (React dev). The old split('\n')[0] kept only the message, which
      // is why hook-count races couldn't be attributed. Keep the head of the stack.
      const desc = ((d.exception && d.exception.description) || '')
        .split('\n')
        .slice(0, 10)
        .join(' ⏎ ');
      // React 19 attaches an owner/component stack to the error object itself
      // (`error.componentStack`) instead of logging "The above error occurred
      // in <X>" to console. It surfaces in CDP's exception preview properties;
      // extract it so a hook-count race names its component without a dev build.
      const ownerStack = (
        ((d.exception && d.exception.preview && d.exception.preview.properties) || []).find(
          (p) => p.name === 'componentStack' || p.name === 'ownerStack',
        ) || {}
      ).value;
      issues.exceptions.push(
        `${d.text || 'exception'} ${desc}${ownerStack ? ` ⟶ OWNER:${String(ownerStack).slice(0, 400)}` : ''}`.slice(
          0,
          1400,
        ) + (frames ? ` [${frames}]` : ''),
      );
    } else if (
      msg.method === 'Log.entryAdded' &&
      msg.params.entry &&
      msg.params.entry.level === 'error'
    ) {
      const e = msg.params.entry;
      issues.network.push(`[log:${e.source}] ${e.text}`.slice(0, 300));
    } else if (
      msg.method === 'Network.responseReceived' &&
      msg.params.response &&
      msg.params.response.status >= 400
    ) {
      const r = msg.params.response;
      issues.network.push(`HTTP ${r.status} ${r.url}`.slice(0, 300));
    } else if (
      msg.method === 'Network.loadingFailed' &&
      !/ERR_ABORTED/i.test(msg.params.errorText || '')
    ) {
      issues.network.push(
        `LOAD FAIL ${msg.params.errorText} ${msg.params.blockedReason || ''}`.slice(0, 200),
      );
    }
  };
  cdp.on(handler);

  const t0 = Date.now();
  await cdp.send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, SETTLE_MS));
  // Lazy-load trigger (E2E directive Phase 2): many sections hydrate only
  // when scrolled into view — without this pass the audit misses console
  // errors and failed fetches from below-the-fold content. Scroll to bottom
  // in steps (IntersectionObserver needs intermediate positions), then back.
  // Also capture React's error.componentStack — minified JS stacks only show
  // React internals for hook errors (the check throws post-unwind), so the
  // component stack is the ONLY way to name the offending component in prod.
  await cdp.send('Runtime.evaluate', {
    expression:
      'window.__auditErrs = []; window.addEventListener("error", (e) => { if (e.error) window.__auditErrs.push({ m: String(e.error.message || "").slice(0, 80), c: e.error.componentStack || null }); }, true);',
  });
  try {
    await cdp.send('Runtime.evaluate', {
      expression:
        '(async () => { const h = document.body.scrollHeight; for (let y = 0; y < h; y += 600) { window.scrollTo(0, y); await new Promise(r => setTimeout(r, 60)); } window.scrollTo(0, 0); })()',
      awaitPromise: true,
    });
    await new Promise((r) => setTimeout(r, 600));
  } catch {
    /* non-fatal: page may reject programmatic scroll */
  }
  try {
    const doc = await cdp.send('Runtime.evaluate', {
      expression: 'document.title',
      returnByValue: true,
    });
    title = (doc && doc.result && doc.result.value) || '';
  } catch {
    /* page may not expose title */
  }

  cdp.off(handler); // stop attributing later pages' events to this page
  // Harvest the injected component-stack capture (if the page produced any).
  try {
    const r = await cdp.send('Runtime.evaluate', {
      expression: 'JSON.stringify(window.__auditErrs || [])',
      returnByValue: true,
    });
    const errs = JSON.parse((r && r.result && r.result.value) || '[]');
    if (r && r.__corrupt) throw new Error('CDP frame corrupt'); // surfaces via the marker below
    for (const e of errs) {
      if (e.c)
        issues.exceptions.push(
          `componentStack: ${e.c.split('\n').slice(0, 6).join(' | ').slice(0, 400)}`,
        );
    }
  } catch {
    // NOT non-fatal: this is the page's ERROR COLLECTION. Silently ignoring a failure
    // here let a page whose evaluator died report CLEAN (false-green) — the exact class
    // this campaign exists to kill. Mark the page so it can never look verified.
    issues.exceptions.push(
      'audit tooling: error collector UNVERIFIED (evaluator failed — page errors were NOT read)',
    );
  }
  // Collect page links for the dynamic-route instance registry (bounded — the
  // promotion pass only needs same-page hrefs to find detail-view instances).
  let links = [];
  try {
    const lr = await cdp.send('Runtime.evaluate', {
      expression:
        "Array.from(document.querySelectorAll('a[href]')).slice(0,300).map(a=>a.getAttribute('href'))",
      returnByValue: true,
    });
    if (lr && lr.__corrupt) throw new Error('CDP frame corrupt'); // -> loud note below
    links = (lr && lr.result && lr.result.value) || [];
  } catch {
    // Link collection failure silently undercounts dynamic-route instance coverage
    // (feeds the GAP family). Loud note so the coverage numbers are never trusted blind.
    console.error(
      `[audit] link collector failed for ${url} — instance coverage for this page is UNVERIFIED`,
    );
  }
  return { url, title, ms: Date.now() - t0, ...issues, links };
}

async function loginAndExtractCookie() {
  const email = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-email.txt'), 'utf8').trim();
  const pw = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-pw.txt'), 'utf8').trim();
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
  return cookies.join('; ');
}

// ---- main ------------------------------------------------------------------
// SITEMAP-DERIVED INSTANCE DISCOVERY (v0.67.94): production serves
// /sitemap.xml from src/app/sitemap.ts (built by src/lib/public-site-index.ts),
// which enumerates the DB/code-managed dynamic families — /site/<slug> seats
// and LandingPage rows, /<tenant> roots and their blogs. Scraped links alone
// can never see those (nothing on swept pages links to them), which is why the
// registry previously had to hardcode the three seats and still couldn't cover
// LandingPages or the (websites)/[domain] family. The audit now consumes the
// SAME index crawlers get — coverage and SEO can no longer drift apart.
async function fetchSitemapPaths() {
  try {
    const res = await fetch(`${BASE}/sitemap.xml`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const xml = await res.text();
    const paths = [];
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      try {
        paths.push(new URL(m[1]).pathname);
      } catch {
        console.error(`[audit] sitemap <loc> not a URL — skipped: ${m[1].slice(0, 120)}`);
      }
    }
    return paths;
  } catch (e) {
    // NOT silent: without the sitemap the DB-managed families are undiscoverable
    // again and the run would quietly shrink back to hardcoded-seat coverage.
    console.error(
      `[audit] sitemap.xml unreachable (${e.message}) — dynamic-route instance coverage is UNVERIFIED this run`,
    );
    return null;
  }
}

const tab = await newTab();
const cdp = await connect(tab);
await cdp.send('Runtime.enable');
await cdp.send('Log.enable');
await cdp.send('Network.enable');
await cdp.send('Page.enable');

const results = [];
const dynamicPatterns = discoverDynamicRoutePatterns();
// Manifest layer (v0.67.110): curated instances for [param] families — the
// coverage matrix's third discovery source, so a down sitemap or JS-less
// crawl can never zero out /site/* coverage silently.
let manifestInstances = {};
try {
  manifestInstances = JSON.parse(
    fs.readFileSync(path.join(repoRoot, 'scripts', 'cdp-dynamic-instances.json'), 'utf8'),
  ).instances || {};
} catch (e) {
  console.log(`[audit] dynamic-instance manifest unreadable (${e.message}) — coverage falls back to live discovery only`);
}
const MAX_INSTANCES_PER_PATTERN = 3; // bounded: detail pages are expensive to audit
const MAX_SITEMAP_EXTRAS = 8; // bounded: blog/tenant URLs matching no [param] pattern
const discoveredLinks = new Set(); // every href seen during any sweep
const sitemapPaths = await fetchSitemapPaths(); // null = unreachable (loud note above)

if (DO_PUBLIC) {
  const pages = [
    ...new Set([
      ...publicRoutes.filter((r) => !r.startsWith('/dashboard')),
      ...authPages,
      ...portalPages,
    ]),
  ];
  for (const p of pages) {
    results.push(await auditPage(cdp, BASE + p));
    process.stdout.write('.');
  }
}

if (DO_AUTH) {
  // Degrade gracefully: %TEMP% break-glass creds get wiped by temp cleaners
  // (lost twice this way). Audit the public surface anyway and report the
  // auth-gated pages as skipped instead of aborting the whole sweep.
  const emailPath = path.join(os.tmpdir(), 'prod-admin-email.txt');
  const pwPath = path.join(os.tmpdir(), 'prod-admin-pw.txt');
  if (!fs.existsSync(emailPath) || !fs.existsSync(pwPath)) {
    console.log(
      '\nAUTH SKIPPED: break-glass creds missing from %TEMP% ' +
        '(prod-admin-email.txt / prod-admin-pw.txt). ' +
        'Public surface audited; restore creds and re-run for dashboard coverage.',
    );
  } else {
    const cookieStr = await loginAndExtractCookie();
    for (const pair of cookieStr.split('; ')) {
      const eq = pair.indexOf('=');
      if (eq > 0) {
        await cdp.send('Network.setCookie', {
          name: pair.slice(0, eq),
          value: pair.slice(eq + 1),
          domain: new URL(BASE).hostname,
          path: '/',
        });
      }
    }
    const pages = [...new Set(['/dashboard', ...dashboardRoutes])];
    for (const p of pages) {
      results.push(await auditPage(cdp, BASE + p));
      process.stdout.write('.');
    }
  }
}

// ---- dynamic-route instance promotion --------------------------------------
for (const r of results)
  for (const l of r.links || []) if (typeof l === 'string') discoveredLinks.add(l);
// Sitemap paths join the discovery pool alongside scraped links.
const discoveryPool = [...discoveredLinks];
if (sitemapPaths) for (const p of sitemapPaths) discoveryPool.push(p);
// Manifest instances join too (as path strings), so they flow through the
// SAME bounded promotion and get instanceOf-tagged in the coverage matrix.
for (const [pattern, list] of Object.entries(manifestInstances)) {
  if (pattern === '/*') continue; // hostname-scoped — cannot be path-swept
  const base = pattern.replace(/\/\*$/, '');
  for (const inst of list) discoveryPool.push(`${base}/${inst}`);
}
// Never re-audit a URL the static sweep already covered (e.g. the hardcoded
// agent seats listed in the sitemap too, or /portal matching the root wildcard).
const sweptPaths = new Set(results.map((r) => new URL(r.url).pathname));
const instanceCoverage = [];
for (const { pattern, enumerable } of dynamicPatterns) {
  const re = new RegExp('^' + pattern.replace(/\*/g, '[^/]+') + '$');
  const matches = [...new Set(discoveryPool)].filter(
    (l) => l && re.test(l.split('?')[0]) && l.startsWith('/') && !l.startsWith('//'),
  );
  instanceCoverage.push({ pattern, enumerable, discovered: matches.length });
  if (pattern.startsWith('/api/')) continue; // API surface — link-unreachable by design (cloud-fn smoke covers it)
  if (!enumerable && matches.length === 0) continue; // root wildcard with nothing found — reported below
  for (const inst of matches
    .filter((m) => !sweptPaths.has(m))
    .slice(0, MAX_INSTANCES_PER_PATTERN)) {
    sweptPaths.add(inst);
    const rec = await auditPage(cdp, BASE + inst);
    rec.instanceOf = pattern;
    results.push(rec);
    process.stdout.write('.');
  }
}
// Sitemap extras: concrete public URLs (tenant blogs and any future family) that
// match NO dynamic pattern yet are exactly where rendering bugs hide — the
// tenant-blog 404 class lived here. Sweep a bounded slice instead of ignoring
// everything the pattern table doesn't model.
if (sitemapPaths) {
  let extras = 0;
  for (const p of [...new Set(sitemapPaths)]) {
    if (extras >= MAX_SITEMAP_EXTRAS) break;
    if (sweptPaths.has(p) || !p.startsWith('/') || p === '/') continue;
    sweptPaths.add(p);
    const rec = await auditPage(cdp, BASE + p);
    rec.instanceOf = '(sitemap extra)';
    results.push(rec);
    extras++;
    process.stdout.write('.');
  }
  console.log(`\n[audit] sitemap extras swept: ${extras}`);
}

cdp.close();
// Tab close returns plain text ("Target is closing"), not JSON.
try {
  await fetch(`${CDP}/json/close/${tab.id}`, { method: 'DELETE' });
} catch {
  /* tab may already be gone */
}

// ---- report ----------------------------------------------------------------
console.log('\n\nCDP CONSOLE AUDIT —', BASE, '\n');
let dirty = 0;
for (const r of results) {
  const n = r.console.length + r.exceptions.length + r.network.length;
  if (n === 0) {
    console.log(`✓ ${r.url}  ${r.ms}ms  ${r.title ? `(${r.title.slice(0, 40)})` : ''}`);
  } else {
    dirty++;
    console.log(`✗ ${r.url}  ${r.title ? `(${r.title.slice(0, 40)})` : ''}`);
    for (const c of r.console) console.log(`    console  ${c}`);
    for (const e of r.exceptions) console.log(`    except   ${e}`);
    for (const x of r.network) console.log(`    network  ${x}`);
  }
}
const times = results.map((r) => r.ms).filter(Boolean);
const slowest = results.reduce((a, b) => ((b.ms || 0) > (a.ms || 0) ? b : a), results[0]);
if (times.length) {
  const avg = Math.round(times.reduce((s, n) => s + n, 0) / times.length);
  console.log(`TIMING: avg ${avg}ms, slowest ${slowest.ms}ms (${slowest.url})`);
}
console.log('\nDYNAMIC-ROUTE INSTANCE COVERAGE:');
for (const c of instanceCoverage) {
  const swept = results.filter((r) => r.instanceOf === c.pattern).length;
  const manifestCount = (manifestInstances[c.pattern] || []).length;
  const tag = c.pattern.startsWith('/api/')
    ? 'API surface — not link-discoverable (cloud-fn smoke covers this)'
    : c.discovered > 0
      ? `${swept}/${c.discovered} instances swept` +
        (sitemapPaths === null && manifestCount > 0
          ? ` (manifest-supplied — sitemap was unreachable this run)`
          : '')
      : // v0.67.91+ label honesty: 'GAP' only when discovery actually had a chance.
        // With the sitemap registry (v0.67.94) /site/* IS enumerable — zero there is
        // a real gap again; a down sitemap or the /sign/* email-token family is not.
        c.pattern.startsWith('/sign/')
        ? 'UNENUMERABLE (by design: instances are secret-managed — not link-scrapeable)'
        : sitemapPaths === null
          ? 'UNVERIFIED (sitemap unreachable — DB-managed instances undiscoverable this run)'
          : !c.enumerable
            ? 'UNENUMERABLE (root wildcard — sitemap listed no instances either)'
            : 'GAP: sitemap and links both discover zero instances';
  console.log(`  ${c.pattern.padEnd(28)} ${tag}`);
}
// Persist the full results (parity with cdp-interact-audit's log.json) so dirty
// pages can be analyzed after the run instead of scrolling past truncated tails —
// the Edge-vs-headless delta (70/72 vs 72/72 on 2026-12-02) was un-analyzable
// without it. Machine-readable artifact, human summary stays on stdout.
const resultsPath = path.join(repoRoot, 'scripts', 'cdp-console-audit.results.json');
fs.writeFileSync(
  resultsPath,
  JSON.stringify({ base: BASE, at: new Date().toISOString(), instanceCoverage, results }, null, 2),
);
console.log(`\nresults written: ${path.relative(repoRoot, resultsPath)}`);

console.log(`\nAUDIT: ${results.length - dirty}/${results.length} pages clean`);
if (dirty > 0) process.exit(1);
