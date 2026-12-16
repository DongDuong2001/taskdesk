import { test } from 'node:test';
import assert from 'node:assert/strict';
import { nextCron } from './cronzone.ts';

test('nextCron does not skip the repeated hour for wildcard-hour crons during DST fall-back', () => {
  // America/New_York falls back at 2026-11-01T06:00:00Z (02:00 EDT -> 01:00 EST).
  const at0159Edt = Date.UTC(2026, 10, 1, 5, 59);
  assert.equal(nextCron('* * * * *', at0159Edt, 'America/New_York'), Date.UTC(2026, 10, 1, 6, 0));
  assert.equal(nextCron('0 * * * *', at0159Edt, 'America/New_York'), Date.UTC(2026, 10, 1, 6, 0));

  // At 01:30 EDT, the next minute is 01:31 EDT (not 01:00 EST).
  const at0130Edt = Date.UTC(2026, 10, 1, 5, 30);
  assert.equal(nextCron('* * * * *', at0130Edt, 'America/New_York'), Date.UTC(2026, 10, 1, 5, 31));
});
