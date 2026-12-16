import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { agentCdpBlocked } from './cdpmux.ts';
import { browserCallBlocked } from './mcpproxy.ts';

test('agentCdpBlocked blocks filesystem-touching CDP methods and non-http(s) URLs', () => {
  assert.ok(agentCdpBlocked('DOM.setFileInputFiles', { files: ['/srv/taskdesk/secrets/claude/a.token'] }));
  assert.ok(agentCdpBlocked('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: '/srv/taskdesk/app' }));
  assert.ok(agentCdpBlocked('Page.setDownloadBehavior', { behavior: 'allow', downloadPath: '/srv/taskdesk/data' }));
  assert.ok(agentCdpBlocked('Browser.close'));
  assert.ok(agentCdpBlocked('Extensions.loadUnpacked'));
  assert.ok(agentCdpBlocked('Page.navigate', { url: 'file:///etc/passwd' }));
  assert.ok(agentCdpBlocked('Target.createTarget', { url: 'chrome://settings' }));
  assert.ok(agentCdpBlocked('Page.navigate', { url: 'devtools://devtools/bundled/inspector.html' }));

  assert.equal(agentCdpBlocked('Page.navigate', { url: 'https://example.com' }), null);
  assert.equal(agentCdpBlocked('Target.createTarget', { url: 'about:blank' }), null);
  assert.equal(agentCdpBlocked('Runtime.evaluate', { expression: '1+1' }), null);
});

test('browserCallBlocked confines multiplayer filePath arguments to allowedRoots and blocks non-http(s) URLs', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'td-biso-'));
  try {
    const home = path.join(dir, 'home', 'td-alice');
    const uploads = path.join(dir, 'uploads', 'people', 'alice');
    const secrets = path.join(dir, 'secrets', 'claude');
    fs.mkdirSync(home, { recursive: true });
    fs.mkdirSync(uploads, { recursive: true });
    fs.mkdirSync(secrets, { recursive: true });
    const secretFile = path.join(secrets, 'work.token');
    fs.writeFileSync(secretFile, 'sk-ant-secret');

    const roots = [home, uploads];
    assert.ok(browserCallBlocked('browser@alice', 'upload_file', { filePath: secretFile }, roots));
    assert.ok(browserCallBlocked('browser@alice', 'take_screenshot', { filePath: path.join(home, '..', 'td-bob', 'shot.png') }, roots));
    assert.ok(browserCallBlocked('browser@alice', 'upload_file', { filePaths: [path.join(uploads, 'a.png'), secretFile] }, roots));
    assert.ok(browserCallBlocked('browser@alice', 'navigate_page', { url: 'file:///etc/passwd' }, roots));

    assert.equal(browserCallBlocked('browser@alice', 'upload_file', { filePath: path.join(uploads, 'a.png') }, roots), null);
    assert.equal(browserCallBlocked('browser@alice', 'take_screenshot', { filePath: path.join(home, 'shot.png') }, roots), null);
    assert.equal(browserCallBlocked('browser@alice', 'navigate_page', { url: 'https://example.com' }, roots), null);
    // Non-browser MCP servers are unaffected
    assert.equal(browserCallBlocked('github@alice', 'get_file', { path: secretFile }, roots), null);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
