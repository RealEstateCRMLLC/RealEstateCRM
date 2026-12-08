import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';

// Rebuild of the lost tests/unit/realestatecrm-security suite (see HANDOFF
// "TEST SUITE LOSS INCIDENT"). Guards the IDOR class found live on
// 2026-12-02: two /api/leads/[id]/* routes updated/read leads by bare id with
// no workspace scope. Rule: any route doing bare `where: { id }` mutations
// must prove scoping (workspaceId in the same file), and every dynamic-id
// route must authenticate.

const apiRoot = fileURLToPath(new URL('../src/app/api/', import.meta.url));

function walk(dir: string): string[] {
  const out: string[] = [];
  for (const entry of readdirSync(dir)) {
    const p = join(dir, entry);
    if (statSync(p).isDirectory()) out.push(...walk(p));
    else if (entry === 'route.ts') out.push(p);
  }
  return out;
}

const routes = walk(apiRoot);

test('the two fixed IDOR routes stay scoped (regression pins)', () => {
  const readSrc = readFileSync(join(apiRoot, 'leads/[id]/read/route.ts'), 'utf8');
  assert.ok(
    readSrc.includes('updateMany') && readSrc.includes('workspaceId: access.workspaceId'),
    'leads/[id]/read must scope its update to the caller workspace',
  );
  assert.ok(
    !/lead\.update\(\{\s*where:\s*\{\s*id\s*\}/.test(readSrc),
    'blind update by id regressed',
  );

  const qualSrc = readFileSync(join(apiRoot, 'leads/[id]/qualify/route.ts'), 'utf8');
  assert.ok(
    qualSrc.includes('workspaceId: access.workspaceId'),
    'leads/[id]/qualify must scope the lead lookup to the caller workspace',
  );
});

test('every bare where:{id} mutation file proves workspace scoping', () => {
  const offenders: string[] = [];
  for (const route of routes) {
    const src = readFileSync(route, 'utf8');
    const mutatesById = /\.(update|delete)\(\{\s*where:\s*\{\s*id\s*\}/.test(src);
    if (mutatesById && !src.includes('workspaceId')) {
      offenders.push(route.slice(apiRoot.length));
    }
  }
  assert.deepStrictEqual(
    offenders,
    [],
    `routes mutating by bare id with no workspace scoping: ${offenders.join(', ')}`,
  );
});

test('every dynamic-id route authenticates', () => {
  const offenders: string[] = [];
  for (const route of routes) {
    if (!route.includes('[id]')) continue;
    const src = readFileSync(route, 'utf8');
    const authed =
      src.includes('getServerSession') ||
      src.includes('requireWorkspaceAccess') ||
      src.includes('requireCron') ||
      src.includes('requireMcpAuth') ||
      src.includes('token');
    if (!authed) offenders.push(route.slice(apiRoot.length));
  }
  assert.deepStrictEqual(offenders, [], `unauthenticated [id] routes: ${offenders.join(', ')}`);
});
