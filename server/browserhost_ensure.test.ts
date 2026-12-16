import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { Browser } from './browserhost.ts';

test('Browser.ensure clears proc on spawn error and coalesces concurrent ensure calls', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-bhost-ensure-'));
  const b = new Browser('test-profile');
  try {
    await assert.rejects(() =>
      b.ensure({
        op: 'ensure',
        name: 'test-profile',
        bin: path.join(dir, 'nonexistent-chrome-bin'),
        args: [],
        dir: path.join(dir, 'profile'),
        xvfb: null,
      }),
    );
    assert.equal(b.alive(), false);
    assert.equal(b.proc, null);

    // Concurrent ensure() calls with a real process (node sleeping) should spawn only once
    const req: Parameters<Browser['ensure']>[0] = {
      op: 'ensure',
      name: 'test-profile',
      bin: process.execPath,
      args: ['-e', 'setInterval(() => {}, 1000)'],
      dir: path.join(dir, 'profile'),
      xvfb: null,
    };
    const [r1, r2] = await Promise.all([b.ensure(req), b.ensure(req)]);
    assert.equal(r1.adopted, false);
    assert.equal(r2.adopted, true);
    assert.equal(b.alive(), true);
    assert.ok(b.status().pid);
  } finally {
    await b.stop().catch(() => {});
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
