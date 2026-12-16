import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { readJsonStrict, writeJsonAtomic } from './jsonfile.ts';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'td-jsonfile-'));
}

test('readJsonStrict returns fallback only on ENOENT', () => {
  const dir = tmpDir();
  try {
    const missing = path.join(dir, 'missing.json');
    assert.deepEqual(readJsonStrict(missing, []), []);
    assert.deepEqual(readJsonStrict(missing, { a: 1 }), { a: 1 });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('readJsonStrict throws on corrupt JSON or failed validation without modifying file', () => {
  const dir = tmpDir();
  try {
    const corrupt = path.join(dir, 'corrupt.json');
    fs.writeFileSync(corrupt, '{"broken": [');
    assert.throws(() => readJsonStrict(corrupt, []), /Corrupt JSON/);
    assert.equal(fs.readFileSync(corrupt, 'utf8'), '{"broken": [');

    const wrongShape = path.join(dir, 'obj.json');
    fs.writeFileSync(wrongShape, '{"not":"array"}');
    assert.throws(() => readJsonStrict(wrongShape, [], Array.isArray), /Invalid structure/);
    assert.equal(fs.readFileSync(wrongShape, 'utf8'), '{"not":"array"}');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('writeJsonAtomic writes atomically and leaves no temp files', () => {
  const dir = tmpDir();
  try {
    const target = path.join(dir, 'sub', 'state.json');
    writeJsonAtomic(target, { ok: true, count: 42 }, { indent: 2, mode: 0o600 });
    assert.deepEqual(JSON.parse(fs.readFileSync(target, 'utf8')), { ok: true, count: 42 });
    const entries = fs.readdirSync(path.dirname(target));
    assert.deepEqual(entries, ['state.json']);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('core stores refuse to wipe corrupt JSON files on read', () => {
  const dir = tmpDir();
  try {
    for (const name of ['tasks.json', 'accounts.json', 'webhooks.json', 'providers.json', 'push-devices.json']) {
      fs.writeFileSync(path.join(dir, name), '{corrupt');
    }
    const env = { ...process.env, TASKDESK_DATA: dir };
    const checks: [string, string][] = [
      ['serveraccounts', "import('./server/serveraccounts.ts').then(m => m.loadRegistry())"],
      ['webhooks', "import('./server/webhooks.ts').then(m => m.listWebhooks(null))"],
      ['providers', "import('./server/providers.ts').then(m => m.listProviders())"],
      ['push', "import('./server/push.ts').then(m => m.phonesOf(null))"],
      ['store', "import('./server/store.ts').then(m => m.listTasks())"],
    ];
    for (const [label, script] of checks) {
      assert.throws(
        () => execFileSync(process.execPath, ['--input-type=module', '-e', script], { env, stdio: 'pipe' }),
        `${label} should throw rather than silently returning empty state`,
      );
    }
    for (const name of ['tasks.json', 'accounts.json', 'webhooks.json', 'providers.json', 'push-devices.json']) {
      assert.equal(fs.readFileSync(path.join(dir, name), 'utf8'), '{corrupt');
    }
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
