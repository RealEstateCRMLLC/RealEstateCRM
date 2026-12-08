/*************************************************
 * Foreclosure notice parsers (TODO: FC had 0 tests)
 *
 * MacombCountyParser is pure regex extraction over sheriff-sale
 * notices — the riskiest untested logic in the foreclosure app.
 * These tests pin its contract: full extraction, legal-description
 * fallback (needsAddressMatch), and safe defaults on garbage.
 * LLMNoticeParser's sync parse() must refuse (async-only contract);
 * its network path is not exercised here.
 *************************************************/

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MacombCountyParser } from '../apps/foreclosureworkflow/src/lib/parsers/michigan_macomb.ts';
import { LLMNoticeParser } from '../apps/foreclosureworkflow/src/lib/parsers/llm_parser.ts';

const FULL_NOTICE = `
NOTICE OF FORECLOSURE SALE
Default having been made in the conditions of a certain mortgage made by
John Smith, to ABC Mortgage Company, the property located at
12345 Main Street, Sterling Heights, MI 48310
will be sold at public auction on January 15, 2027 at the Macomb County Courthouse.
`;

test('Macomb parser extracts owner, address, city, zip, and sale date', () => {
  const parsed = new MacombCountyParser().parse(FULL_NOTICE, 'Test Intake');
  assert.equal(parsed.ownerName, 'John Smith');
  assert.ok(parsed.propertyAddress.startsWith('12345 Main Street'), `address: ${parsed.propertyAddress}`);
  assert.equal(parsed.city, 'Sterling Heights');
  assert.equal(parsed.zip, '48310');
  assert.ok(parsed.saleDate && /^2027-01-1\dT/.test(parsed.saleDate), `saleDate: ${parsed.saleDate}`);
  assert.equal(parsed.needsAddressMatch, false);
  assert.equal(parsed.source, 'Test Intake');
  assert.equal(parsed.rawNoticeText, FULL_NOTICE);
});

test('Macomb parser flags legal-description-only notices for address matching', () => {
  const notice = 'Parcel described as Lot 12, Block 3 of Pleasant Subdivision, to be sold at auction.';
  const parsed = new MacombCountyParser().parse(notice);
  assert.equal(parsed.needsAddressMatch, true);
  assert.ok(parsed.propertyAddress.includes('Lot 12'), `address: ${parsed.propertyAddress}`);
  assert.equal(parsed.ownerName, 'Unknown Owner');
});

test('Macomb parser returns safe defaults on unparseable text', () => {
  const parsed = new MacombCountyParser().parse('asdf qwer zzz no usable fields here');
  assert.equal(parsed.ownerName, 'Unknown Owner');
  assert.equal(parsed.propertyAddress, 'Unknown Address');
  assert.equal(parsed.city, '');
  assert.equal(parsed.zip, '');
  assert.equal(parsed.saleDate, undefined);
  assert.equal(parsed.needsAddressMatch, false);
});

test('Macomb parser identifies its county and parses across newlines', () => {
  const parser = new MacombCountyParser();
  assert.equal(parser.countyIdentifier, 'MI_MACOMB');
  const parsed = parser.parse('mortgage made by\nJane Doe,\nto XYZ Bank');
  assert.equal(parsed.ownerName, 'Jane Doe');
});

test('LLM parser refuses sync parse and identifies as LLM_AUTO', () => {
  const parser = new LLMNoticeParser('test-key-not-used');
  assert.equal(parser.countyIdentifier, 'LLM_AUTO');
  assert.throws(() => parser.parse('anything', 'x'), /parseAsync/);
});
