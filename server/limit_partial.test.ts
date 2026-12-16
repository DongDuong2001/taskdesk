import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-partial-limit-'));
process.env.TASKDESK_DATA = dir;
process.env.TASKDESK_MODE = 'server';
process.env.CLAUDE_CODE_OAUTH_TOKEN = 'sk-ant-oat01-test-token-value-1234567890';

const { createTask, flushTasks, getTask, updateTask } = await import('./store.ts');
const { resumeLimited, resumeOnServerAccount } = await import('./runner.ts');

test.after(() => {
  flushTasks();
  try {
    fs.rmSync(dir, { recursive: true, force: true });
  } catch {}
});

test('resumeOnServerAccount skips limitPartial tasks until limitResetsAt expires', () => {
  const futureReset = Date.now() + 3_600_000;
  const t = createTask({ prompt: 'test partial limit', cwd: dir, model: 'opus' });
  updateTask(t.id, {
    status: 'input',
    pending: 'limit',
    limitPartial: true,
    limitResetsAt: futureReset,
  });

  // Auto-resume must NOT fire while partial limit reset is in the future
  assert.equal(resumeOnServerAccount(), 0);
  assert.equal(getTask(t.id)?.pending, 'limit');
  assert.equal(getTask(t.id)?.limitPartial, true);

  // Manual resume (auto = false) CAN still resume if user explicitly switches
  const manualCount = resumeLimited({ provider: 'claude', model: 'sonnet' }, false, undefined, false);
  assert.equal(manualCount, 1);
  assert.equal(getTask(t.id)?.limitPartial, null);
  assert.equal(getTask(t.id)?.limitResetsAt, null);
});

test('resumeOnServerAccount skips limitPartial tasks with unknown reset time (null)', () => {
  const t = createTask({ prompt: 'test partial limit null reset', cwd: dir, model: 'opus' });
  updateTask(t.id, {
    status: 'input',
    pending: 'limit',
    limitPartial: true,
    limitResetsAt: null,
  });

  assert.equal(resumeOnServerAccount(), 0);
  assert.equal(getTask(t.id)?.pending, 'limit');
});
