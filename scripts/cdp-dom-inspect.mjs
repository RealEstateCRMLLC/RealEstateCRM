#!/usr/bin/env node
// CDP DOM inspector — targets Edge CDP (default http://127.0.0.1:9222).
// WHY: the DOM-tooling names referenced in docs/REPO_MAP.md no longer exist in scripts/; this
// fills the real gap with a minimal, dependable inspector used for the Muse.ai dual-agent audit
// (confirm thread context before sending anything) and general tab inspection.
// Usage: node scripts/cdp-dom-inspect.mjs <targetIdPrefix> [--full]
// Prints: URL, title, visible text inputs (placeholder/aria-label/name), buttons, and the last
// 25 message-like text blocks — enough to confirm WHICH conversation a chat tab is on.
const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const [, , targetPrefix, fullFlag] = process.argv;
if (!targetPrefix) {
  console.error('usage: node scripts/cdp-dom-inspect.mjs <targetIdPrefix> [--full]');
  process.exit(2);
}
const list = await (await fetch(`${CDP}/json/list`)).json();
const target = list.find((t) => (t.id || '').startsWith(targetPrefix));
if (!target) {
  console.error(`no target with id prefix ${targetPrefix}`);
  process.exit(1);
}
console.log(`target: ${target.id} | ${target.title} | ${target.url}`);
const ws = new WebSocket(target.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
  setTimeout(() => rej(new Error('ws timeout')), 8000);
});
const expr = `(() => {
  const vis = (el) => el.offsetParent !== null || el.getClientRects().length > 0;
  const inputs = [...document.querySelectorAll('input,textarea,[contenteditable=true]')]
    .filter(vis).slice(0, 15)
    .map(el => ({ tag: el.tagName.toLowerCase(), type: el.type || '', placeholder: el.placeholder || '', aria: el.getAttribute('aria-label') || '', name: el.name || '', id: el.id || '' }));
  const buttons = [...document.querySelectorAll('button,[role=button]')].filter(vis).slice(0, 25)
    .map(el => (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 60)).filter(Boolean);
  const blocks = [...document.querySelectorAll('main p, main li, [class*=message], [class*=bubble], [role=log] > *, article')]
    .filter(vis).map(el => (el.textContent || '').trim()).filter(t => t.length > 20).slice(-25);
  return JSON.stringify({ title: document.title, url: location.href, inputs, buttons, blocks }, null, 1);
})()`;
const id = 1;
ws.send(JSON.stringify({ id, method: 'Runtime.evaluate', params: { expression: expr, returnByValue: true } }));
const result = await new Promise((res) => {
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id === id) res(msg.result);
  };
  setTimeout(() => res({ error: { description: 'eval timeout' } }), 10000);
});
ws.close();
if (result?.result?.value) console.log(result.result.value);
else console.log(JSON.stringify(result, null, 1));
