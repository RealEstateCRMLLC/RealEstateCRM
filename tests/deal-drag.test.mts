import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEAL_DRAG_MIME,
  encodeDealDrag,
  decodeDealDrag,
  shouldMoveDeal,
  type DealDragPayload,
} from '../src/lib/deal-drag.ts';

test('codec round-trips a drag payload', () => {
  const payload: DealDragPayload = { dealId: 'deal-123', fromStage: 'LEAD' };
  assert.deepEqual(decodeDealDrag(encodeDealDrag(payload)), payload);
});

test('decode rejects malformed, empty, and hostile payloads', () => {
  assert.equal(decodeDealDrag(null), null);
  assert.equal(decodeDealDrag(''), null);
  assert.equal(decodeDealDrag('not json'), null);
  assert.equal(decodeDealDrag('{"dealId":1}'), null); // wrong type
  assert.equal(decodeDealDrag('{"dealId":""}'), null); // empty id
  assert.equal(decodeDealDrag('{"dealId":"x"}'), null); // missing fromStage
});

test('same-column drops are no-ops; cross-stage drops fire', () => {
  const payload: DealDragPayload = { dealId: 'deal-123', fromStage: 'LEAD' };
  assert.equal(shouldMoveDeal(payload, 'LEAD'), false);
  assert.equal(shouldMoveDeal(payload, 'NEGOTIATION'), true);
});

test('non-canonical target stages never fire (defense in depth)', () => {
  const payload: DealDragPayload = { dealId: 'deal-123', fromStage: 'LEAD' };
  assert.equal(shouldMoveDeal(payload, 'CLOSED'), false); // not canonical
  assert.equal(shouldMoveDeal(payload, ''), false);
});

test('MIME type is a namespaced custom type', () => {
  assert.equal(DEAL_DRAG_MIME, 'application/x-deal-drag');
});
