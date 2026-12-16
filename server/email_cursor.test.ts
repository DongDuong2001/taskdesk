import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-email-test-'));
process.env.TASKDESK_DATA = dataDir;

const { flushTasks } = await import('./store.ts');
const { fetchNew } = await import('./email.ts');

after(() => {
  flushTasks();
  try {
    fs.rmSync(dataDir, { recursive: true, force: true });
  } catch {}
});

test('fetchNew does not advance lastUid when connection drops during fetchOne', async () => {
  const cfgDir = path.join(dataDir, 'channels', 'email', 'local');
  fs.mkdirSync(cfgDir, { recursive: true });
  const cfgPath = path.join(cfgDir, 'config.json');
  fs.writeFileSync(cfgPath, JSON.stringify({ address: 'bot@example.com', allow: [], uidValidity: '1', lastUid: 10 }));

  const fakeClient = {
    usable: true,
    async *fetch() {
      yield { uid: 11, size: 100 };
      yield { uid: 12, size: 100 };
    },
    async fetchOne() {
      fakeClient.usable = false;
      return false as never;
    },
  };

  await fetchNew(null, fakeClient as never);
  const saved = JSON.parse(fs.readFileSync(cfgPath, 'utf8'));
  assert.equal(saved.lastUid, 10);
});
