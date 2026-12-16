import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.join(process.cwd(), 'ios', 'Taskdesk', 'LocalBrowser.swift'), 'utf8');

test('PreviewScheme.serverPath blocks encoded slashes, backslashes, NULs, and decoded .. segments', () => {
  assert.match(src, /!lower\.contains\("%2f"\)/);
  assert.match(src, /!lower\.contains\("%5c"\)/);
  assert.match(src, /!lower\.contains\("%00"\)/);
  assert.match(src, /!segments\.contains\("\.\."\)/);
});

test('PreviewScheme.redirectPage validates target with Self.serverPath', () => {
  assert.match(src, /Self\.serverPath\(next\)\s*!=\s*nil/);
});
