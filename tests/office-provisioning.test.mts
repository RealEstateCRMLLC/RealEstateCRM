import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/office-provisioning class (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). "Office provisioning" = workspace creation and its
// OWNER membership. Invariants: auth required, the founder becomes OWNER in
// the SAME transaction as the workspace, name is required, and error copy
// talks about workspaces (not leftover "segment" wording from the old era —
// fixed 2026-12-02).

const src = readFileSync(
  new URL('../src/lib/actions/create-workspace.ts', import.meta.url),
  'utf8',
);

test('workspace creation requires an authenticated user', () => {
  assert.ok(/getServerSession/.test(src), 'must authenticate');
  assert.ok(/Not authenticated/.test(src), 'must refuse anonymous callers');
});

test('founder becomes OWNER in the workspace create (atomic membership)', () => {
  assert.ok(
    /members:\s*\{\s*create:\s*\{\s*userId:\s*session\.user\.id,\s*role:\s*'OWNER'/.test(src),
    'membership must be created with the workspace, role OWNER',
  );
});

test('name is required and the copy says workspace (not the old "segment" era)', () => {
  assert.ok(
    /Workspace name is required\./.test(src),
    'missing-name error must demand a workspace name',
  );
  assert.ok(
    !/[Ss]egment/.test(src),
    'leftover "segment" copy resurfaced — this action manages workspaces',
  );
});

test('success returns the workspace id for downstream provisioning', () => {
  assert.ok(
    /workspaceId:\s*workspace\.id/.test(src),
    'callers need the new workspace id to continue onboarding',
  );
});
