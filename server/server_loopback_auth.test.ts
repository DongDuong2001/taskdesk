import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-loopback-auth-'));
process.env.TASKDESK_DATA = dir;
process.env.TASKDESK_MODE = 'server';
process.env.TASKDESK_SOCKET = '/run/taskdesk/http.sock';

const { LOCAL_CTX } = await import('./ctx.ts');
const { resolveCtx } = await import('./identity.ts');
const { mcpAllowed, mcpTokenFor } = await import('./authz.ts');

test.after(() => {
  fs.rmSync(dir, { recursive: true, force: true });
});

test('single-user server mode refuses direct TCP requests when TASKDESK_SOCKET is configured', () => {
  const tcpReq = {
    headers: { host: '127.0.0.1:5270' },
    rawHeaders: ['Host', '127.0.0.1:5270'],
    socket: { server: { address: () => ({ address: '127.0.0.1', port: 5270 }) } },
  } as never;
  assert.equal(resolveCtx(tcpReq), 'forbidden');

  const unixReq = {
    headers: { 'x-forwarded-for': '100.64.0.5', 'x-forwarded-host': 'srv.ts.net' },
    rawHeaders: ['X-Forwarded-For', '100.64.0.5', 'X-Forwarded-Host', 'srv.ts.net'],
    socket: { server: { address: () => '/run/taskdesk/http.sock' } },
  } as never;
  assert.deepEqual(resolveCtx(unixReq), LOCAL_CTX);
});

test('single-user server mode requires per-task MCP token on /mcp', () => {
  const tok = mcpTokenFor('task-srv-1');
  assert.equal(mcpAllowed('task-srv-1', undefined), false);
  assert.equal(mcpAllowed('task-srv-1', 'wrong-token'), false);
  assert.equal(mcpAllowed('task-srv-1', tok), true);
});
