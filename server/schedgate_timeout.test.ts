import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import type { ChildProcess, SpawnOptions } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { runGate } from './schedgate.ts';

test('runGate settles on timeout even if stdio stays open and uses detached on POSIX', async () => {
  let seenOpts: SpawnOptions | undefined;
  const kills: string[] = [];
  const proc = new EventEmitter() as unknown as ChildProcess;
  proc.stdout = new PassThrough();
  proc.stderr = new PassThrough();
  proc.kill = ((sig?: NodeJS.Signals | number) => {
    kills.push(String(sig ?? 'SIGTERM'));
    return true;
  }) as ChildProcess['kill'];

  const res = await runGate(
    'sleep 999',
    process.cwd(),
    null,
    'task-1',
    25,
    'job-1',
    {
      graceMs: 25,
      spawnFn: ((_cmd: string, _args: readonly string[], opts: SpawnOptions) => {
        seenOpts = opts;
        return proc;
      }) as never,
    },
  );

  assert.equal(seenOpts?.detached, process.platform !== 'win32');
  assert.equal(res.timedOut, true);
  assert.equal(res.code, null);
  assert.deepEqual(kills, ['SIGKILL']);
});

test('runGate settles when spawn emits error without close', async () => {
  const proc = new EventEmitter() as unknown as ChildProcess;
  proc.stdout = new PassThrough();
  proc.stderr = new PassThrough();
  proc.kill = (() => true) as ChildProcess['kill'];

  const p = runGate('echo hi', process.cwd(), null, 'task-2', 500, 'job-2', {
    spawnFn: (() => {
      setImmediate(() => proc.emit('error', new Error('spawn ENOENT')));
      return proc;
    }) as never,
  });

  const res = await p;
  assert.equal(res.timedOut, false);
  assert.equal(res.code, null);
  assert.match(res.err, /spawn ENOENT/);
});
