const { test, after } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { swapAppImage } = require('./updater.cjs');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'td-updater-'));
after(() => {
  try {
    fs.rmSync(tmp, { recursive: true, force: true });
  } catch {}
});

test('swapAppImage rejects malformed SHA-256 and replaces pre-existing .part file without following it', async () => {
  const appImage = path.join(tmp, 'Taskdesk.AppImage');
  fs.writeFileSync(appImage, 'old');
  const part = path.join(tmp, '.Taskdesk.AppImage.part');
  const victim = path.join(tmp, 'victim.txt');
  fs.writeFileSync(victim, 'untouched');
  fs.writeFileSync(part, 'stale-part');

  await assert.rejects(
    () =>
      swapAppImage({
        fetch: async () => new Response('new'),
        url: 'https://example.com/Taskdesk.AppImage',
        want: 'not-a-sha256',
        appImage,
      }),
    /no SHA-256/,
  );

  const payload = Buffer.from('new-appimage-bytes');
  const want = crypto.createHash('sha256').update(payload).digest('hex');
  await swapAppImage({
    fetch: async () => new Response(payload),
    url: 'https://example.com/Taskdesk.AppImage',
    want,
    appImage,
  });

  assert.equal(fs.readFileSync(appImage, 'utf8'), 'new-appimage-bytes');
  assert.equal(fs.readFileSync(victim, 'utf8'), 'untouched');
});
