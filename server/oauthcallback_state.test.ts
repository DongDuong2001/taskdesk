import { test } from 'node:test';
import assert from 'node:assert/strict';
import { callbackUrl, rememberSignin, takeSignin } from './oauthcallback.ts';

test('takeSignin scopes state to person and connector so another person cannot consume it', () => {
  const now = 1_000_000;
  rememberSignin('https://auth.example.com/authorize?state=shared-state-1', 'alice', 'github', now);

  // Bob probing with the same state must fail and must NOT consume Alice's pending state.
  assert.equal(takeSignin('https://host/oauth/cb/bob/github?code=1&state=shared-state-1', 'bob', 'github', now + 1000), false);
  assert.equal(takeSignin('https://host/oauth/cb/alice/slack?code=1&state=shared-state-1', 'alice', 'slack', now + 1000), false);

  // Alice's matching callback succeeds once, then is consumed.
  assert.equal(takeSignin('https://host/oauth/cb/alice/github?code=1&state=shared-state-1', 'alice', 'github', now + 1000), true);
  assert.equal(takeSignin('https://host/oauth/cb/alice/github?code=1&state=shared-state-1', 'alice', 'github', now + 1000), false);
});

test('callbackUrl rejects invalid ports > 65535 and Taskdesk bridge/browser ports', () => {
  process.env.TASKDESK_BRIDGE_PORT = '5271';
  assert.equal('error' in callbackUrl('http://127.0.0.1:5271/cb?code=1'), true);
  assert.equal('error' in callbackUrl('http://127.0.0.1:70000/cb?code=1'), true);
});
