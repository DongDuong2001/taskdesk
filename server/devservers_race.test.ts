import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-devservers-test-'));
process.env.TASKDESK_DATA = dataDir;

const { flushTasks } = await import('./store.ts');
const { devUnit, killGroupOrPid, stopTaskDevServers } = await import('./devservers.ts');

after(() => {
  flushTasks();
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {}
});

test('stopTaskDevServers stops entries and removes them from devservers.json', async () => {
  const unit = devUnit('task-m20', 'web');
  const regPath = path.join(dataDir, 'devservers.json');
  fs.writeFileSync(
    regPath,
    JSON.stringify([
      {
        taskId: 'task-m20',
        name: 'web',
        unit,
        pid: 99999999,
        port: 4321,
        url: 'http://localhost:4321',
        root: dataDir,
        startedAt: Date.now(),
      },
    ]),
  );

  const count = await stopTaskDevServers('task-m20');
  assert.equal(count, 1);
  const remaining = JSON.parse(fs.readFileSync(regPath, 'utf8'));
  assert.deepEqual(remaining, []);
});

test('killGroupOrPid does not throw for non-existent PID', () => {
  assert.doesNotThrow(() => killGroupOrPid(99999999, 'SIGTERM'));
});
