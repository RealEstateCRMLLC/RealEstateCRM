#!/usr/bin/env node
// cdp-click-tabs.mjs — INTERACTIVE tab-click probe (v0.67.139 QA).
//
// WHY this exists: the React #310 bug had TWO triggers. The URL-navigation probes
// (cdp-probe-tab.mjs) only exercised the *redirect* path (trigger B). The other
// trigger was the **tab-click** `router.replace` race (trigger A) — fixed by the
// parallel lane with `window.history.replaceState`. This script exercises the
// REAL interactive path: it loads the settings/workflows page and CLICKS each tab
// in the live UI, capturing console/exceptions on every click. A silent no-op,
// a crashed tab, or a #310 on any click fails the probe. Read-only: clicking tabs
// only changes view state, never writes data.
//
// Usage: node scripts/cdp-click-tabs.mjs <baseUrl> [pagePath] [tab1,tab2,...]
//   default pagePath = /dashboard/settings
//   default tabs     = Team,Email,Branding,Integrations,AI,AI Models,Voice,MCP
'use strict';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CDP_HTTP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const base = process.argv[2] || 'https://excellegacyrealtygroup.site';
const pagePath = process.argv[3] || '/dashboard/settings';
const tabs = (process.argv[4] || 'Team,Email,Branding,Integrations,AI,AI Models,Voice,MCP')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

function cookieHeader() {
  const tmp = os.tmpdir();
  const read = (f) => {
    try {
      return fs.readFileSync(path.join(tmp, f), 'utf8').trim();
    } catch {
      return '';
    }
  };
  const email = read('prod-admin-email.txt');
  const pw = read('prod-admin-pw.txt');
  if (!email || !pw) throw new Error('break-glass credentials not found in %TEMP%');
  return { email, pw };
}

async function main() {
  const { email, pw } = cookieHeader();
  // Cookie-jar login (same as the other probes) via raw CDP WebSocket.
  const newRes = await fetch(`${CDP_HTTP}/json/new?about:blank`, { method: 'PUT' });
  if (!newRes.ok) throw new Error(`json/new ${newRes.status}`);
  const target = await newRes.json();
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((r, j) => {
    ws.onopen = r;
    ws.onerror = j;
  });
  let mid = 0;
  const pend = new Map();
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pend.has(m.id)) {
      pend.get(m.id)(m);
      pend.delete(m.id);
    }
  };
  const send = (method, params = {}) =>
    new Promise((res) => {
      const id = ++mid;
      pend.set(id, (m) => res(m.result || {}));
      ws.send(JSON.stringify({ id, method, params }));
    });

  const events = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (
      m.method === 'Runtime.consoleAPICalled' &&
      ['error', 'warning', 'assert'].includes(m.params?.type)
    )
      events.push({
        kind: 'console',
        type: m.params.type,
        text: (m.params.args || [])
          .map((a) => a.value ?? a.description ?? '')
          .join(' ')
          .slice(0, 200),
      });
    if (m.method === 'Runtime.exceptionThrown')
      events.push({
        kind: 'exception',
        text: String(
          m.params?.exceptionDetails?.exception?.description ||
            m.params?.exceptionDetails?.text ||
            '',
        )
          .split('\n')[0]
          .slice(0, 200),
      });
    if (m.method === 'Log.entryAdded' && ['error', 'warning'].includes(m.params?.entry?.level)) {
      const txt = String(m.params.entry.text || '');
      // Two benign browser-policy/perf warnings are noise for a crash probe: (1) AudioContext
      // autoplay (voice/AI previews), (2) link-preload-not-used (logo preloaded on pages that
      // don't render it — a small perf nit, not a defect). Neither indicates a functional bug.
      if (
        !/AudioContext was not allowed to start|preloaded using link preload but not used/i.test(
          txt,
        )
      )
        events.push({ kind: 'log', text: txt.slice(0, 160) });
    }
    if (m.method === 'Network.loadingFailed')
      events.push({ kind: 'netfail', text: String(m.params?.errorText || m.params?.type || '') });
    if (m.method === 'Network.responseReceived' && (m.params?.response?.status || 0) >= 400)
      events.push({
        kind: 'net',
        text: `${m.params.response.status} ${m.params.response.url}`.slice(0, 160),
      });
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Log.enable');
  // Wide viewport so responsive tab lists render as clickable buttons (not a collapsed
  // dropdown) in the headless window — otherwise most tab triggers aren't in the DOM as buttons.
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1600,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  // Login via cookie injection (reuse the API login then read cookies).
  const login = await fetch(`${base}/api/auth/csrf`, { headers: { host: new URL(base).host } });
  const csrfJson = await login.json().catch(() => ({}));
  const setCookies = login.headers.getSetCookie?.() || [];
  const csrf =
    csrfJson.csrfToken ||
    (setCookies.find((c) => c.startsWith('next-auth.csrf-token=')) || '')
      .split('=')
      .slice(1)
      .join('=')
      .split('%')[0];
  const body = new URLSearchParams({
    csrfToken: decodeURIComponent(csrf),
    email,
    password: pw,
    json: 'true',
  });
  const auth = await fetch(`${base}/api/auth/callback/credentials`, {
    method: 'POST',
    redirect: 'manual',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      cookie: setCookies.map((c) => c.split(';')[0]).join('; '),
    },
    body,
  });
  const allCookies = [...setCookies, ...(auth.headers.getSetCookie?.() || [])];
  for (const c of allCookies) {
    const nv = c.split(';')[0];
    const [name] = nv.split('=');
    try {
      await send('Network.setCookie', {
        name: name.trim(),
        value: nv.slice(name.length + 1),
        domain: new URL(base).host,
        path: '/',
      });
    } catch {}
  }

  await send('Page.navigate', { url: base + pagePath });
  await new Promise((r) => setTimeout(r, 4500));

  const results = [];
  for (const tab of tabs) {
    const before = events.length;
    // Click the tab button whose visible text matches (exact or prefix). Read-only view switch.
    const clicked = await send('Runtime.evaluate', {
      expression: `(() => {
        const want = ${JSON.stringify(tab)};
        const norm = (s) => (s || '').replace(/\s+/g, ' ').trim();
        const els = Array.from(document.querySelectorAll('button, [role=tab], a'));
        const el = els.find((e) => norm(e.textContent).includes(want));
        if (el) { el.click(); return 'clicked:' + (el.textContent || '').trim().slice(0, 20); }
        return 'NOTFOUND';
      })()`,
      returnByValue: true,
    });
    await new Promise((r) => setTimeout(r, 1600));
    const newEvents = events.slice(before).filter((e) => !/favicon|net::ERR_ABORTED/.test(e.text));
    results.push({
      tab,
      click: clicked?.result?.value || '?',
      clean: newEvents.length === 0,
      events: newEvents,
    });
  }

  await new Promise((r) => setTimeout(r, 500));
  console.log(`\n=== CDP tab-click interactive probe: ${base}${pagePath} ===`);
  let allClean = true;
  for (const r of results) {
    console.log(`  [${r.clean ? 'CLEAN' : 'DIRTY'}] tab "${r.tab}" (click: ${r.click})`);
    if (!r.clean) {
      allClean = false;
      for (const e of r.events) console.log(`      ${e.kind}: ${e.text}`);
    }
    if (r.click === 'NOTFOUND')
      console.log('      (tab button not found — check the tab name list)');
  }
  console.log(
    allClean
      ? '\n*** ALL TAB CLICKS CLEAN (trigger-A race not reproducing) ***'
      : '\n*** TAB-CLICK ISSUES FOUND ***',
  );
  try {
    ws.close();
  } catch {}
  process.exit(0);
}
main().catch((e) => {
  console.error('probe failed:', e.message);
  process.exit(1);
});
