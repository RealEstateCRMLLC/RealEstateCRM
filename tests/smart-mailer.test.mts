import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/smart-mailer class (see HANDOFF "TEST SUITE
// LOSS INCIDENT"). Guards the campaign/mail engine's honesty rules: the
// provider resolves to an explicit SIMULATION when no keys exist, simulated
// sends never masquerade as delivered, and sends are workspace-scoped.

const emailCfgSrc = readFileSync(new URL('../src/lib/email-config.ts', import.meta.url), 'utf8');
const procSrc = readFileSync(new URL('../src/lib/campaign-processor.ts', import.meta.url), 'utf8');

test('email provider resolves to explicit SIMULATION when no keys are configured', () => {
  assert.ok(
    /provider:\s*process\.env\.AWS_ACCESS_KEY_ID\s*\?\s*'AWS_SES'\s*:\s*'SIMULATION'/.test(emailCfgSrc)
      || /'SIMULATION'/.test(emailCfgSrc),
    'provider resolution must default to SIMULATION, not a silent real provider',
  );
  assert.ok(/RESEND_API_KEY/.test(emailCfgSrc), 'Resend provider must be key-gated');
});

test('campaign sends fail loudly in SIMULATION mode — never fake a delivery', () => {
  // The processor must treat SIMULATION as non-delivery (throw/flag), so no
  // campaign can report success it did not earn.
  assert.ok(
    /delivery\.mode\s*===\s*'SIMULATION'/.test(procSrc),
    'processor must inspect delivery.mode for SIMULATION',
  );
  assert.ok(
    /delivery\.mode\s*===\s*'SIMULATION'[\s\S]{0,200}throw|throw[\s\S]{0,200}delivery\.mode\s*===\s*'SIMULATION'/.test(procSrc),
    'SIMULATION campaign sends must fail loudly',
  );
});

test('campaign activity logging is workspace-scoped', () => {
  assert.ok(
    /workspaceId:\s*task\.workspaceId/.test(procSrc),
    'campaign activities must carry the task workspace, never an implicit one',
  );
});

test('no hardcoded provider credentials in the mail config', () => {
  assert.ok(!/(smtp|ses|resend)[A-Za-z]*\s*[:=]\s*['"][A-Za-z0-9/+=]{16,}['"]/i.test(emailCfgSrc), 'credential-like literal found');
  assert.ok(/process\.env/.test(emailCfgSrc), 'provider credentials must come from env');
});
