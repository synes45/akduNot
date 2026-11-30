// Run: node api/_parse.test.js path/to/donem1.xlsx
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import { parseSchedule } from './_parse.js';

const ev = parseSchedule(readFileSync(process.argv[2]));
assert(ev.length > 100, `too few events: ${ev.length}`);
for (const e of ev) {
  assert.match(e.s, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  assert.match(e.e, /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  assert(e.e >= e.s, `end before start: ${JSON.stringify(e)}`);
}
const inv = ev.filter(e => e.x);
assert(inv.length > 0 && inv.every(e => e.e > e.s), 'inverted rows get an estimated end');
assert(inv.some(e => e.s.endsWith('09:30') && e.e.endsWith('10:20')));
console.log('ok', ev.length, 'estimated ends:', inv.length);

// untilNight: 02:59 TR (23:59 UTC) -> 60 sn; 03:00 TR (00:00 UTC) -> 24 saat
const { untilNight } = await import('./schedule.js');
assert.equal(untilNight(Date.UTC(2026, 10, 30, 23, 59)), 60);
assert.equal(untilNight(Date.UTC(2026, 11, 1, 0, 0)), 86400);
assert.equal(untilNight(Date.UTC(2026, 11, 1, 12, 0)), 43200);
console.log('ok ttl');
