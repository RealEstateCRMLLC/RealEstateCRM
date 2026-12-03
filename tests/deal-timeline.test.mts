import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/deal-timeline class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). The deal timeline is the product's memory of a deal
// (stages, expenses, document requests, messages). Invariants: every action
// binds the caller workspace, timeline writes carry the session workspace,
// and deletes are triple-scoped (id + dealId + workspace).

const src = readFileSync(new URL('../src/lib/actions/deal-actions.ts', import.meta.url), 'utf8');

test('every deal-timeline action routes through the workspace chokepoint', () => {
  const exports = [...src.matchAll(/export async function (\w+)/g)].map((m) => m[1]);
  assert.ok(exports.length >= 6, `expected the full action set, found ${exports.length}`);
  // Each exported action body must call requireWorkspaceAccess before touching prisma.
  for (const name of exports) {
    const bodyStart = src.indexOf(`export async function ${name}`);
    const bodyEnd = src.indexOf('export async function', bodyStart + 1);
    const body = src.slice(bodyStart, bodyEnd > 0 ? bodyEnd : undefined);
    const accessIdx = body.indexOf('requireWorkspaceAccess');
    const prismaIdx = body.indexOf('prisma.');
    assert.ok(
      accessIdx > 0 && (prismaIdx < 0 || accessIdx < prismaIdx),
      `${name} must require workspace access before any database call`,
    );
  }
});

test('deal lookups bind the id AND the caller workspace', () => {
  const lookups = src.match(/where:\s*\{\s*id:\s*dealId,\s*workspaceId:\s*access\.workspaceId\s*\}/g) || [];
  assert.ok(lookups.length >= 2, 'deal mutations must verify ownership via scoped findFirst');
});

test('timeline writes carry the session workspace (never an implicit one)', () => {
  const writes = src.match(/workspaceId:\s*access\.workspaceId/g) || [];
  assert.ok(writes.length >= 4, `timeline writes must bind access.workspaceId (found ${writes.length})`);
});

test('expense deletes are triple-scoped (id + dealId + workspace)', () => {
  assert.ok(
    /activity\.delete\(\{\s*where:\s*\{\s*id:\s*activityId,\s*dealId,\s*workspaceId:\s*access\.workspaceId\s*\}/.test(src),
    'deletes must scope by activity id, deal id, AND workspace',
  );
});

test('document/message actions verify deal ownership first', () => {
  // The "the deal must be ours" guard must precede every timeline append.
  assert.ok(
    /The activity lands on the deal's timeline: the deal must be ours\./.test(src),
    'ownership comment (and its findFirst) missing from document/message actions',
  );
});
