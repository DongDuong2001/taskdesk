import { test } from 'node:test';
import assert from 'node:assert/strict';
import { killTerminal, registerTerminalForTest, stopAllTerminals } from './terminal.ts';

test('stopAllTerminals closes sockets, kills PTYs, and awaits multiplayer unit stops', async () => {
  let killed = 0;
  let closed = 0;
  const stoppedUnits: string[] = [];

  const cleanup1 = registerTerminalForTest({
    id: 't-drain-1',
    unit: 'td-term-drain1',
    proc: {
      kill: () => {
        killed++;
      },
    },
    socket: {
      close: () => {
        closed++;
      },
    },
  });
  const cleanup2 = registerTerminalForTest({
    id: 't-drain-2',
    proc: {
      kill: () => {
        throw new Error('already exited');
      },
    },
    socket: {
      close: () => {
        throw new Error('already closed');
      },
    },
  });

  try {
    await stopAllTerminals(500, async (unit) => {
      await new Promise((r) => setTimeout(r, 15));
      stoppedUnits.push(unit);
    });
    assert.equal(killed, 1);
    assert.equal(closed, 1);
    assert.deepEqual(stoppedUnits, ['td-term-drain1']);
  } finally {
    cleanup1();
    cleanup2();
  }
});

test('stopAllTerminals is bounded by timeoutMs when a unit stop hangs', async () => {
  const cleanup = registerTerminalForTest({
    id: 't-drain-hang',
    unit: 'td-term-hang',
    proc: { kill: () => {} },
  });
  try {
    const start = Date.now();
    await stopAllTerminals(40, () => new Promise(() => {}));
    assert.ok(Date.now() - start < 500);
  } finally {
    cleanup();
  }
});

test('killTerminal does not throw if proc.kill throws', () => {
  const cleanup = registerTerminalForTest({
    id: 't-kill-err',
    proc: {
      kill: () => {
        throw new Error('ESRCH');
      },
    },
  });
  try {
    assert.doesNotThrow(() => killTerminal('t-kill-err'));
  } finally {
    cleanup();
  }
});
