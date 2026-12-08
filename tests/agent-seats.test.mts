import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { getAgentSeat, listAgentSeatSlugs } from '../src/lib/agent-seats.ts';

// Regression for the 2026-12-02 route-manifest audit find: agent-seat pages
// rendered their bodies fine but shipped "Page Not Found" as the document
// title because generateMetadata only consulted the LandingPage table.

test('every registered seat resolves with complete identity fields', () => {
  const slugs = listAgentSeatSlugs();
  assert.ok(slugs.length >= 3, 'the three known seats must be registered');
  for (const slug of slugs) {
    const seat = getAgentSeat(slug);
    assert.ok(seat, `${slug} must resolve`);
    assert.ok(seat.name.length > 0, `${slug} needs a name`);
    assert.ok(seat.email.includes('@'), `${slug} needs a real email`);
    assert.ok(/\d{3}-\d{3}-\d{4}/.test(seat.phone), `${slug} needs a US phone`);
    assert.ok(seat.role.length > 0, `${slug} needs a role`);
  }
});

test('unknown slugs resolve to null (page falls through to LandingPage lookup)', () => {
  assert.equal(getAgentSeat('agent-nobody'), null);
  assert.equal(getAgentSeat(''), null);
});

test('generateMetadata consults the seat registry before the LandingPage table', () => {
  const pageSrc: string = readFileSync(
    new URL('../src/app/(portal)/site/[slug]/page.tsx', import.meta.url),
    'utf8',
  );
  const metaSrc = pageSrc.slice(0, pageSrc.indexOf('export default'));
  assert.ok(
    metaSrc.includes('getAgentSeat'),
    'generateMetadata must use getAgentSeat — otherwise agent pages ship "Page Not Found" titles again',
  );
  assert.ok(
    metaSrc.indexOf('getAgentSeat') < metaSrc.indexOf('landingPage.findUnique'),
    'the seat check must run BEFORE the LandingPage lookup',
  );
});
