import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import type http from 'node:http';
import { originAllowed, readBody, requestHost } from './router.ts';

test('requestHost normalizes case and rejects userinfo or whitespace', () => {
  const mk = (host: string) => ({ headers: { host }, socket: {} }) as unknown as http.IncomingMessage;
  assert.equal(requestHost(mk('LOCALHOST:5270')), 'localhost');
  assert.equal(requestHost(mk('evil.com@localhost:5270')), '');
  assert.equal(requestHost(mk('localhost bad:5270')), '');
});

test('originAllowed matches public hosts case-insensitively', () => {
  assert.equal(originAllowed('https://App.Example.com', ['App.Example.com'], null), true);
  assert.equal(originAllowed('https://evil.com', ['App.Example.com'], null), false);
});

test('readBody rejects non-object JSON values and enforces byte limit', async () => {
  const fromStr = (s: string) => Readable.from([Buffer.from(s)]) as unknown as http.IncomingMessage;
  await assert.rejects(() => readBody(fromStr('null')), /Expected a JSON object/);
  await assert.rejects(() => readBody(fromStr('[1, 2]')), /Expected a JSON object/);
  await assert.rejects(() => readBody(fromStr('{"a":"123456"}'), 5), /too large/);
  assert.deepEqual(await readBody(fromStr('{"ok":true}')), { ok: true });
});
