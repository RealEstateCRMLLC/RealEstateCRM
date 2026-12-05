/**
 * cdp-shots.mjs — capture screenshots of live pages via msedge CDP (:9222).
 * Companion to cdp-console-audit.mjs: the audit proves the console is clean;
 * these shots let a human/agent eyeball render quality.
 *
 * Usage: node scripts/cdp-shots.mjs <url> [url...] [--out <dir>]
 * Saves <dir>/<slug>.png (default: %TEMP%/cdp-shots).
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const outIdx = process.argv.indexOf('--out');
const OUT = outIdx > 0 ? process.argv[outIdx + 1] : path.join(os.tmpdir(), 'cdp-shots');
const urls = process.argv.slice(2).filter((a) => a.startsWith('http'));
fs.mkdirSync(OUT, { recursive: true });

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
    ws.onopen = () =>
      resolve({
        send(method, params = {}) {
          return new Promise((res) => {
            const msgId = ++id;
            pending.set(msgId, res);
            ws.send(JSON.stringify({ id: msgId, method, params }));
          });
        },
        close: () => ws.close(),
      });
    ws.onerror = () => reject(new Error('CDP ws error'));
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        pending.get(msg.id)(msg.result || msg.error);
        pending.delete(msg.id);
      }
    };
  });
}

const tab = await json('PUT', `${CDP}/json/new?about:blank`);
const cdp = await connect(tab);
await cdp.send('Page.enable');
await cdp.send('Emulation.setDeviceMetricsOverride', {
  width: 1600,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});

for (const url of urls) {
  await cdp.send('Page.navigate', { url });
  await new Promise((r) => setTimeout(r, 3500));
  const shot = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const slug = url
    .replace(/^https?:\/\//, '')
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/-$/, '');
  const file = path.join(OUT, `${slug}.png`);
  fs.writeFileSync(file, Buffer.from(shot.data, 'base64'));
  console.log(file);
}

cdp.close();
await fetch(`${CDP}/json/close/${tab.id}`, { method: 'DELETE' });
