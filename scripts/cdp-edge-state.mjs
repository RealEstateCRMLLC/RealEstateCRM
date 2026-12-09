#!/usr/bin/env node
// cdp-edge-state.mjs — interactive EDGE-STATE probe (v0.67.143 QA).
//
// WHY: the interact audit exercises happy-path clicks/search/tabs, but edge/validation
// states (empty, zero, negative, absurd, non-numeric inputs) were never driven. A very
// common real defect class is a calculator/form that renders "NaN" / "$Infinity" /
// "undefined" when an input is cleared or given junk. This probe drives every
// `input[type=number]` on a page through a battery of edge values and scans the DOM
// for those leak tokens + captures console errors after each. READ-ONLY: it only sets
// client-side input values and reads the rendered result — no submit, no network writes.
//
// Usage: node scripts/cdp-edge-state.mjs <baseUrl> [pagePath]
//   default pagePath = /dashboard/calculators
// Run under Git Bash with MSYS_NO_PATHCONV=1 (else the /path arg is mangled).
'use strict';

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CDP_HTTP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const base = process.argv[2] || 'https://excellegacyrealtygroup.site';
const pagePath = process.argv[3] || '/dashboard/calculators';

// Edge battery: cleared, zero, negative, huge, non-numeric, exponential overflow.
const EDGE_VALUES = ['', '0', '-1', '-999999', '999999999999', 'abc', '1e308', '--5'];

function creds() {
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
  const { email, pw } = creds();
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

  const errors = [];
  ws.addEventListener('message', (e) => {
    const m = JSON.parse(e.data);
    if (
      m.method === 'Runtime.consoleAPICalled' &&
      ['error', 'warning', 'assert'].includes(m.params?.type)
    ) {
      errors.push({
        kind: 'console',
        text: (m.params.args || [])
          .map((a) => a.value ?? a.description ?? '')
          .join(' ')
          .slice(0, 160),
      });
    }
    if (m.method === 'Runtime.exceptionThrown') {
      errors.push({
        kind: 'exception',
        text: String(
          m.params?.exceptionDetails?.exception?.description ||
            m.params?.exceptionDetails?.text ||
            '',
        )
          .split('\n')[0]
          .slice(0, 160),
      });
    }
  });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', {
    width: 1600,
    height: 1000,
    deviceScaleFactor: 1,
    mobile: false,
  });

  // Cookie-jar login (same pattern as cdp-click-tabs / the audit scripts).
  const csrfRes = await fetch(`${base}/api/auth/csrf`);
  const csrfJson = await csrfRes.json().catch(() => ({}));
  const setCookies = csrfRes.headers.getSetCookie?.() || [];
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
  await new Promise((r) => setTimeout(r, 5000));

  // Discover number/text inputs. POLLED (up to ~8s) because the calculator island
  // hydrates asynchronously and the inputs can appear just after first paint — a
  // single snapshot raced it and reported 0 inputs (false 'no inputs' result).
  let inputs = [];
  for (let poll = 0; poll < 16 && !inputs.length; poll++) {
    const discover = await send('Runtime.evaluate', {
      expression: `JSON.stringify([...document.querySelectorAll('input[type="number"], input[type="text"]')].slice(0, 6).map((el, i) => ({ i, label: (el.getAttribute('aria-label') || el.placeholder || el.name || 'input' + i).slice(0, 40) })))`,
      returnByValue: true,
    });
    try {
      inputs = JSON.parse(discover?.result?.value || '[]');
    } catch {
      inputs = [];
    }
    if (!inputs.length) await new Promise((r) => setTimeout(r, 500));
  }
  // Diagnostic: if no number inputs, report what DID load (URL + input types) so a
  // redirect-to-signin or an interaction-gated form is distinguishable from a clean page.
  if (!inputs.length) {
    const diag = await send('Runtime.evaluate', {
      expression: `(() => {
        const types = [...document.querySelectorAll('input')].map((el) => el.type);
        const counts = types.reduce((a, t) => ((a[t] = (a[t] || 0) + 1), a), {});
        return JSON.stringify({ url: location.pathname, inputs: counts, hasForm: !!document.querySelector('form') });
      })()`,
      returnByValue: true,
    });
    console.log('  [diag]', diag?.result?.value || '(none)');
  }

  const findings = [];

  for (const inp of inputs) {
    for (const val of EDGE_VALUES) {
      const before = errors.length;
      // Set value via the native setter (React controlled inputs need it) + fire input event.
      const setResult = await send('Runtime.evaluate', {
        expression: `(() => {
          const el = [...document.querySelectorAll('input[type="number"], input[type="text"]')][${inp.i}];
          if (!el) return 'GONE';
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, ${JSON.stringify(val)});
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
          return 'set';
        })()`,
        returnByValue: true,
      });
      await new Promise((r) => setTimeout(r, 250));
      // Scan visible text for leak tokens.
      const scan = await send('Runtime.evaluate', {
        expression: `(() => {
          const t = (document.body.innerText || '');
          const hits = t.match(/\\bNaN\\b|\\bInfinity\\b|\\$NaN|\\$Infinity|\\bundefined\\b/g);
          return JSON.stringify(hits || []);
        })()`,
        returnByValue: true,
      });
      let hits = [];
      try {
        hits = JSON.parse(scan?.result?.value || '[]');
      } catch {}
      const newErrs = errors.slice(before);
      if (hits.length || newErrs.length || setResult?.result?.value === 'GONE') {
        findings.push({
          input: inp.label,
          value: val || '(empty)',
          hits: [...new Set(hits)].join(','),
          errors: newErrs
            .map((e) => e.text)
            .join(' | ')
            .slice(0, 120),
        });
      }
    }
  }

  console.log(`\n=== CDP edge-state probe: ${base}${pagePath} ===`);
  console.log(`number inputs tested: ${inputs.length}  |  edge values each: ${EDGE_VALUES.length}`);
  if (!inputs.length) {
    console.log('  (no input[type=number] found on this page)');
  } else if (!findings.length) {
    console.log(
      '  *** ALL EDGE STATES CLEAN — no NaN/Infinity/undefined leaks, no console errors ***',
    );
  } else {
    console.log(`  *** ${findings.length} EDGE-STATE FINDINGS ***`);
    for (const f of findings.slice(0, 20)) {
      console.log(
        `  [${f.input}] value="${f.value}" -> leaks: ${f.hits || '(none)'}${f.errors ? '  err: ' + f.errors : ''}`,
      );
    }
  }
  try {
    ws.close();
  } catch {}
  process.exit(0);
}
main().catch((e) => {
  console.error('edge-state probe failed:', e.message);
  process.exit(1);
});
