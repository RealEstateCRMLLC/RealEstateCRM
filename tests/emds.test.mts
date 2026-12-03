import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/emds class (see HANDOFF "TEST SUITE LOSS
// INCIDENT"). EMD = earnest money deposit on offers. Guards the offer/EMD
// data path: the schema carries the field, the wizard collects it, and the
// API never writes offers outside the caller's workspace.

const offersSrc = readFileSync(
  new URL('../src/app/api/offers/route.ts', import.meta.url),
  'utf8',
);
const wizardSrc = readFileSync(
  new URL('../src/components/workflows/wizards/offer-draft.tsx', import.meta.url),
  'utf8',
);
const schemaSrc = readFileSync(new URL('../prisma/schema.prisma', import.meta.url), 'utf8');

test('offer schema carries earnestMoney (EMD)', () => {
  const offerModel = schemaSrc.slice(schemaSrc.indexOf('model Offer'));
  assert.ok(offerModel.length > 0, 'Offer model missing from schema');
  assert.ok(
    /earnestMoney/.test(offerModel.slice(0, offerModel.indexOf('model ', 1) > 0 ? offerModel.indexOf('model ', 1) : undefined)),
    'Offer model must carry earnestMoney',
  );
});

test('offer-draft wizard collects the EMD field', () => {
  assert.ok(
    /earnestMoney/.test(wizardSrc) && /[Ee]arnest money/.test(wizardSrc),
    'offer-draft wizard must expose an earnest-money input',
  );
});

test('offers API binds every read and write to the caller workspace', () => {
  assert.ok(offersSrc.includes('requireWorkspaceAccess'), 'offers API must use the workspace chokepoint');
  // Creates and lists scope through the chokepoint's workspaceId.
  assert.ok(
    /workspaceId:\s*access\.workspaceId/.test(offersSrc),
    'offers writes must set workspaceId from the session-derived access',
  );
  // Mutations by id must verify ownership first (the IDOR class).
  assert.ok(
    /existing\.workspaceId\s*!==\s*access\.workspaceId/.test(offersSrc),
    'offer mutations must verify existing.workspaceId before writing',
  );
});

test('EMD updates flow through the ownership-checked mutation path', () => {
  // The PATCH that carries earnestMoney must be behind the ownership check —
  // i.e. the earnestMoney field appears after the workspace guard in the file.
  const guardIdx = offersSrc.indexOf('existing.workspaceId !== access.workspaceId');
  const emdIdx = offersSrc.indexOf('earnestMoney !== undefined');
  assert.ok(guardIdx > 0 && emdIdx > guardIdx, 'EMD PATCH must sit behind the ownership guard');
});
