import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseEarly, parsePick } from './modelroute.ts';

test('parsePick and parseEarly extract the trailing JSON object when prose contains braces', () => {
  const pick = parsePick('Note: {example} in prose\n{"model":"fast","reason":"simple lookup"}');
  assert.equal(pick.model, 'sonnet');
  assert.equal(pick.reason, 'simple lookup');

  const early = parseEarly('Checking {foo} first\n{"model":"strong","reason":"needs refactor"}');
  assert.equal(early.up, true);
  assert.equal(early.reason, 'needs refactor');
});
