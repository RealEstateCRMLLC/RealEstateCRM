import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/landing-forms class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). Landing/lead-magnet forms (trust pages, agent websites)
// funnel into POST /api/leads/external — the one intentional unauthenticated
// write surface. Invariants: the funnel links are intact, the endpoint
// validates, rate-limits (fix 2026-12-02), and never echoes internals.

const extSrc = readFileSync(
  new URL('../src/app/api/leads/external/route.ts', import.meta.url),
  'utf8',
);
const leadMagnetSrc = readFileSync(
  new URL('../src/components/trust/LeadMagnetForm.tsx', import.meta.url),
  'utf8',
);
const trustLeadSrc = readFileSync(
  new URL('../src/components/trust/TrustLeadForm.tsx', import.meta.url),
  'utf8',
);

test('landing/lead-magnet forms funnel into the external lead endpoint', () => {
  for (const [name, src] of [['LeadMagnetForm', leadMagnetSrc], ['TrustLeadForm', trustLeadSrc]]) {
    assert.ok(src.includes('/api/leads/external'), `${name} must post to /api/leads/external`);
  }
});

test('external lead endpoint validates required input', () => {
  assert.ok(
    /!name\s*\|\|\s*!email/.test(extSrc) && /400/.test(extSrc),
    'name+email are required (400 otherwise)',
  );
});

test('external lead endpoint is rate-limited per IP', () => {
  assert.ok(
    /rateLimit\(/.test(extSrc) && /getClientIp/.test(extSrc),
    'the public write surface must be rate-limited',
  );
  assert.ok(/429/.test(extSrc), 'over-limit submissions must 429');
});

test('external lead endpoint never echoes internals to anonymous callers', () => {
  assert.ok(
    !/err\.message/.test(extSrc),
    'error details must not leak into public responses',
  );
  // And the success response carries only what the caller needs.
  assert.ok(
    /leadId:\s*lead\.id/.test(extSrc) && !/workspaceId:\s*workspace/.test(extSrc.split('NextResponse.json({ success: true')[1] || ''),
    'success payloads must not include workspace internals',
  );
});
