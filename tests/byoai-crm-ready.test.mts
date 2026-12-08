import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Delta rebuild of the lost tests/unit/byoai-crm-ready class (see HANDOFF
// "TEST SUITE LOSS INCIDENT"). The selection/precedence surface is already
// pinned by the tracked ai-provider-pick + byoai-chat-voice-surfaces suites —
// this covers the remaining real delta: CRM AI QUALIFICATION must resolve
// through the active provider chain and record model provenance (never a
// silent hardcoded model).

const src = readFileSync(new URL('../src/lib/ai/qualify.ts', import.meta.url), 'utf8');

test('qualification resolves through the active provider (settings > env > vault)', () => {
  assert.ok(
    /completeWithActiveProvider/.test(src) && /getActiveProvider/.test(src),
    'qualify must go through the active-provider chain, not a direct client',
  );
});

test('qualification records which model produced the score (provenance)', () => {
  assert.ok(
    /model:\s*modelUsed/.test(src),
    'the stored qualification must carry the model that scored it',
  );
});

test('no direct provider clients bypass the selection chain', () => {
  // The only provider entry points in this module are the active-provider ones.
  const clientish =
    src.match(
      /new OpenAI|openai\.chat|axios\.post\(.*api\.deepseek|fetch\(.*generativelanguage/g,
    ) || [];
  assert.deepStrictEqual(clientish, [], 'a direct provider client bypassed the chain');
});
