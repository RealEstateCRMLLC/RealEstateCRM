import test from 'node:test';
import assert from 'node:assert';
import { readFileSync, readdirSync } from 'node:fs';

// Rebuild of the lost tests/unit/tenancy-guard suite (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). Grounded in the real workspace-isolation convention:
// `requireWorkspaceAccess(session)` from src/lib/workspace-access.ts is the
// chokepoint — every action module and export surface must bind the caller
// workspace through it, never through request-supplied IDs.

const accessSrc = readFileSync(new URL('../src/lib/workspace-access.ts', import.meta.url), 'utf8');

test('workspace-access derives the workspace from the session (chokepoint exists)', () => {
  assert.ok(
    /export\s+(async\s+)?function\s+requireWorkspaceAccess/.test(accessSrc),
    'requireWorkspaceAccess must be exported',
  );
  assert.ok(
    /session/i.test(accessSrc),
    'requireWorkspaceAccess must take the session as its trust source',
  );
  assert.ok(
    /workspaceId/.test(accessSrc),
    'requireWorkspaceAccess must return the workspaceId used by callers',
  );
});

test('every server-action module routes workspace access through the chokepoint', () => {
  const dir = new URL('../src/lib/actions/', import.meta.url);
  const files = readdirSync(dir).filter((f) => f.endsWith('.ts'));
  assert.ok(files.length > 0, 'src/lib/actions must exist');
  // Narrow allowlist: workspace CREATION is the bootstrap action — there is no
  // existing workspace to scope to (the founder becomes OWNER of the new one).
  // Everything else that touches prisma must bind through the chokepoint.
  const bootstrap = new Set(['create-workspace.ts']);
  const offenders = [];
  for (const f of files) {
    if (bootstrap.has(f)) continue;
    const src = readFileSync(new URL(`../src/lib/actions/${f}`, import.meta.url), 'utf8');
    // Only modules that touch the database need the chokepoint.
    if (src.includes('prisma.') && !src.includes('requireWorkspaceAccess')) {
      offenders.push(f);
    }
  }
  assert.deepStrictEqual(
    offenders,
    [],
    `action modules touching prisma without requireWorkspaceAccess: ${offenders.join(', ')}`,
  );
});

test('/api/export binds the caller workspace and uses a column whitelist', () => {
  const exportSrc = readFileSync(
    new URL('../src/app/api/export/route.ts', import.meta.url),
    'utf8',
  );
  assert.ok(
    exportSrc.includes('requireWorkspaceAccess'),
    'export route must require workspace access',
  );
  // Column whitelists (v0.67.x class): exports select known columns, never '*'.
  assert.ok(!/select:\s*true/.test(exportSrc), 'export must not select all columns');
  assert.ok(/COLUMNS/.test(exportSrc), 'export must go through explicit column whitelists');
});
