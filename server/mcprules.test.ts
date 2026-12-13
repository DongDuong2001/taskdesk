// A person's folder rules (people/<id>/mcp.json): a file that does not read is kept aside, not saved over. Without
// the rules every folder gets every connector, so the person must be able to get them back.
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const data = fs.mkdtempSync(path.join(os.tmpdir(), 'td-mcprules-'));
process.env.TASKDESK_DATA = data;
mock.method(console, 'error', () => {}); // setAside says what it kept

const { personRules, savePersonRules } = await import('./mcp.ts');
const dir = path.join(data, 'people', 'alice');
const FILE = path.join(dir, 'mcp.json');
const broken = () => fs.readdirSync(dir).filter((f) => f.startsWith('mcp.json.broken-'));
const rules = { rules: [{ folder: '~/Source/app', servers: ['linear'] }], default: [] };
const cut = '{ "rules": [{ "folder": "~/Source/ap';

test.beforeEach(() => {
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
});
test.after(() => fs.rmSync(data, { recursive: true, force: true }));

test('saved rules are read as before; no file is not a damaged one', () => {
  assert.deepEqual(personRules('alice'), { rules: [], default: null });
  savePersonRules('alice', rules);
  assert.deepEqual(personRules('alice'), rules);
  assert.deepEqual(broken(), []);
});

test('a rules file that does not read is kept, also when the next thing is a save', () => {
  for (const [text, next] of [
    [cut, () => personRules('alice')],
    [cut, () => savePersonRules('alice', rules)],
    ['[]', () => personRules('alice')],
    ['null', () => personRules('alice')],
  ] as const) {
    fs.writeFileSync(FILE, text);
    next();
    const [kept] = broken();
    assert.ok(kept, `${text} was not kept`);
    assert.equal(fs.readFileSync(path.join(dir, kept), 'utf8'), text);
    fs.rmSync(path.join(dir, kept));
  }
});

test('after a damaged file the rules of before the move to mcp.json still apply', () => {
  fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify({ mcp: rules }));
  fs.writeFileSync(FILE, cut);
  assert.deepEqual(personRules('alice'), rules);
});
