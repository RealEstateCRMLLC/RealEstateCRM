// Quick CDP probe: load a target URL in the running headless Edge (:9222) and capture
// console errors/uncaught exceptions. Used to isolate the React #310 crash: does the
// direct ?tab= URL crash, or only the legacy redirect stub that 307s to it?
// Usage: node scripts/cdp-probe-tab.mjs <url> [url2 ...]
const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const BASE = process.env.PROBE_BASE || 'https://excellegacyrealtygroup.site';
const fs = await import('node:fs');
const os = await import('node:os');
const path = await import('node:path');

// Break-glass cookie login (same files the audit scripts use; values never printed).
async function sessionCookies() {
  const email = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-email.txt'), 'utf8').trim();
  const pw = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-pw.txt'), 'utf8').trim();
  const csrf = (await (await fetch(`${BASE}/api/auth/csrf`)).json()).csrfToken;
  const res = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ email, password: pw, csrfToken: csrf, json: 'true' }),
    redirect: 'manual',
  });
  return res.headers.getSetCookie().map((c) => c.split(';')[0]);
}

async function newTarget(url) {
  const r = await fetch(`${CDP}/json/new?${encodeURIComponent(url)}`, { method: 'PUT' });
  if (!r.ok) throw new Error(`json/new ${r.status}`);
  return r.json();
}

async function probe(url) {
  const t = await newTarget('about:blank');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((res, rej) => {
    ws.onopen = res;
    ws.onerror = rej;
  });
  let id = 0;
  const pending = new Map();
  const issues = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending.has(m.id)) {
      pending.get(m.id)(m);
      pending.delete(m.id);
      return;
    }
    if (m.method === 'Runtime.exceptionThrown') {
      issues.push(
        'EXCEPTION: ' +
          (
            m.params.exceptionDetails?.exception?.description ||
            m.params.exceptionDetails?.text ||
            ''
          ).split('\n')[0],
      );
    }
    if (
      m.method === 'Runtime.consoleAPICalled' &&
      ['error', 'warning', 'assert'].includes(m.params.type)
    ) {
      issues.push(
        `CONSOLE[${m.params.type}]: ` +
          (m.params.args || [])
            .map((a) => a.value ?? a.description ?? '')
            .join(' ')
            .slice(0, 140),
      );
    }
  };
  const send = (method, params = {}) =>
    new Promise((res) => {
      const i = ++id;
      pending.set(i, res);
      ws.send(JSON.stringify({ id: i, method, params }));
    });
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Network.enable');
  // inject the auth cookies for the target origin before navigating
  for (const cookie of cookies) {
    const [name, ...rest] = cookie.split('=');
    const value = rest.join('=');
    await send('Network.setCookie', { name, value, url: BASE });
  }
  await send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, 4500));
  ws.close();
  // kill the temp tab
  await fetch(`${CDP}/json/close/${t.id}`).catch(() => {});
  return issues;
}

const urls = process.argv.slice(2);
const cookies = await sessionCookies();
console.log(
  'auth: ' + (cookies.length ? 'logged in (' + cookies.length + ' cookies)' : 'NO COOKIES'),
);
for (const u of urls) {
  const issues = await probe(u);
  console.log(`\n=== ${u} ===`);
  if (!issues.length) console.log('  CLEAN (no console errors / exceptions)');
  else issues.slice(0, 6).forEach((i) => console.log('  ' + i));
}
