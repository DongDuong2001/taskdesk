import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const src = fs.readFileSync(path.join(process.cwd(), 'electron', 'main.cjs'), 'utf8');

test('electron/main.cjs gates update:now and app:start-at-login on fromTaskdesk(e)', () => {
  assert.match(src, /ipcMain\.handle\('update:now',\s*\(e\)\s*=>\s*\{\s*if\s*\(!fromTaskdesk\(e\)\)\s*throw new Error\('not allowed'\);/);
  assert.match(src, /ipcMain\.handle\('app:start-at-login',\s*\(e\)\s*=>\s*\{\s*if\s*\(!fromTaskdesk\(e\)\)\s*throw new Error\('not allowed'\);/);
});

test('electron/main.cjs gates connect URL actions on onOwnPage() and blocks arbitrary data: navigations/redirects', () => {
  assert.match(src, /url\.startsWith\(connect\.SERVER_URL\)[\s\S]{0,120}if\s*\(onOwnPage\(\)\)\s*setServer\(url\)/);
  assert.match(src, /url\.startsWith\(connect\.CHANGE_URL\)[\s\S]{0,120}if\s*\(onOwnPage\(\)\)\s*changeServer\(\)/);
  assert.match(src, /url\.startsWith\(connect\.LOCAL_URL\)[\s\S]{0,120}if\s*\(onOwnPage\(\)\)\s*openPrivate\(\)/);
  assert.match(src, /!sameOrigin\(url\)\s*&&\s*url !== ownPage/);
  assert.match(src, /win\.webContents\.on\('will-redirect'/);
  assert.match(src, /privateWin\.webContents\.on\('will-redirect'/);
});
