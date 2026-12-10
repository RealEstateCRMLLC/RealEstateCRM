/*************************************************
 * Canonical deal stages (src/lib/deal-stages.ts)
 *
 * Single source of truth for the pipeline. Pins the stage set,
 * open/closed partition, validation, and label fallback so UI
 * boards and the stage-update action cannot drift apart again
 * (default-stage deals were once invisible on the kanban).
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEAL_STAGES,
  DEAL_STAGE_IDS,
  OPEN_STAGES,
  CLOSED_STAGES,
  isDealStage,
  weightedPipelineValue,
  stageLabel,
} from '../src/lib/deal-stages.ts';

test('stage ids are unique and in pipeline order', () => {
  assert.deepEqual(DEAL_STAGE_IDS, [
    'LEAD',
    'QUALIFICATION',
    'PROPOSAL',
    'NEGOTIATION',
    'UNDER_CONTRACT',
    'CLOSED_WON',
    'CLOSED_LOST',
  ]);
  assert.equal(new Set(DEAL_STAGE_IDS).size, DEAL_STAGE_IDS.length);
});

test('open/closed partition covers every stage exactly once', () => {
  assert.deepEqual(OPEN_STAGES.map((s) => s.id), ['LEAD', 'QUALIFICATION', 'PROPOSAL', 'NEGOTIATION', 'UNDER_CONTRACT']);
  assert.deepEqual(CLOSED_STAGES.map((s) => s.id), ['CLOSED_WON', 'CLOSED_LOST']);
  assert.equal(OPEN_STAGES.length + CLOSED_STAGES.length, DEAL_STAGES.length);
});

test('isDealStage accepts canonical ids only', () => {
  for (const id of DEAL_STAGE_IDS) assert.equal(isDealStage(id), true, id);
  assert.equal(isDealStage('lead'), false);
  assert.equal(isDealStage('CLOSED'), false);
  assert.equal(isDealStage(''), false);
  assert.equal(isDealStage(' QUALIFICATION'), false);
});

test('stageLabel resolves known labels and humanizes unknown ids', () => {
  assert.equal(stageLabel('UNDER_CONTRACT'), 'Under Contract');
  assert.equal(stageLabel('CLOSED_LOST'), 'Closed Lost');
  assert.equal(stageLabel('SOME_FUTURE_STAGE'), 'SOME FUTURE STAGE');
});

test('weighted projection clamps and rounds (stage probability settings)', () => {
  assert.equal(weightedPipelineValue(100000, 60), 60000);
  assert.equal(weightedPipelineValue(99999, 33), 32999.67 > 0 ? Math.round(99999 * 0.33) : 0);
  assert.equal(weightedPipelineValue(50000, 150), 50000);  // clamp above
  assert.equal(weightedPipelineValue(50000, -5), 0);        // clamp below
  assert.equal(weightedPipelineValue(0, 80), 0);
});