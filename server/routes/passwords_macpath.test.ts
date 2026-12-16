import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateMacPath } from './passwords.ts';

test('validateMacPath rejects traversal, .taskdesk paths, and control chars', () => {
  assert.throws(() => validateMacPath('~/../.taskdesk/key'));
  assert.throws(() => validateMacPath('/Users/alice/.taskdesk/guard.key'));
  assert.throws(() => validateMacPath('~/Downloads/../../etc/passwd'));
  assert.throws(() => validateMacPath('~/Downloads/export.csv\r\n'));
  assert.throws(() => validateMacPath('relative/path.csv'));
  assert.equal(validateMacPath('~/Downloads/./passwords.csv'), '~/Downloads/passwords.csv');
  assert.equal(validateMacPath('/tmp/passwords.csv'), '/tmp/passwords.csv');
});
