/*************************************************
 * In-memory rate limiter (src/lib/rate-limit.ts)
 *
 * Guards /api/agentcore and /api/mcp. Pins the window
 * accounting: first-hit allowance, exhaustion with a sane
 * retry-after, per-identifier isolation, window reset, and
 * fail-closed behavior for a non-positive limit.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rateLimit, getClientIp } from '../src/lib/rate-limit.ts';

test('allows up to the limit, then blocks with retry-after', () => {
  const id = 'test-basic-' + Date.now();
  const first = rateLimit({ limit: 3, windowMs: 60_000, identifier: id });
  assert.equal(first.success, true);
  assert.equal(first.remaining, 2);
  assert.equal(first.retryAfterSeconds, 0);
  assert.equal(rateLimit({ limit: 3, windowMs: 60_000, identifier: id }).remaining, 1);
  assert.equal(rateLimit({ limit: 3, windowMs: 60_000, identifier: id }).remaining, 0);
  const blocked = rateLimit({ limit: 3, windowMs: 60_000, identifier: id });
  assert.equal(blocked.success, false);
  assert.equal(blocked.remaining, 0);
  assert.ok(blocked.retryAfterSeconds > 0 && blocked.retryAfterSeconds <= 60);
});

test('identifiers are isolated', () => {
  const a = 'test-iso-a-' + Date.now();
  const b = 'test-iso-b-' + Date.now();
  rateLimit({ limit: 1, windowMs: 60_000, identifier: a });
  assert.equal(rateLimit({ limit: 1, windowMs: 60_000, identifier: a }).success, false);
  assert.equal(rateLimit({ limit: 1, windowMs: 60_000, identifier: b }).success, true);
});

test('window expiry resets the bucket', async () => {
  const id = 'test-expiry-' + Date.now();
  assert.equal(rateLimit({ limit: 1, windowMs: 5, identifier: id }).success, true);
  assert.equal(rateLimit({ limit: 1, windowMs: 5, identifier: id }).success, false);
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(rateLimit({ limit: 1, windowMs: 5, identifier: id }).success, true);
});

test('non-positive limit fails closed', () => {
  const res = rateLimit({ limit: 0, windowMs: 1000, identifier: 'test-zero-' + Date.now() });
  assert.equal(res.success, false);
  assert.equal(res.remaining, 0);
  assert.ok(res.retryAfterSeconds >= 1);
});

test('getClientIp prefers the first forwarded hop, then real-ip, then local', () => {
  const fwd = new Request('http://x', { headers: { 'x-forwarded-for': '203.0.113.9, 10.0.0.1', 'x-real-ip': '198.51.100.2' } });
  assert.equal(getClientIp(fwd), '203.0.113.9');
  const real = new Request('http://x', { headers: { 'x-real-ip': '198.51.100.2' } });
  assert.equal(getClientIp(real), '198.51.100.2');
  assert.equal(getClientIp(new Request('http://x')), 'local');
});
