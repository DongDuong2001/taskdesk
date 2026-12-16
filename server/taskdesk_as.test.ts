import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';

const wrapperPath = path.resolve(import.meta.dirname, '../deploy/taskdesk-as');
const src = fs.readFileSync(wrapperPath, 'utf8');

test('deploy/taskdesk-as has valid bash syntax when bash is installed', (t) => {
  try {
    execFileSync('bash', ['-n'], { input: src.replace(/\r\n/g, '\n'), stdio: ['pipe', 'pipe', 'pipe'] });
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') {
      t.skip('bash not available on this host');
      return;
    }
    throw e;
  }
});

test('incognito binary cache is per-person, unprivileged-read, and SHA-256 verified', () => {
  assert.match(src, /bin=\$BOXES\/bin\/\$person\/claude-\$ver/);
  assert.match(src, /setpriv --reuid="\$uid" --regid="\$gid" --clear-groups --no-new-privs -- \/bin\/cat -- "\$home\/\.local\/bin\/claude"/);
  assert.match(src, /sha256sum -- "\$tmp_bin"/);
  assert.doesNotMatch(src, /cp --no-preserve=all -- "\$real"/);
});

test('--shared-from reads source credentials via unprivileged setpriv and checks .codex-accounts symlink', () => {
  assert.doesNotMatch(src, /<"\$src_token"/);
  assert.doesNotMatch(src, /<"\$src_auth"/);
  assert.match(src, /setpriv --reuid="\$src_uid"[\s\S]*\/bin\/cat -- "\$src_token"/);
  assert.match(src, /setpriv --reuid="\$src_uid"[\s\S]*\/bin\/cat -- "\$src_auth"/);
  assert.match(src, /\[ ! -L "\$src_home\/\.codex-accounts" \]/);
});
