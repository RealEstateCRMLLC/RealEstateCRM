/*************************************************
 * CSV export builder (src/lib/csv-export.ts)
 *
 * Shared by /api/export (Lofty CSV acceptance flow) and browser
 * exporters. Pins RFC-4180 escaping and the spreadsheet
 * formula-injection guard, including the leading-whitespace
 * bypass several importers would otherwise evaluate.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sanitizeCsvValue, escapeCsvCell, objectsToCsv } from '../src/lib/csv-export.ts';

test('escapeCsvCell quotes commas, quotes, and newlines per RFC-4180', () => {
  assert.equal(escapeCsvCell('plain'), 'plain');
  assert.equal(escapeCsvCell('a,b'), '"a,b"');
  assert.equal(escapeCsvCell('say "hi"'), '"say ""hi"""');
  assert.equal(escapeCsvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(escapeCsvCell(42), '42');
  assert.equal(escapeCsvCell(null), '');
  assert.equal(escapeCsvCell(undefined), '');
});

test('sanitizeCsvValue neutralizes formula triggers but spares phones and negatives', () => {
  assert.equal(sanitizeCsvValue('=SUM(A1:A9)'), "'=SUM(A1:A9)");
  assert.equal(sanitizeCsvValue('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(sanitizeCsvValue('+HYPERLINK("x")'), "'+HYPERLINK(\"x\")");
  assert.equal(sanitizeCsvValue('-IMPORTXML("x")'), "'-IMPORTXML(\"x\")");
  // E.164 phones and negative numbers are data, not formulas.
  assert.equal(sanitizeCsvValue('+15865550100'), '+15865550100');
  assert.equal(sanitizeCsvValue('-500.25'), '-500.25');
  assert.equal(sanitizeCsvValue('hello'), 'hello');
});

test('sanitizeCsvValue guards formulas hidden behind leading whitespace', () => {
  assert.equal(sanitizeCsvValue('  =SUM(A1)'), "'  =SUM(A1)");
  assert.equal(sanitizeCsvValue('\t@SUM(A1)'), "'\t@SUM(A1)");
  // Leading whitespace alone is not a formula.
  assert.equal(sanitizeCsvValue('  indented text'), '  indented text');
});

test('sanitizeCsvValue serializes Dates and objects', () => {
  const d = new Date('2026-01-15T10:00:00.000Z');
  assert.equal(sanitizeCsvValue(d), '2026-01-15T10:00:00.000Z');
  assert.equal(sanitizeCsvValue({ a: 1 }), '{"a":1}');
});

test('objectsToCsv emits headers, rows, and CRLF endings', () => {
  const csv = objectsToCsv(
    [
      { name: 'Doe, John', phone: '+15865550100' },
      { name: 'Smith', phone: '' },
    ],
    ['name', 'phone'],
  );
  assert.equal(csv, 'name,phone\r\n"Doe, John",+15865550100\r\nSmith,\r\n');
});

test('objectsToCsv keeps explicit columns for empty row sets', () => {
  assert.equal(objectsToCsv([], ['a', 'b']), 'a,b\r\n');
  assert.equal(objectsToCsv([]), '');
});

test('objectsToCsv escapes formula cells inside rows', () => {
  const csv = objectsToCsv([{ note: '=SUM(A1)' }]);
  assert.equal(csv, "note\r\n'=SUM(A1)\r\n");
});
