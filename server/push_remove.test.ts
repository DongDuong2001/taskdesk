import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-push-remove-'));
process.env.TASKDESK_DATA = dataDir;

const { flushTasks } = await import('./store.ts');
const { registerDevice, devicesFor, removeDevice } = await import('./push.ts');

after(() => {
  flushTasks();
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {}
});

test('removeDevice scoped to person does not remove another person’s device', () => {
  const token = 'a'.repeat(64);
  registerDevice({ token, platform: 'apns', env: 'production' }, 'alice');
  registerDevice({ token: 'b'.repeat(64), platform: 'apns', env: 'production' }, 'bob');

  // Bob trying to remove Alice's token must not remove Alice's device.
  removeDevice(token, 'bob');
  assert.equal(devicesFor({ owner: 'alice' } as never).length > 0, true);

  // Alice removing her own token removes only Alice's device.
  removeDevice(token, 'alice');
  assert.equal(devicesFor({ owner: 'alice' } as never).some((d) => d.person === 'alice'), false);
  assert.equal(devicesFor({ owner: 'bob' } as never).some((d) => d.person === 'bob'), true);
});
