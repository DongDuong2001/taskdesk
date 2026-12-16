import { test } from 'node:test';
import assert from 'node:assert/strict';
import relay, { LIMITS } from './src/index.js';
import { fakeD1 } from './fake-d1.mjs';

test('relay enforces MAX_BODY even without a Content-Length header', async () => {
  const db = fakeD1();
  const oversized = JSON.stringify({ token: 'a'.repeat(64), pad: 'x'.repeat(9000) });
  const stream = new ReadableStream({
    start(controller) {
      controller.enqueue(new TextEncoder().encode(oversized));
      controller.close();
    },
  });
  const req = new Request('https://relay.example/api/taskdesk-push/v1/register', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.10' },
    body: stream,
    duplex: 'half',
  });
  const res = await relay.fetch(req, { DB: db, TOPIC: 'dev.taskdesk.app' });
  assert.equal(res.status, 413);
  assert.equal((await res.json()).error, 'too_large');
});

test('relay rate-limits repeated failed auth probes on /send', async () => {
  const db = fakeD1();
  const env = { DB: db, TOPIC: 'dev.taskdesk.app' };
  const body = JSON.stringify({
    handle: 'a'.repeat(16),
    secret: 'b'.repeat(24),
    type: 'badge',
    badge: 1,
  });
  for (let i = 0; i < LIMITS.authFailPerHour; i++) {
    const r = await relay.fetch(
      new Request('https://relay.example/api/taskdesk-push/v1/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.11' },
        body,
      }),
      env,
    );
    assert.equal(r.status, 401);
  }
  const blocked = await relay.fetch(
    new Request('https://relay.example/api/taskdesk-push/v1/send', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'cf-connecting-ip': '203.0.113.11' },
      body,
    }),
    env,
  );
  assert.equal(blocked.status, 429);
  assert.equal((await blocked.json()).error, 'rate_limited');
});
