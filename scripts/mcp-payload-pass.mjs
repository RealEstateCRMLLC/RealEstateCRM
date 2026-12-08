// mcp-payload-pass.mjs — live JSON-RPC payload verification for every READ-ONLY
// tool on the main CRM MCP server (promoted from %TEMP% into the tracked suite,
// v0.67.99 — the standing rule: every tool the session creates gets committed).
//
// Covers the gap between schema pins (unit tests) and the handshake smoke
// (smoke-auth): actual tools/call invocations with real payloads — envelope
// shape, content[0].text contract, ranked discovery output, and the negative
// case (bogus id must yield a clean JSON-RPC error, never a Prisma leak).
//
// Safety: WRITE tools (create_contact, update_lead_status, create_task,
// log_activity) are deliberately NOT called here — scripts/cloud-fn-smoke.mjs
// covers writes with labeled [QA-AUDIT-TEST] rows + cleanup.
//
// Usage: needs break-glass creds in %TEMP% (prod-admin-email.txt / prod-admin-pw.txt),
// same as the console audit. node scripts/mcp-payload-pass.mjs  (exit 1 on any FAIL).
//
// LESSON BANKED (v0.67.99): assert messages are EAGER — a template literal in an
// assertion message evaluates even when the assertion passes. JSON.stringify(undefined).slice()
// crashed six checks into false FAILs before the real payloads were ever judged.

const BASE = 'https://excellegacyrealtygroup.site';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

async function login() {
  const email = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-email.txt'), 'utf8').trim();
  const pw = fs.readFileSync(path.join(os.tmpdir(), 'prod-admin-pw.txt'), 'utf8').trim();
  const csrfRes = await fetch(`${BASE}/api/auth/csrf`);
  const csrf = (await csrfRes.json()).csrfToken;
  const cookie = csrfRes.headers.getSetCookie().map((c) => c.split(';')[0]).join('; ');
  const loginRes = await fetch(`${BASE}/api/auth/callback/credentials`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', cookie },
    body: new URLSearchParams({ email, password: pw, csrfToken: csrf, json: 'true' }),
    redirect: 'manual',
  });
  return [cookie, ...loginRes.headers.getSetCookie().map((c) => c.split(';')[0])].join('; ');
}

let id = 0;
async function rpc(cookie, method, params) {
  const r = await fetch(`${BASE}/api/mcp`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie },
    body: JSON.stringify({ jsonrpc: '2.0', id: ++id, method, params }),
  });
  const j = await r.json();
  return { http: r.status, body: j };
}

const cookie = await login();
const results = [];
const check = async (name, fn) => {
  try {
    results.push({ name, status: 'PASS', detail: await fn() });
  } catch (e) {
    results.push({ name, status: 'FAIL', detail: String(e.stack || e).split('\n').slice(0, 3).join(' | ') });
  }
};
const assert = (cond, msg) => {
  if (!cond) throw new Error(msg);
};

await check('initialize envelope', async () => {
  const { http, body } = await rpc(cookie, 'initialize', { protocolVersion: '2024-11-05' });
  assert(http === 200, `HTTP ${http}`);
  assert(body.jsonrpc === '2.0' && body.id, 'bad JSON-RPC envelope');
  assert(body.result?.serverInfo?.name, 'missing serverInfo.name');
  assert(body.result?.capabilities?.tools !== undefined, 'missing tools capability');
  return `${body.result.serverInfo.name} v${body.result.serverInfo.version}`;
});

await check('tools/list schema completeness', async () => {
  const { http, body } = await rpc(cookie, 'tools/list', {});
  assert(http === 200, `HTTP ${http}`);
  const tools = body.result?.tools;
  assert(Array.isArray(tools) && tools.length >= 10, `only ${tools?.length} tools`);
  for (const t of tools) {
    assert(typeof t.name === 'string' && t.name.length, 'tool missing name');
    assert(typeof t.description === 'string' && t.description.length > 10, `${t.name}: thin description`);
    assert(t.inputSchema?.type === 'object', `${t.name}: inputSchema not an object schema`);
  }
  return `${tools.length} tools, all named + described + schema'd: ${tools.map((t) => t.name).join(', ')}`;
});

for (const [tool, args, expect] of [
  ['list_all_tools', {}, (r) => r.includes('list_contacts')],
  ['find_tools', { query: 'call a lead' }, (r) => r.length > 20],
  ['list_contacts', { limit: 3 }, (r) => r.length > 0],
  ['list_tasks', {}, (r) => r.length > 0],
  ['summarize_workspace', {}, (r) => r.length > 0],
  ['search_contacts', { query: 'zzz-no-such-contact-zzz' }, (r) => r.includes('[') || r.length > 0],
]) {
  await check(`tools/call ${tool}`, async () => {
    const { http, body } = await rpc(cookie, 'tools/call', { name: tool, arguments: args });
    assert(http === 200, `HTTP ${http}`);
    const content = body.result?.content;
    assert(Array.isArray(content) && content[0]?.type === 'text', 'result.content not text[]');
    const text = content[0].text;
    // NOTE: assert messages are EAGER — this template ran (and crashed on
    // JSON.stringify(undefined).slice) even when body.error was absent. The message
    // must be built defensively; the six v0.67.99 probe "failures" were this bug.
    assert(!body.error, `tool returned JSON-RPC error: ${String(JSON.stringify(body.error)).slice(0, 120)}`);
    assert(expect(text), 'payload failed expectation');
    return text.slice(0, 100).replace(/\n/g, ' ');
  });
}

await check('get_contact bogus id -> clean error payload (no Prisma leak)', async () => {
  const { body } = await rpc(cookie, 'tools/call', { name: 'get_contact', arguments: { id: 'no-such-id' } });
  const text = body.result?.content?.[0]?.text || JSON.stringify(body);
  assert(!/prisma|sql|sqlite|constraint/i.test(text), `leaky error: ${text.slice(0, 120)}`);
  return text.slice(0, 100);
});

let fails = 0;
for (const r of results) {
  console.log(`${r.status}  ${r.name} — ${String(r.detail).slice(0, 160)}`);
  if (r.status === 'FAIL') fails++;
}
console.log(`\nMCP PAYLOAD PASS: ${results.length - fails}/${results.length} PASS`);
process.exit(fails ? 1 : 0);
