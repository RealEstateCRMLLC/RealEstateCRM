import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SNOOZE_PRESETS,
  isSnoozePreset,
  snoozeDueDate,
} from '../src/lib/task-snooze.ts';

const ANCHOR = new Date(2026, 11, 9, 14, 30, 0, 0); // Dec 9 2026, 2:30 PM local

test('later-today is +4 hours, preserving the same calendar day when possible', () => {
  const result = snoozeDueDate('later-today', ANCHOR);
  assert.equal(result.getTime() - ANCHOR.getTime(), 4 * 60 * 60 * 1000);
});

test('tomorrow is 9:00 AM the next calendar day', () => {
  const result = snoozeDueDate('tomorrow', ANCHOR);
  assert.equal(result.getFullYear(), 2026);
  assert.equal(result.getMonth(), 11);
  assert.equal(result.getDate(), 10);
  assert.equal(result.getHours(), 9);
  assert.equal(result.getMinutes(), 0);
});

test('next-week is 9:00 AM seven calendar days out', () => {
  const result = snoozeDueDate('next-week', ANCHOR);
  assert.equal(result.getDate(), 16);
  assert.equal(result.getHours(), 9);
});

test('month/year boundaries roll correctly', () => {
  const endOfYear = new Date(2026, 11, 31, 23, 0, 0, 0);
  const result = snoozeDueDate('tomorrow', endOfYear);
  assert.equal(result.getFullYear(), 2027);
  assert.equal(result.getMonth(), 0);
  assert.equal(result.getDate(), 1);
  assert.equal(result.getHours(), 9);
});

test('anchor is never mutated', () => {
  const before = ANCHOR.getTime();
  snoozeDueDate('next-week', ANCHOR);
  assert.equal(ANCHOR.getTime(), before);
});

test('preset registry stays consistent', () => {
  assert.equal(SNOOZE_PRESETS.length, 3);
  for (const p of SNOOZE_PRESETS) assert.equal(isSnoozePreset(p.id), true);
  assert.equal(isSnoozePreset('bogus'), false);
  assert.equal(isSnoozePreset(''), false);
});
