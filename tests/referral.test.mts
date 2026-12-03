import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/referral class (see HANDOFF "TEST SUITE LOSS
// INCIDENT"). Referrals link partners/leads/deals/contacts across the
// business — the invariants: updates verify ownership, and creates verify
// EVERY referenced record belongs to the caller's workspace (integrity fix
// 2026-12-02: the schema has no composite cross-table workspace FKs, so the
// route must enforce consistency or a member can link foreign records).
//
// KNOWN GAP (TODO.md): PartnerPermission.canCreateReferral/canEditReferral are
// stored + shown in the partners UI but enforced nowhere — the partner-facing
// flow that would honor them does not exist yet. Do not mistake those flags
// for access control.

const src = readFileSync(new URL('../src/app/api/referrals/route.ts', import.meta.url), 'utf8');

test('referral mutations go through the workspace chokepoint', () => {
  assert.ok(src.includes('requireWorkspaceAccess'), 'referrals must use the chokepoint');
});

test('updates verify the referral belongs to the caller workspace', () => {
  assert.ok(
    /existing\.workspaceId\s*!==\s*access\.workspaceId/.test(src),
    'PATCH must 404 on cross-workspace referral ids',
  );
});

test('creates validate every referenced record against the caller workspace', () => {
  // partnerId, leadId, dealId, contactId must all be workspace-checked before
  // create — the cross-table integrity guarantee lives here (see header).
  for (const ref of ['prisma.partner', 'prisma.lead', 'prisma.deal', 'prisma.contact']) {
    assert.ok(src.includes(ref), `create must validate ${ref} ownership`);
  }
  assert.ok(
    /workspaceId:\s*access\.workspaceId\s*\},\s*select:\s*\{\s*id:\s*true/.test(src.replace(/\s+/g, ' ').replace(/workspaceId: access.workspaceId \}, select: \{ id: true \}/, 'workspaceId: access.workspaceId }, select: { id: true }')) ||
      /id,\s*workspaceId:\s*access\.workspaceId/.test(src),
    'reference lookups must bind id AND workspaceId',
  );
});

test('foreign references are rejected before any write', () => {
  const createBlock = src.slice(src.indexOf('export async function POST'));
  const checkIdx = createBlock.indexOf('Referenced record not found');
  const writeIdx = createBlock.indexOf('prisma.referral.create');
  assert.ok(checkIdx > 0 && checkIdx < writeIdx, 'the reference check must precede the create');
});
