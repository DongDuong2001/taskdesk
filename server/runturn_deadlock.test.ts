import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-runturn-deadlock-'));
process.env.TASKDESK_DATA = dir;
process.env.TASKDESK_MODE = 'server';
process.env.CLAUDE_CODE_OAUTH_TOKEN = 'sk-ant-oat01-test-token-value-1234567890';

const { createTask, flushTasks, getTask } = await import('./store.ts');
const { isRunning, send } = await import('./runner.ts');

test.after(() => {
  flushTasks();
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {}
});

test('runTurn cleans up running and busy state if setup throws before driveTurn', async () => {
  const t = createTask({ prompt: 'test deadlock', cwd: dir, model: 'opus' });
  // Trigger a deterministic throw inside runTurn()'s pre-driveTurn setup (getProvider -> readJsonStrict)
  fs.writeFileSync(path.join(dir, 'providers.json'), '{corrupt');
  await send(t.id, 'hello', 'continue', 'person').catch(() => {});

  assert.equal(isRunning(t.id), false);
  const after = getTask(t.id);
  assert.equal(after?.busy, false);
  assert.notEqual(after?.status, 'working');
});
