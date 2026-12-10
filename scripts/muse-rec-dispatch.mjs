// One-off dual-agent dispatch: click RealEstateCRM side chat, verify identity, send prompt.
// TEMP — delete after this cycle (or fold into muse-dispatch.mjs as --tab-id mode).
// Usage: node scripts/tmp-muse-rec-dispatch.mjs "<prompt>"
const CDP = process.env.CDP_HTTP || 'http://127.0.0.1:9222';
const HOME_TAB = process.env.HOME_TAB || 'D8927C0D8CAA130CAA6CEE77443E41F5';
const prompt = process.argv.slice(2).join(' ');
if (!prompt) {
  console.error('USAGE: node scripts/tmp-muse-rec-dispatch.mjs "<prompt>"');
  process.exit(1);
}

const list = await (await fetch(`${CDP}/json/list`)).json();
const tab = list.find((t) => t.id === HOME_TAB) || list.find((t) => (t.url || '').includes('muse.ai'));
if (!tab) {
  console.error('NO_MUSE_TAB');
  process.exit(2);
}
console.log('TAB', tab.id, tab.url);

const ws = new WebSocket(tab.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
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
const evalJs = async (expression) =>
  (await send('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true }))?.result?.value;

// 1. Click RealEstateCRM side chat (leaf-first)
const click = await evalJs(`(()=>{
  const els=[...document.querySelectorAll('button,a,[role=button],div,span')];
  const hit=els.filter(e=>{
    const t=(e.innerText||'').trim();
    return t==='RealEstateCRM';
  });
  if(!hit.length) return 'NO_HIT';
  hit.sort((a,b)=>(a.innerText||'').length-(b.innerText||'').length);
  hit[0].click();
  return 'CLICKED';
})()`);
console.log('CLICK', click);

await new Promise((r) => setTimeout(r, 2000));

// 2. Verify identity: must mention RealEstateCRM / excellegacy / Hank / P0
const ident = await evalJs(`(()=>({
  url: location.href,
  body: (document.body.innerText||'').slice(0,1500)
}))()`);
const body = ident?.body || '';
const markers = ['excellegacy', 'RealEstateCRM', 'Hank', 'P0', 'ContentPlanner', 'legacyleads', 'excellegacyrealtygroup'];
const hitMarkers = markers.filter((m) => body.toLowerCase().includes(m.toLowerCase()));
console.log('IDENT_URL', ident?.url);
console.log('IDENT_MARKERS', hitMarkers.join(',') || '(none)');
if (hitMarkers.length === 0) {
  console.error('IDENTITY_FAIL: no RealEstateCRM markers — NOT SENDING');
  process.exit(3);
}

// 3. Set composer via native setter (React-controlled)
const set = await evalJs(`(()=>{
  const el=[...document.querySelectorAll('textarea, [contenteditable=true], input[type=text]')].find(e=>e.offsetParent!==null);
  if(!el) return 'NO_INPUT';
  el.focus();
  if(el.tagName==='TEXTAREA'||el.tagName==='INPUT'){
    const proto=el.tagName==='TEXTAREA'?HTMLTextAreaElement.prototype:HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(proto,'value').set.call(el, ${JSON.stringify(prompt)});
    el.dispatchEvent(new Event('input',{bubbles:true}));
  }else{
    el.textContent=${JSON.stringify(prompt)};
    el.dispatchEvent(new InputEvent('input',{bubbles:true}));
  }
  return 'SET';
})()`);
console.log('SET', set);
if (set !== 'SET') {
  console.error('INPUT_FAIL');
  process.exit(4);
}

// 4. Real Enter via CDP Input (synthetic DOM Enter does not fire React submit)
await evalJs(`(()=>{
  const el=[...document.querySelectorAll('textarea, [contenteditable=true], input[type=text]')].find(e=>e.offsetParent!==null);
  if(el) el.focus();
  return 'FOCUSED';
})()`);
await send('Input.dispatchKeyEvent', { type: 'rawKeyDown', windowsVirtualKeyCode: 13, key: 'Enter', code: 'Enter' });
await send('Input.dispatchKeyEvent', { type: 'keyUp', windowsVirtualKeyCode: 13, key: 'Enter', code: 'Enter' });
console.log('ENTER_SENT');

await new Promise((r) => setTimeout(r, 1500));
const after = await evalJs(`(()=>{
  const tas=[...document.querySelectorAll('textarea')];
  return {
    url: location.href,
    composerEmpty: tas.every(t=>!(t.value||'').trim()),
    tail: (document.body.innerText||'').slice(-400)
  };
})()`);
console.log('AFTER', JSON.stringify(after, null, 2));
ws.close();
console.log('DISPATCH_OK');
