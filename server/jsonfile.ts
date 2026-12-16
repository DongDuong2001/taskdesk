import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Reads and parses a JSON file. Returns `fallback` ONLY when the file does not exist (`ENOENT`).
 * Any other read error (EACCES, EMFILE, EIO) or invalid/corrupt JSON throws so callers never
 * overwrite real state with an empty fallback.
 */
export function readJsonStrict<T>(file: string, fallback: T, validate?: (value: unknown) => boolean): T {
  let raw: string;
  try {
    raw = fs.readFileSync(file, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return fallback;
    throw new Error(`Cannot read ${path.basename(file)}: ${(e as Error).message}`);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Corrupt JSON in ${path.basename(file)}: ${(e as Error).message}`);
  }
  if (validate && !validate(parsed)) {
    throw new Error(`Invalid structure in ${path.basename(file)}`);
  }
  return parsed as T;
}

/**
 * Atomically writes `text` to `file` via a unique sibling temp file + `renameSync`.
 */
export function writeTextAtomic(file: string, text: string | Buffer, mode?: number): void {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${randomBytes(4).toString('hex')}.tmp`;
  try {
    fs.writeFileSync(tmp, text, mode !== undefined ? { mode } : undefined);
    if (mode !== undefined) fs.chmodSync(tmp, mode);
    fs.renameSync(tmp, file);
  } catch (e) {
    try {
      fs.rmSync(tmp, { force: true });
    } catch {}
    throw e;
  }
}

/**
 * Atomically serializes and writes JSON to `file`.
 */
export function writeJsonAtomic(file: string, data: unknown, opts: { indent?: number; mode?: number } = {}): void {
  const text = JSON.stringify(data, null, opts.indent) + (opts.indent !== undefined ? '\n' : '');
  writeTextAtomic(file, text, opts.mode);
}
