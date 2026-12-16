import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-relay-leak-'));
process.env.TASKDESK_DATA = dir;

const { createTask, flushTasks, sanitizeTaskForClient, updateTask } = await import('./store.ts');
const { Router } = await import('./routes/router.ts');
const tasksRoutes = await import('./routes/tasks.ts');

test.after(() => {
  flushTasks();
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {}
});

test('sanitizeTaskForClient and GET /api/tasks/:id strip internal relay state and token', async () => {
  const t = createTask({ prompt: 'relay leak test', cwd: dir, model: 'opus' });
  updateTask(t.id, {
    relay: {
      unit: `td-task-${t.id}`,
      offset: 10,
      pending: [],
      at: Date.now(),
      run: {},
      token: 'secret-mcp-token-should-never-leak',
    },
  });

  const sanitized = sanitizeTaskForClient(t);
  assert.equal('relay' in sanitized, false);
  assert.equal(sanitized.id, t.id);

  const router = new Router();
  tasksRoutes.register(router);
  let status = 0;
  let body = '';
  const req = { method: 'GET', url: `/api/tasks/${t.id}`, headers: {} } as never;
  const res = {
    headersSent: false,
    writeHead(s: number) {
      status = s;
      return res;
    },
    end(chunk?: unknown) {
      if (chunk !== undefined) body += String(chunk);
      return res;
    },
  } as never;

  await router.handle({ person: null, actor: { kind: 'person', person: 'alice' } }, req, res, new URL(`http://localhost/api/tasks/${t.id}`));
  assert.equal(status, 200);
  const parsed = JSON.parse(body);
  assert.equal('relay' in parsed, false);
  assert.equal(body.includes('secret-mcp-token-should-never-leak'), false);
});
