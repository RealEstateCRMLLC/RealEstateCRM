import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/duplicate-guard suite (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). Guards the duplicate-handling rules where they
// actually live: CSV imports dedup on email/phone, the sync queue is
// leadId-idempotent, the data-quality surface is workspace-scoped, and
// POST /api/leads permissiveness is DELIBERATE (webhooks/imports rely on it —
// see docs/OWNER_DECISIONS.md; changing it is an owner decision, and this pin
// must be updated consciously when it happens).

const importsSrc = readFileSync(new URL('../src/lib/actions/imports.ts', import.meta.url), 'utf8');
const syncSrc = readFileSync(new URL('../src/lib/integrations/sync-queue.ts', import.meta.url), 'utf8');
const dqSrc = readFileSync(new URL('../src/app/api/data-quality/route.ts', import.meta.url), 'utf8');
const leadsSrc = readFileSync(new URL('../src/app/api/leads/route.ts', import.meta.url), 'utf8');

test('CSV imports dedup on email or phone before creating contacts', () => {
  assert.ok(
    /existingContact[\s\S]{0,400}email[\s\S]{0,200}phone/.test(importsSrc),
    'import must look for an existing contact by email or phone',
  );
  // Blank rows are skipped, never created as ghost contacts.
  assert.ok(
    /!row\.firstName\s*&&\s*!row\.lastName\s*&&\s*!row\.email\s*&&\s*!row\.phone/.test(importsSrc),
    'blank-row guard missing',
  );
});

test('sync queue is leadId-idempotent (duplicates counted, never re-queued)', () => {
  assert.ok(
    /existing\s*=\s*store\.items\.find\(\(i\)\s*=>\s*i\.leadId\s*===\s*lead\.leadId\)/.test(syncSrc),
    'queue must dedup by leadId',
  );
  assert.ok(
    /duplicates/.test(syncSrc),
    'queue must report a duplicates count (honesty about what it skipped)',
  );
});

test('data-quality duplicate detection is workspace-scoped', () => {
  assert.ok(dqSrc.includes('requireWorkspaceAccess'), 'data-quality must use the chokepoint');
});

test('POST /api/leads permissiveness is deliberate (pin — see OWNER_DECISIONS)', () => {
  // Current behavior: no hard duplicate rejection — webhook/import flows
  // depend on permissive creation. If the owner rules for 409-on-email-match
  // or merge, UPDATE THIS TEST consciously alongside the change.
  assert.ok(
    !/409/.test(leadsSrc) && !/duplicate/i.test(leadsSrc),
    'leads POST now enforces duplicates — if intentional, update this pin and OWNER_DECISIONS',
  );
});
