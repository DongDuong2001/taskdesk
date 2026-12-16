import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ChildProcess } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { attachHelperErrorHandler } from './cfsolve.ts';
import { startDisplay, stopDisplays } from './xdisplay.ts';

function makeFakeProc() {
  const proc = new EventEmitter() as unknown as ChildProcess & {
    kills: string[];
    fd3: PassThrough;
  };
  const stderr = new PassThrough();
  const fd3 = new PassThrough();
  proc.stderr = stderr;
  proc.fd3 = fd3;
  (proc as unknown as { stdio: unknown[] }).stdio = [null, null, stderr, fd3];
  proc.kills = [];
  proc.kill = ((sig?: NodeJS.Signals | number) => {
    proc.kills.push(String(sig ?? 'SIGTERM'));
    return true;
  }) as ChildProcess['kill'];
  return proc;
}

test('attachHelperErrorHandler forwards spawn errors instead of throwing unhandled error', () => {
  const proc = new EventEmitter();
  const reasons: string[] = [];
  attachHelperErrorHandler(proc, { failAll: (why) => reasons.push(why) });
  proc.emit('error', new Error('ENOENT'));
  assert.deepEqual(reasons, ['helper browser failed: ENOENT']);
});

test('startDisplay kills hung Xvfb on startup timeout and resolves null', async () => {
  const proc = makeFakeProc();
  const display = await startDisplay('Xvfb', () => {}, {
    timeoutMs: 25,
    spawnFn: (() => proc) as never,
  });
  assert.equal(display, null);
  assert.deepEqual(proc.kills, ['SIGKILL']);
});

test('stopDisplays kills running Xvfb and suppresses restart timer after exit', async () => {
  const procs: ReturnType<typeof makeFakeProc>[] = [];
  const logs: string[] = [];
  const p = startDisplay('Xvfb', (l) => logs.push(l), {
    timeoutMs: 2_000,
    restartDelayMs: 20,
    spawnFn: (() => {
      const proc = makeFakeProc();
      procs.push(proc);
      setImmediate(() => proc.fd3.end('99\n'));
      return proc;
    }) as never,
  });
  const display = await p;
  assert.equal(display, ':99');
  assert.equal(procs.length, 1);

  stopDisplays();
  assert.deepEqual(procs[0].kills, ['SIGTERM']);
  procs[0].emit('exit', 0, 'SIGTERM');
  await new Promise((r) => setTimeout(r, 50));
  assert.equal(procs.length, 1);
  assert.equal(logs.length, 0);
});
