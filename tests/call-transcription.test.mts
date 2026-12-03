import test from 'node:test';
import assert from 'node:assert';
import { readFileSync } from 'node:fs';

// Rebuild of the lost tests/unit/call-transcription class (see HANDOFF "TEST
// SUITE LOSS INCIDENT"). Guards the voice pipeline's honesty rules: simulation
// output is explicitly labeled, missing keys fail loudly (no fabricated
// audio/transcripts), unknown providers don't silently fall back, and the
// voice API is session-gated.

const voiceSrc = readFileSync(new URL('../src/lib/voice.ts', import.meta.url), 'utf8');
const routeSrc = readFileSync(
  new URL('../src/app/api/chat/voice/route.ts', import.meta.url),
  'utf8',
);

test('SIMULATION voice output is an explicitly labeled placeholder', () => {
  const simIdx = voiceSrc.indexOf("provider === 'SIMULATION'");
  assert.ok(simIdx > 0, 'voice must handle an explicit SIMULATION provider');
  const block = voiceSrc.slice(simIdx, simIdx + 500);
  assert.ok(
    /simulated|placeholder/i.test(block),
    'simulation output must be labeled (never passed off as real audio)',
  );
});

test('missing provider keys throw — no silent fabrication', () => {
  assert.ok(
    /API key is missing[\s\S]{0,80}throw|throw[\s\S]{0,80}API key is missing/i.test(voiceSrc),
    'a missing key must throw, not produce fake output',
  );
});

test('unknown voice providers throw instead of falling back', () => {
  assert.ok(
    /Unknown Voice Provider/.test(voiceSrc) && /throw/.test(voiceSrc.slice(voiceSrc.indexOf('Unknown Voice Provider') - 200)),
    'unknown provider must fail loudly',
  );
});

test('the voice API route is session-gated', () => {
  assert.ok(/getServerSession/.test(routeSrc), 'voice route must authenticate');
  assert.ok(/401/.test(routeSrc), 'voice route must reject unauthenticated callers');
});
