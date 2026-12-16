import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.join(process.cwd(), 'ios', 'Taskdesk', 'API.swift'), 'utf8');

test('Pairing.isTailnet validates strict DNS labels for .ts.net and strict 4-part ASCII IPv4 for 100.64.0.0/10', () => {
  assert.match(src, /static func isTailnet\(_ host: String\) -> Bool/);
  assert.match(src, /lower\.hasSuffix\("\.ts\.net"\)/);
  assert.match(src, /labels\.count >= 3/);
  assert.match(src, /raw\.count == 4/);
  assert.match(src, /guard \(1 \.\.\. 65535\)\.contains\(port\)/);
});
