// A request body that is not a JSON object is the caller's mistake: answered with 400, never 500.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Readable } from 'node:stream';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { failed, readBody } from './routes/router.ts';

const read = (raw: string) => readBody(Readable.from([raw]) as unknown as http.IncomingMessage);
/** The status a route's error is answered with. */
function status(err: unknown): number {
  let code = 0;
  failed({ writeHead: (c: number) => void (code = c), end: () => {} } as unknown as http.ServerResponse, err);
  return code;
}

test('a body that is not a JSON object is a 400', async () => {
  for (const raw of ['{bad', 'null', '1', '"text"']) {
    const err = await read(raw).then(
      () => assert.fail(`accepted ${raw}`),
      (e: unknown) => e,
    );
    assert.equal(status(err), 400, raw);
  }
  assert.equal(status(new Error('boom')), 500);
});

test('objects, batches (the MCP endpoint) and an empty body are read', async () => {
  assert.deepEqual(await read('{"a":1}'), { a: 1 });
  assert.deepEqual(await read('[{"id":1}]'), [{ id: 1 }]);
  assert.deepEqual(await read(''), {});
});

test('the answer to a body that is too large reaches the client', async () => {
  const server = http.createServer((req, res) => void readBody(req, 100).catch((e: Error) => res.writeHead(413).end(e.message)));
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', r));
  const res = await fetch(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`, { method: 'POST', body: 'x'.repeat(5 * 1024 * 1024) });
  assert.equal(res.status, 413);
  assert.match(await res.text(), /too large/);
  server.close();
});
