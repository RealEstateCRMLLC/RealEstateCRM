/*************************************************
 * RBAC matrix + hierarchy (src/lib/permissions.ts)
 *
 * The team API validates invite/role-change payloads with
 * `role in ROLE_HIERARCHY`, and TeamSettings builds its dropdown
 * from the same spellings. A one-letter drift (OFFER_MANAGER vs
 * the canonical OFFICE_MANAGER) made office-manager invites fail
 * live with 400 "Invalid role". These tests pin every canonical
 * role string to the hierarchy/matrix and lock the dead second
 * RBAC module (src/lib/roles.ts, divergent values) out.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  AppRole,
  ROLE_HIERARCHY,
  PERMISSION_MATRIX,
  hasPermission,
  isAtLeastRole,
} from '../src/lib/permissions.ts';

const CANONICAL_ROLES = [
  'OWNER',
  'BROKER',
  'ASSOCIATE_BROKER',
  'REALTOR_AGENT',
  'AGENT',
  'OFFICE_MANAGER',
  'ADMIN',
];

test('every canonical role string is valid for hierarchy and matrix lookups', () => {
  for (const role of CANONICAL_ROLES) {
    assert.ok(role in ROLE_HIERARCHY, `${role} missing from ROLE_HIERARCHY (team API would 400)`);
    assert.ok(role in PERMISSION_MATRIX, `${role} missing from PERMISSION_MATRIX`);
    assert.equal(typeof ROLE_HIERARCHY[role as AppRole], 'number');
  }
  // The enum member name and its stored value must agree.
  assert.equal(AppRole.OFFICE_MANAGER, 'OFFICE_MANAGER');
});

test('OWNER holds every permission; agents hold none of the privileged ones', () => {
  const all = PERMISSION_MATRIX[AppRole.OWNER];
  assert.equal(all.length, 12);
  for (const perm of all) {
    assert.equal(hasPermission('OWNER', perm), true, `OWNER should hold ${perm}`);
  }
  for (const agentRole of ['REALTOR_AGENT', 'AGENT', 'OFFICE_MANAGER']) {
    assert.equal(hasPermission(agentRole, 'view:leads'), true);
    assert.equal(hasPermission(agentRole, 'manage:users'), false, `${agentRole} must not manage users`);
    assert.equal(hasPermission(agentRole, 'delete:records'), false);
    assert.equal(hasPermission(agentRole, 'view:financials'), false);
    assert.equal(hasPermission(agentRole, 'audit:logs'), false);
  }
  assert.equal(hasPermission('BROKER', 'approve:offers'), true);
  assert.equal(hasPermission('ADMIN', 'manage:users'), true);
});

test('hasPermission is case-insensitive and fails closed', () => {
  assert.equal(hasPermission('broker', 'approve:listings'), true);
  assert.equal(hasPermission(null, 'view:leads'), false);
  assert.equal(hasPermission(undefined, 'view:leads'), false);
  assert.equal(hasPermission('', 'view:leads'), false);
  assert.equal(hasPermission('SUPERUSER', 'view:leads'), false);
  assert.equal(hasPermission('OFFER_MANAGER', 'view:leads'), false);
});

test('hierarchy ordering matches the documented ranks', () => {
  assert.equal(isAtLeastRole('OWNER', AppRole.BROKER), true);
  assert.equal(isAtLeastRole('BROKER', AppRole.ASSOCIATE_BROKER), true);
  assert.equal(isAtLeastRole('REALTOR_AGENT', AppRole.BROKER), false);
  assert.equal(isAtLeastRole('OFFICE_MANAGER', AppRole.REALTOR_AGENT), false);
  assert.equal(isAtLeastRole('REALTOR_AGENT', AppRole.OFFICE_MANAGER), true);
  assert.equal(isAtLeastRole(null, AppRole.AGENT), false);
  assert.equal(isAtLeastRole('bogus', AppRole.AGENT), false);
});

test('the divergent duplicate RBAC module stays removed', () => {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..');
  assert.equal(existsSync(join(root, 'src/lib/roles.ts')), false, 'src/lib/roles.ts must not return');
  // TeamSettings must use the canonical spelling for labels and ranks.
  const team = readFileSync(join(root, 'src/components/settings/TeamSettings.tsx'), 'utf8');
  assert.ok(team.includes("OFFICE_MANAGER: 'Office Manager'"));
  assert.ok(!team.includes('OFFER_MANAGER'));
  const permissions = readFileSync(join(root, 'src/lib/permissions.ts'), 'utf8');
  assert.ok(!permissions.includes('OFFER_MANAGER'));
  // The one live consumer of the old module (workspace role gates) must
  // stay on the canonical matrix too.
  const workspaceAccess = readFileSync(join(root, 'src/lib/workspace-access.ts'), 'utf8');
  assert.ok(!workspaceAccess.includes("from './roles'"), 'workspace-access must not import the removed roles module');
  assert.ok(workspaceAccess.includes('isAtLeastRole(access.workspaceRole, requiredRole)'));
});
