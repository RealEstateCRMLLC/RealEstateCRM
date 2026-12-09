#!/usr/bin/env node
/**
 * cdp-interact-audit.mjs — Phase 3 interactive-tool exerciser (v0.67.59).
 *
 * Why: the console audit proves pages RENDER cleanly and cloud-fn smoke proves
 * the API layer — the gap between them is DOM-level interaction: modals that
 * fail to open, tabs that don't switch, buttons that do nothing. This drives
 * every audited page's interactive surface through Edge CDP and watches the
 * console for interaction-triggered errors (the class the React #310 race
 * belonged to — it only ever fired during scroll/interaction, never on load).
 *
 * NON-DESTRUCTIVE RULE (directive safety gate): this tool NEVER submits a form
 * that would write data. It only clicks submit buttons that are DISABLED (i.e.
 * verifies the validation gate holds) and treats enabled submits as boundaries.
 * Record creation/deletion belongs to scripts/cloud-fn-smoke.mjs, which owns
 * labeled payloads and the cleanup sweep.
 *
 * Interactions performed per page:
 *   1. Modal openers (aria-haspopup=dialog / [data-modal-open] / dialog triggers)
 *      -> click, assert [role=dialog] renders non-empty, close via Escape.
 *   2. Tab lists ([role=tablist] [role=tab]) -> click each tab, assert active
 *      state moves and no console error fires.
 *   3. Search/filter inputs (input[type=search] / [role=searchbox]) -> type a
 *      harmless probe string, assert no error, clear the field.
 *   4. Disabled submit buttons -> click (no-op) and assert they STAY disabled
 *      when their form is empty (validation gate intact).
 *
 * Env: AUDIT_FILTER (substring route filter), PROD_BASE_URL / --base= override,
 * %TEMP% prod-admin creds (skips gracefully without them, same policy as
 * scripts/cdp-console-audit.mjs and deploy/smoke-auth.mjs).
 *
 * Usage: node scripts/cdp-interact-audit.mjs [--base=https://host] [routes...]
 */
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath } from 'node:url';

// v0.67.135 parity: honor CDP_HTTP like cdp-console-audit.mjs so the isolated
// headless-Edge recipe works here too (user-Edge :9222 is owner-gated; sweeps run
// against a throwaway headless instance on a spare port and are torn down after).
const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const ORIGIN =
  (process.argv.find((a) => a.startsWith('--base=')) || '').split('=')[1] ||
  process.env.PROD_BASE_URL ||
  'https://excellegacyrealtygroup.site';

const readTemp = (name) => {
  try {
    return fs.readFileSync(path.join(os.tmpdir(), name), 'utf8').trim();
  } catch {
    return null;
  }
};
const adminEmail = readTemp('prod-admin-email.txt');
const adminPw = readTemp('prod-admin-pw.txt');
if (!adminEmail || !adminPw) {
  console.log('SKIP interact audit: %TEMP% prod-admin credentials missing');
  process.exit(0);
}

// ---- route manifest (same walker as cdp-console-audit: groups strip, [param]
// dirs skip, /site/* instances enumerated from the seat registry) ------------
function routesUnder(dir, prefix) {
  const out = [];
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    if (e.isDirectory()) {
      if (e.name.startsWith('[') || e.name.startsWith('@')) continue;
      const seg = e.name.startsWith('(') ? '' : `/${e.name}`;
      out.push(...routesUnder(path.join(dir, e.name), `${prefix}${seg}`));
    } else if (e.name === 'page.tsx') {
      out.push(prefix || '/');
    }
  }
  return out;
}
// Anchor to the script's own location, NOT process.cwd(): running this from a
// Git Bash prompt resolves cwd to the MSYS root, which produced routes like
// "C:/Program Files/Git/dashboard" and silently audited the wrong path.
// Matches cdp-console-audit.mjs.
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const FILTER = process.env.AUDIT_FILTER || '';
let allRoutes = [
  ...routesUnder(path.join(repoRoot, 'src/app'), ''),
  '/site/agent-hank-mendez',
  '/site/agent-don-sobieski',
  '/site/agent-harry-kourlos',
];
if (FILTER) allRoutes = allRoutes.filter((r) => r.includes(FILTER));
const cliRoutes = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (cliRoutes.length) allRoutes = cliRoutes;

// ---- CDP plumbing ----------------------------------------------------------
async function json(method, url, body) {
  const res = await fetch(url, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  });
  return res.json();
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
        off(fn) {
          const i = listeners.indexOf(fn);
          if (i >= 0) listeners.splice(i, 1);
        },
        close() {
          ws.close();
        },
      });
    ws.onerror = reject;
    ws.onmessage = (ev) => {
      // Corrupt-frame guard (v0.67.92, same as cdp-console-audit): an unparseable frame
      // used to throw here and the pending call hung forever. Flush as __corrupt so the
      // caller reports UNVERIFIED instead of stalling or silently returning clean.
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (e) {
        console.error(
          `[interact] corrupt CDP frame dropped (${String(e).slice(0, 80)}); flushing ${pending.size} pending call(s) as UNVERIFIED`,
        );
        for (const [, resolve] of pending) resolve({ __corrupt: true });
        pending.clear();
        return;
      }
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg.result);
        pending.delete(msg.id);
      } else if (msg.method) for (const fn of listeners) fn(msg);
    };
  });
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- in-page interaction routines (serialized as IIFEs) --------------------
const PROBE = '[QA-AUDIT-TEST]';
// 1. modal exerciser — the app's UI (Radix-style) exposes almost no
//    aria-haspopup/role=dialog triggers (probe: 91 buttons, 0 ARIA hooks), so
//    openers are found by SAFE-OPENER TEXT instead: action buttons outside any
//    form whose label reads Add|New|Create|Invite|Import|Upload|Edit. Buttons
//    inside forms and anything destructive-looking are never clicked.
const MODAL_JS = `(async () => {
  const out = { opened: 0, broken: [] };
  const safe = /^(\\+?\\s*)?(add|new|create|invite|import|upload|edit|compose|send test)/i;
  const openers = [...document.querySelectorAll('button,a[role="button"]')]
    .filter((el) => el.offsetParent !== null && !el.closest('form') && !el.disabled)
    .filter((el) => safe.test((el.textContent || '').trim()))
    .slice(0, 8);
  for (const btn of openers) {
    try {
      const inputsBefore = document.querySelectorAll('input,select,textarea').length;
      const textBefore = (document.body.innerText || '').length;
      btn.click();
      await new Promise((r) => setTimeout(r, 500));
      // Detection signal = DOM DELTA, not ARIA: this app's modals are custom
      // overlays with no role=dialog (probe: Add Lead grew inputs 12->20 while
      // [role=dialog] matched nothing). An opened modal adds fields or drops a
      // visible non-toast layer over the page.
      const inputsAfter = document.querySelectorAll('input,select,textarea').length;
      const layer = [...document.querySelectorAll('body *')].some((e) => {
        const s = getComputedStyle(e);
        return (s.position === 'fixed' || s.position === 'absolute') && e.offsetParent !== null &&
          parseInt(s.zIndex || '0', 10) >= 20 && !String(e.className).includes('go41') &&
          (e.innerText || '').trim().length > 40;
      });
      const grew = inputsAfter > inputsBefore || Math.abs((document.body.innerText || '').length - textBefore) > 200;
      if (grew || layer) out.opened++;
      else out.broken.push((btn.textContent || 'btn').trim().slice(0, 40));
      // Close: Escape first, then a visible Cancel/Close affordance (custom
      // overlays may not wire Escape).
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await new Promise((r) => setTimeout(r, 250));
      const closer = [...document.querySelectorAll('button')].find((b) => /^(cancel|close|×|done)$/i.test((b.textContent || '').trim()) && b.offsetParent !== null);
      if (closer && document.querySelectorAll('input,select,textarea').length > inputsBefore) closer.click();
      await new Promise((r) => setTimeout(r, 250));
    } catch (e) { out.broken.push('THROW:' + String(e).slice(0, 60)); }
  }
  return JSON.stringify(out);
})()`;
// 2. tab switcher
//    Two tab kinds must both be handled or we get false "dead tab" reports:
//    (a) in-place SPA tabs (Radix TabsTrigger) — the clicked element gains
//        data-state=active in place; (b) NAVIGATION tabs (e.g. WorkflowTabs' router.push
//        to ?tab=<slug>) — the click triggers a server navigation that REPLACES the DOM,
//        so the original element ref goes stale and never reads active. Fix: match the
//        clicked tab by its text and re-query for an active tab with that text after the
//        click, giving navigation up to 800ms to settle. Only a tab whose text never
//        surfaces as active is a genuine dead tab.
const TABS_JS = `(async () => {
  const out = { tabs: 0, dead: [] };
  const norm = (s) => (s || '').replace(/\\s+/g, ' ').trim();
  const isActive = (el) => el && (el.getAttribute('aria-selected') === 'true' || el.getAttribute('data-state') === 'active');
  const tabs = [...document.querySelectorAll('[role="tab"]')].filter((el) => el.offsetParent !== null).slice(0, 12);
  for (const t of tabs) {
    try {
      const label = norm(t.textContent);
      t.click();
      // Poll up to 3000ms for the clicked tab (matched by text) to read active. This must
      // cover the FULL server-navigation round trip + hydration for tab LINKS that change
      // routes (the workflow tabs). 800ms was too short and mislabeled those server-nav
      // tabs as dead (false-positive) — the dedicated cdp-click-tabs harness confirms
      // they navigate clean. 60 x 50ms = 3000ms; the loop exits as soon as it reads active,
      // so only genuinely slow server-nav tabs pay the full window.
      let active = false;
      for (let i = 0; i < 60 && !active; i++) {
        await new Promise((r) => setTimeout(r, 50));
        const match = [...document.querySelectorAll('[role="tab"]')].find((el) => norm(el.textContent) === label);
        active = isActive(match) || isActive(t);
      }
      if (!active) out.dead.push(label.slice(0, 30));
      else out.tabs++;
    } catch (e) { out.dead.push('THROW:' + String(e).slice(0, 60)); }
  }
  return JSON.stringify(out);
})()`;
// 3. search-input probe (harmless text, then clear)
const SEARCH_JS = `(async () => {
  const out = { probed: 0, failed: [] };
  const inputs = [...document.querySelectorAll('input[type="search"],[role="searchbox"],input[placeholder*="earch" i],input[placeholder*="ilter" i],input[placeholder*="ind" i],input[placeholder*="uick" i]')].filter((el) => el.offsetParent !== null).slice(0, 4);
  for (const inp of inputs) {
    try {
      inp.focus();
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(inp, '${PROBE}');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((r) => setTimeout(r, 350));
      setter.call(inp, '');
      inp.dispatchEvent(new Event('input', { bubbles: true }));
      out.probed++;
    } catch (e) { out.failed.push(String(e).slice(0, 60)); }
  }
  return JSON.stringify(out);
})()`;
// 4. disabled-submit gate check (click only DISABLED buttons; must stay disabled)
const GATE_JS = `(async () => {
  const out = { gates: 0, leaky: [] };
  const submits = [...document.querySelectorAll('button[type="submit"],form button')].filter((el) => el.offsetParent !== null && el.disabled).slice(0, 6);
  for (const btn of submits) {
    try {
      btn.click();
      await new Promise((r) => setTimeout(r, 150));
      if (!btn.disabled) out.leaky.push((btn.textContent || 'submit').trim().slice(0, 36));
      else out.gates++;
    } catch (e) { out.leaky.push('THROW:' + String(e).slice(0, 60)); }
  }
  return JSON.stringify(out);
})()`;

// ---- main ------------------------------------------------------------------
const tab = await json('PUT', `${CDP}/json/new?${encodeURIComponent('about:blank')}`);
const cdp = await connect(tab);

// Cookie-jar login inside the browser origin (same-origin cookies land in the
// jar automatically — the technique proven in the #310 dev repro).
await cdp.send('Page.enable');
await cdp.send('Runtime.enable');
await cdp.send('Page.navigate', { url: `${ORIGIN}/auth/signin` });
await sleep(2500);
const login = await cdp.send('Runtime.evaluate', {
  expression: `(async()=>{const c=await (await fetch('/api/auth/csrf')).json();const r=await fetch('/api/auth/callback/credentials',{method:'POST',headers:{'content-type':'application/x-www-form-urlencoded'},body:new URLSearchParams({email:${JSON.stringify(adminEmail)},password:${JSON.stringify(adminPw)},csrfToken:c.csrfToken,json:'true'}),redirect:'manual'});return r.status})()`,
  awaitPromise: true,
  returnByValue: true,
});
if (login?.result?.value !== 200) {
  console.error(`LOGIN FAILED (status ${login?.result?.value}) — aborting`);
  process.exit(1);
}
console.log('logged in');

const results = [];
for (const route of allRoutes) {
  const url = ORIGIN + route;
  const issues = [];
  const handler = (msg) => {
    if (msg.method === 'Runtime.consoleAPICalled' && msg.params.type === 'error') {
      const text = (msg.params.args || [])
        .map((a) => a.value ?? a.description ?? '')
        .join(' ')
        .slice(0, 300);
      issues.push(`console ${text}`);
    } else if (msg.method === 'Runtime.exceptionThrown') {
      const d = msg.params.exceptionDetails || {};
      // Keep the Error's stack head (first lines carry the message + real
      // component frames) — `text` alone is just "Uncaught" and useless for
      // triage (same capture lesson as the #310 hunt in cdp-console-audit).
      const desc = ((d.exception && d.exception.description) || d.text || '')
        .split('\n')
        .slice(0, 22)
        .join(' ⏎ ');
      // React 19 keeps the component name OUT of the JS stack for hook-count
      // mismatches (the stack is pure ReactDOM frames) but attaches an owner /
      // component stack to the error object — surface it from CDP's exception
      // preview properties, same pattern as cdp-console-audit.
      const owner = (
        ((d.exception && d.exception.preview && d.exception.preview.properties) || []).find(
          (p) => p.name === 'componentStack' || p.name === 'ownerStack',
        ) || {}
      ).value;
      issues.push(
        `except ${desc}${owner ? ` ⟶ OWNER:${String(owner).slice(0, 500)}` : ''}`.slice(0, 1800),
      );
    }
  };
  cdp.on(handler);
  await cdp.send('Page.navigate', { url });
  await sleep(3500);
  const run = async (expression) => {
    const r = await cdp.send('Runtime.evaluate', {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    try {
      const parsed = JSON.parse(r?.result?.value || '{}');
      // A corrupt evaluator payload must NOT read as an empty result — that reported
      // 'modals:0 broken:0' for a page whose evaluator died (false-green). Mark it so
      // the problems assembler flags the page UNVERIFIED.
      return r && r.__corrupt ? { __corrupt: true } : parsed;
    } catch {
      return { __corrupt: true };
    }
  };
  const modals = await run(MODAL_JS);
  const tabsR = await run(TABS_JS);
  const search = await run(SEARCH_JS);
  const gates = await run(GATE_JS);
  await sleep(1200); // post-interaction settle: interaction-triggered errors land here
  cdp.off(handler);

  // __corrupt (v0.67.92): an evaluator payload that failed to parse must flag the page
  // UNVERIFIED — and its missing arrays must not crash the spread below.
  const corrupt = [modals, tabsR, search, gates].some((x) => x && x.__corrupt);
  const problems = [
    ...(corrupt
      ? [
          'audit tooling: interactions UNVERIFIED (evaluator payload corrupt — modal/tab/search/gate results NOT read)',
        ]
      : []),
    ...(modals.broken || []).map((b) => `modal ${b}`),
    ...(tabsR.dead || []).map((d) => `tab ${d}`),
    ...(search.failed || []).map((f) => `search ${f}`),
    ...(gates.leaky || []).map((g) => `gate ${g}`),
    ...issues.map((i) => `runtime ${i}`),
  ];
  const stats = `modals:${modals.opened || 0} tabs:${tabsR.tabs || 0} search:${search.probed || 0} gates:${gates.gates || 0}`;
  results.push({ route, stats, problems });
  console.log(
    `${problems.length ? '✗' : '✓'} ${route}  ${stats}${problems.length ? `  PROBLEMS ${problems.length}` : ''}`,
  );
  for (const p of problems.slice(0, 4)) console.log(`    ${p}`);
}
cdp.send('Page.close').catch(() => {});
cdp.close();

// v0.67.89: persist results — parity with scripts/cdp-console-audit.results.json.
// WHY: without this, interact findings are stdout-only and unqueryable across runs
// (cost real triage time this session when 10 problem pages couldn't be diffed
// between runs). Single-run snapshot shape {origin, at, pages, summary} mirrors
// the console audit's convention. Persistence must never fail the audit itself.
try {
  fs.writeFileSync(
    new URL('./cdp-interact-audit.results.json', import.meta.url),
    JSON.stringify(
      {
        origin: ORIGIN,
        at: new Date().toISOString(),
        pages: results,
        summary: {
          total: results.length,
          dirty: results.filter((r) => r.problems.length).length,
          clean: results.filter((r) => !r.problems.length).length,
        },
      },
      null,
      2,
    ) + '\n',
  );
  console.log('(results persisted: scripts/cdp-interact-audit.results.json)');
} catch (e) {
  console.log(`(results persist skipped: ${e.message})`);
}

const dirty = results.filter((r) => r.problems.length);
console.log(`\nINTERACT AUDIT: ${results.length - dirty.length}/${results.length} pages clean`);
process.exit(dirty.length === 0 ? 0 : 1);
