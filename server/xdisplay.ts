// A virtual screen (Xvfb) for the server browser: Chrome with a real window instead of headless. Its tab capture
// (the live view's video, livevideo.ts) then follows Fit's size, so the docked panel gets smooth video instead of
// still pictures. No Xvfb on the machine (or TASKDESK_BROWSER_HEADLESS=1): Chrome stays headless, as before.
import { spawn, type ChildProcess } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** The Xvfb binary, or null when it is not installed. */
export function xvfbBin(): string | null {
  if (process.env.TASKDESK_BROWSER_HEADLESS === '1' || process.platform !== 'linux') return null;
  for (const dir of (process.env.PATH ?? '/usr/bin:/bin').split(':')) {
    const p = path.join(dir, 'Xvfb');
    try {
      fs.accessSync(p, fs.constants.X_OK);
      return p;
    } catch {}
  }
  return null;
}

/** The screen is as large as a big monitor: Fit sizes up to this fit in it. */
const SCREEN = '2560x1600x24';

/**
 * Starts Xvfb on a free display (it picks the number itself, -displayfd) and keeps it running (same number after a
 * crash). Resolves to ":<n>", or null when it could not start.
 */
const activeStops = new Set<() => void>();

/** Stops all Xvfb displays started by this process and suppresses restart timers. */
export function stopDisplays() {
  for (const stop of [...activeStops]) stop();
  activeStops.clear();
}

export function startDisplay(
  bin: string,
  onLog: (line: string) => void,
  opts?: { timeoutMs?: number; restartDelayMs?: number; spawnFn?: typeof spawn },
): Promise<string | null> {
  let display: string | null = null;
  let proc: ChildProcess | null = null;
  let stopping = false;
  let restartTimer: NodeJS.Timeout | null = null;
  const stop = () => {
    stopping = true;
    activeStops.delete(stop);
    if (restartTimer) {
      clearTimeout(restartTimer);
      restartTimer = null;
    }
    try {
      proc?.kill('SIGTERM');
    } catch {}
  };
  activeStops.add(stop);
  const run = (): Promise<string | null> =>
    new Promise((resolve) => {
      if (stopping) return resolve(null);
      const args = [...(display ? [display] : ['-displayfd', '3']), '-screen', '0', SCREEN, '-nolisten', 'tcp', '-noreset'];
      proc = (opts?.spawnFn ?? spawn)(bin, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe'] });
      let done = false;
      let startTimer: NodeJS.Timeout | null = null;
      const finish = (v: string | null) => {
        if (!done) {
          done = true;
          if (startTimer) {
            clearTimeout(startTimer);
            startTimer = null;
          }
          resolve(v);
        }
      };
      if (display) setTimeout(() => finish(display), 300);
      else {
        let buf = '';
        proc.stdio[3]?.on('data', (d: Buffer) => {
          buf += d.toString();
          const n = /(\d+)\s*$/.exec(buf.trim());
          if (buf.includes('\n') && n) finish(`:${n[1]}`);
        });
      }
      proc.stderr?.on('data', () => {}); // Xvfb is chatty about fonts and keymaps
      proc.on('error', (e) => {
        onLog(`[xvfb] did not start: ${e.message}`);
        finish(null);
      });
      proc.on('exit', (code, signal) => {
        finish(null);
        if (stopping || !display) return;
        onLog(`[xvfb] ${display} exited (${signal ?? code}); starting it again`);
        restartTimer = setTimeout(() => {
          restartTimer = null;
          if (!stopping) void run();
        }, opts?.restartDelayMs ?? 1_000);
        restartTimer.unref();
      });
      startTimer = setTimeout(() => {
        if (done) return;
        finish(null);
        try {
          proc?.kill('SIGKILL');
        } catch {}
      }, opts?.timeoutMs ?? 10_000);
      startTimer.unref();
    });
  return run().then((d) => {
    if (!d) {
      activeStops.delete(stop);
      return null;
    }
    display = d;
    process.once('exit', stop);
    return d;
  });
}
