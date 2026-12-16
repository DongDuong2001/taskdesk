// The upload paths a message names, also with spaces in the file name (a macOS screenshot).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { uploadFileAllowed, uploadPaths } from './uploadpaths.ts';

const root = '/srv/taskdesk/data/uploads/';
const files = new Set([
  `${root}2026-11-20/mwpc4yp5-Bildschirmfoto 2026-11-20 um 10.51.22.png`,
  `${root}2026-11-20/ab12-plain.png`,
]);
const isFile = (p: string) => files.has(p);

test('a file name with spaces is found whole', () => {
  const msg = `Center it.\n\nAttached files (open them with the Read tool):\n- ${root}2026-11-20/mwpc4yp5-Bildschirmfoto 2026-11-20 um 10.51.22.png\n- ${root}2026-11-20/ab12-plain.png`;
  assert.deepEqual(uploadPaths(msg, root, isFile), [...files]);
});

test('a path inside a sentence stops before the following words', () => {
  const msg = `See ${root}2026-11-20/ab12-plain.png, and fix it.`;
  assert.deepEqual(uploadPaths(msg, root, isFile), [`${root}2026-11-20/ab12-plain.png`]);
});

test('quoted path and unknown paths', () => {
  assert.deepEqual(uploadPaths(`open "${root}2026-11-20/ab12-plain.png" now`, root, isFile), [`${root}2026-11-20/ab12-plain.png`]);
  assert.deepEqual(uploadPaths(`${root}nope.png and more`, root, isFile), []);
});

test('an image number after the path is not part of it, also with spaces in the name', () => {
  const msg = `Center [image #1].\n\nAttached files (open them with the Read tool):\n- ${root}2026-11-20/mwpc4yp5-Bildschirmfoto 2026-11-20 um 10.51.22.png (image #1)\n- ${root}2026-11-20/ab12-plain.png (image #2)`;
  assert.deepEqual(uploadPaths(msg, root, isFile), [...files]);
});

test('uploadFileAllowed enforces person ownership in multiplayer mode', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-up-allow-'));
  try {
    const aliceFile = path.join(dir, 'uploads', 'people', 'alice', '2026-12-16', 'a.txt');
    const bobFile = path.join(dir, 'uploads', 'people', 'bob', '2026-12-16', 'b.txt');
    const placeOwn = path.join(dir, 'uploads', 'places', 't1', 'p1.txt');
    const placeOther = path.join(dir, 'uploads', 'places', 't2', 'p2.txt');
    const legacy = path.join(dir, 'uploads', '2026-12-16', 'old.txt');
    for (const f of [aliceFile, bobFile, placeOwn, placeOther, legacy]) {
      fs.mkdirSync(path.dirname(f), { recursive: true });
      fs.writeFileSync(f, 'x');
    }
    const ownerOf = (id: string) => (id === 't1' ? 'alice' : 'bob');

    assert.equal(uploadFileAllowed(aliceFile, dir, 'alice', 't1', true, ownerOf), fs.realpathSync(aliceFile));
    assert.equal(uploadFileAllowed(bobFile, dir, 'alice', 't1', true, ownerOf), null);
    assert.equal(uploadFileAllowed(placeOwn, dir, 'alice', 't1', true, ownerOf), fs.realpathSync(placeOwn));
    assert.equal(uploadFileAllowed(placeOther, dir, 'alice', 't1', true, ownerOf), null);
    assert.equal(uploadFileAllowed(legacy, dir, 'alice', 't1', true, ownerOf), null);
    // Single-user mode allows any regular file under uploads/
    assert.equal(uploadFileAllowed(legacy, dir, null, 't1', false, ownerOf), fs.realpathSync(legacy));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
