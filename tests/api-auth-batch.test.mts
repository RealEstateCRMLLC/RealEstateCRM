/*************************************************
 * Internal data APIs require a workspace session (v0.67.29)
 *
 * An external probe found the flagship answering anonymously on a
 * batch of data routes the earlier passes never swept: scoring
 * (lead names), gamification (staff emails), reporting, audit,
 * voice-settings (API keys!), offers/partners/referrals CRUD,
 * uploads (S3 presigning), search-alerts, partner-permissions,
 * folder-detection (server paths + fs scans), data-quality,
 * objections, websites list, client-portal list/create. Every
 * handler in these files must resolve the session access first.
 * Public-by-design exceptions ( NOT in this list ): listings GET,
 * idx, syndication (anonymized), avatar catalog,
 * websites?slug (published sites), client-portal?token, version (v0.67.143
 * deploy-verification endpoint — see tests/api-version.test.mts for its pins).
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

const GATED = [
  'scoring', 'gamification', 'reporting', 'data-quality', 'folder-detection',
  'audit', 'voice-settings', 'objections', 'offers', 'partners', 'referrals',
  'uploads', 'search-alerts', 'partner-permissions', 'websites', 'client-portal',
  // v0.67.35: full anonymous CRUD (incl. contact PII via stakeholders)
  // hiding behind a 400-on-missing-dealId response.
  'deal-requirements', 'deal-stakeholders',
  // v0.67.36: sold-comp data + voice utility answered anonymously.
  'mls/historical', 'voice/accent-morphing',
  // v0.67.37: anonymous lead injection + template (arbitrary HTML) writes.
  'lead-gen/social', 'websites/templates',
];

test('/api/avatar gates session creation (spends provider keys); catalog GET stays public', () => {
  const src = readFileSync(join(root, 'src/app/api/avatar/route.ts'), 'utf8');
  assert.match(src, /requireWorkspaceAccess/, 'avatar POST must resolve workspace access');
});

test('/api/property-data requires workspace access (provider quota)', () => {
  const src = readFileSync(join(root, 'src/app/api/property-data/route.ts'), 'utf8');
  assert.match(src, /requireWorkspaceAccess/, 'property-data must resolve workspace access');
});

test('/api/skip-trace scopes lead lookups and contact writes to the caller workspace', () => {
  const src = readFileSync(join(root, 'src/app/api/skip-trace/route.ts'), 'utf8');
  assert.match(src, /requireWorkspaceAccess/);
  assert.ok(!src.includes('lead.findUnique({\n        where: { id: leadId }'), 'bare-id lead lookup must not return');
  const scoped = (src.match(/id: leadId, workspaceId: access\.workspaceId/g) || []).length;
  assert.ok(scoped >= 2, `expected both lead lookups workspace-scoped, got ${scoped}`);
});

test('/api/canva requires workspace access in every handler (brand kits are workspace data)', () => {
  const src = readFileSync(join(root, 'src/app/api/canva/route.ts'), 'utf8');
  const handlers = (src.match(/export async function (GET|POST|PUT|PATCH|DELETE)/g) || []).length;
  const guards = (src.match(/await requireAccess\(\)/g) || []).length;
  assert.ok(handlers > 0 && guards >= handlers, `canva: ${handlers} handlers, ${guards} guards`);
});

test('/api/listings keeps its public GET feed but gates writes to the caller workspace', () => {
  const src = readFileSync(join(root, 'src/app/api/listings/route.ts'), 'utf8');
  const guards = (src.match(/await requireAccess\(\)/g) || []).length;
  assert.equal(guards, 2, 'POST and PATCH must both resolve workspace access');
  assert.match(src, /where: \{ id, workspaceId: access\.workspaceId \}/, 'PATCH must scope by workspace');
});

test('/api/cron/mls-scrub requires the cron secret (fail-closed in production)', () => {
  const src = readFileSync(join(root, 'src/app/api/cron/mls-scrub/route.ts'), 'utf8');
  assert.match(src, /CRON_SECRET/, 'cron scrub must check CRON_SECRET');
  assert.match(src, /status: 503/, 'unset secret in production must disable the job');
  assert.match(src, /status: 401/, 'mismatched secret must be refused');
});

for (const route of GATED) {
  test(`/api/${route} requires workspace access in every handler`, () => {
    const src = readFileSync(join(root, `src/app/api/${route}/route.ts`), 'utf8');
    assert.match(src, /requireWorkspaceAccess/, 'route must resolve workspace access');
    const handlers = (src.match(/export async function (GET|POST|PUT|PATCH|DELETE)/g) || []).length;
    // requireBroker() is the role-gated superset guard (it resolves workspace
    // access AND requires BROKER+ for writes); count both so stronger gating
    // never trips the every-handler-must-guard net. (2026-12-08 partner
    // enforcement wiring.)
    const guards = (src.match(/await require(Access|Broker)\(\)/g) || []).length;
    assert.ok(handlers > 0, 'expected at least one handler');
    // Every handler must guard (the public branches in websites
    // ?slug and client-portal ?token sit before the guard inside the
    // same GET handler, so the count is still one guard per handler).
    assert.ok(guards >= handlers,
      `${route}: ${handlers} handlers but only ${guards} guard calls`);
  });
}
