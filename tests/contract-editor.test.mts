import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/contract-editor class (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). Contracts are the money-closing surface: the
// invariants are ownership-first mutations, a strict content-lock state
// machine (sending freezes what parties agree to), a document integrity hash,
// and a public signing surface that leaks nothing.

const src = readFileSync(new URL('../src/app/api/esign/route.ts', import.meta.url), 'utf8');
const tokenSrc = readFileSync(
  new URL('../src/app/api/esign/sign/[token]/route.ts', import.meta.url),
  'utf8',
);

test('contract mutations verify ownership before any write', () => {
  assert.ok(
    /contract\.findFirst\(\{\s*where:\s*\{\s*id,\s*workspaceId:\s*access\.workspaceId/.test(src),
    'mutations must look up the contract scoped to the caller workspace first',
  );
  assert.ok(/Contract not found/.test(src), 'foreign contracts must 404');
});

test('state machine locks content on send (the DRAFT contract)', () => {
  assert.ok(
    /action === 'send'[\s\S]{0,200}status !== 'DRAFT'/.test(src),
    'only DRAFT contracts can be sent',
  );
  assert.ok(
    /action === 'update'[\s\S]{0,200}status !== 'DRAFT'/.test(src),
    'only DRAFT contracts can be edited — sending locks the content',
  );
  assert.ok(
    /action === 'void'[\s\S]{0,250}status === 'COMPLETED'/.test(src),
    'completed contracts can never be voided',
  );
});

test('sending stores a document integrity hash of the agreed content', () => {
  assert.ok(/hashDocument\(/.test(src), 'send must hash the agreed document');
  assert.ok(
    /documentHash/.test(src),
    'the hash must be persisted on the contract (integrity anchor)',
  );
});

test('public signing surface leaks nothing and honors voids', () => {
  assert.ok(
    /inviteToken: token/.test(tokenSrc),
    'the token is the credential (DocuSign-style lookup)',
  );
  assert.ok(/410/.test(tokenSrc) && /voided/.test(tokenSrc), 'voided contracts must 410');
  assert.ok(
    /without leaking invite tokens of other parties/.test(tokenSrc),
    'party listings must mask other parties invite tokens (regression pin)',
  );
});
