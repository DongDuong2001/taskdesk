import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LimitBook, resetsIn } from './fallback.ts';

test('resetsIn caps huge durations below 32-bit timer overflow', () => {
  const ms = resetsIn('Try again in 9999 days');
  assert.equal(ms, 7 * 86_400_000);
});

test('LimitBook.until evicts expired entries', () => {
  const book = new LimitBook();
  book.mark('alice', 'claude', 1000);
  assert.equal(book.until('alice', 'claude', 500), 1000);
  assert.equal(book.until('alice', 'claude', 1000), null);
});
