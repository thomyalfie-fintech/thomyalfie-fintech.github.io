// node --test server/test/
import test from 'node:test'; import assert from 'node:assert/strict';
import * as L from '../league.js';
const P = 'thomy gasti yair roy roi rotem shadma tapi damian polak'.split(' ');
let seed = 1; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return Math.floor(seed / 2 ** 32 * n); };
const D0 = L.at('2027-01-03', 720), M = L.MIN;
const fresh = (sd = 1) => { seed = sd; const s = L.empty(P); L.start(s, 'thomy', { date: '2027-01-04' }, D0, rnd, 'thomy'); return s; };
// runs the service's alarm until `stop`, and plays each match with `play(m)` => 'aa' | 'aba' | 'walk-a' | 'nobody'
function run(s, play, stop = () => false, log = []) {
  let now = D0;
  for (let i = 0; i < 5000; i++) {
    const t = L.wake(s, now); if (!t || stop(s, now)) return [now, log]; assert.ok(t > now); now = t;
    for (const m of s.cur?.ms || []) if (!m.done && now >= m.at && !m.did) { const r = play(m); if (r === 'nobody') continue; m.did = 1;
      if (r.startsWith('walk-')) { const k = r.at(-1); L.here(s, m[k], { match: m.id }, now); m.keep = k; continue; }
      L.here(s, m.a, { match: m.id, room: 'ABCDEF' }, now); for (const k of ['a', 'b']) L.here(s, m[k], { match: m.id, code: 'ABCDEF', rounds: r, playing: true }, now); }
    for (const m of s.cur?.ms || []) if (m.keep && !m.done) L.here(s, m[m.keep], { match: m.id }, now);
    log.push(...L.tick(s, now, rnd).map(o => ({ ...o, now })));
  }
  assert.fail('never ends');
}
test('dates in Israel, also across the clock change', () => { assert.equal(new Date(L.at('2027-01-04', 1200)).toISOString(), '2027-01-04T18:00:00.000Z'); assert.equal(new Date(L.at('2027-07-04', 1200)).toISOString(), '2027-07-04T17:00:00.000Z'); assert.equal(L.clock(L.at('2027-03-26', 1260)), '21:00'); assert.equal(L.addDays('2027-02-27', 2), '2027-03-01'); });
test('calendar: nine matches each, one a day, on the agreed days, on the hour from 20 to 23', () => {
  const s = fresh(), ms = s.cur.ms; assert.equal(ms.length, 45); assert.equal(new Set(ms.map(m => [m.a, m.b].sort().join())).size, 45);
  for (const d of L.ROUND_DAYS) assert.equal(new Set(ms.filter(m => m.day === d).flatMap(m => [m.a, m.b])).size, 10);
  const hours = new Set(ms.map(m => L.clock(m.at))); assert.deepEqual([...hours].sort(), ['20:00', '21:00', '22:00', '23:00']);
  for (const m of ms) assert.equal(L.dateOf(m.at), L.addDays('2027-01-04', m.day - 1));
  for (let n = 2; n <= 10; n++) assert.equal(L.roundRobin(P.slice(0, n)).flat().length, n * (n - 1) / 2);
});
test('whole tournaments with random results always reach a champion on day 14, and the next one starts 5 days later', () => {
  let ties = 0, multi = 0;
  for (let sd = 1; sd <= 150; sd++) {
    const s = fresh(sd), [, log] = run(s, () => ['aa', 'aba', 'bab', 'bb', 'baa', 'abb', 'walk-a', 'walk-b', 'nobody'][rnd(9)], s => s.cur.phase === 'over'), c = s.cur;
    assert.equal(c.phase, 'over'); assert.equal(c.top.length, 4); assert.equal(new Set(c.top).size, 4); const f = c.ms.at(-1); assert.equal(f.stage, 'F'); assert.equal(c.champ, f.win); assert.ok(c.top.includes(c.champ));
    assert.equal(L.dateOf(f.at), '2027-01-17'); assert.equal(s.next, '2027-01-22'); for (const m of c.ms.filter(m => m.stage === 'S')) assert.equal(L.dateOf(m.at), '2027-01-16');
    const t = L.table(c, P), p4 = t[3].pts; for (const r of t) { if (r.pts > p4) assert.ok(c.top.includes(r.id)); if (r.pts < p4) assert.ok(!c.top.includes(r.id)); }
    const T = c.ms.filter(m => m.stage === 'T'); if (t[4].pts === p4) { ties++; const n = t.filter(r => r.pts === p4).length; if (n > 2) multi++; assert.equal(T.length, n * (n - 1) / 2); for (const m of T) assert.equal(L.dateOf(m.at), '2027-01-15'); const at = T.flatMap(m => [m.a + m.at, m.b + m.at]); assert.equal(new Set(at).size, at.length); } else assert.equal(T.length, 0);
    for (const m of c.ms.filter(m => m.stage === 'L')) for (const k of ['a', 'b']) assert.equal(log.filter(o => o.tag === m.id && o.to.includes(m[k]) && /30 minutes/.test(o.title)).length, 1);
  }
  assert.ok(ties > 20 && multi > 5, `${ties} ${multi}`);
});
test('points: 2-0 gives 2, 2-1 gives 1, losing gives 0', () => { const s = fresh(); run(s, m => m.a < m.b ? 'aa' : 'bab', s => s.cur.phase !== 'league'); const t = L.table(s.cur, P); let pts = 0; for (const m of s.cur.ms.filter(m => m.stage === 'L')) pts += m.score.includes(1) ? 1 : 2; assert.equal(t.reduce((n, r) => n + r.pts, 0), pts); });
const first = s => s.cur.ms.find(m => m.day === 1);
test('no-show: at 5 minutes the one who is there wins 2-0, not before', () => {
  const s = fresh(), m = first(s); let n = m.at - 2 * M; for (; n < m.at + 5 * M; n += 5000) { L.here(s, m.a, { match: m.id }, n); L.tick(s, n, rnd); assert.ok(!m.done); }
  L.here(s, m.a, { match: m.id }, n); L.tick(s, n, rnd); assert.deepEqual([m.done, m.win, m.score, m.how], [true, m.a, [2, 0], 'walkover']);
});
test('arriving at minute 4 is on time, and leaving before the hour does not count as present', () => {
  const s = fresh(), m = first(s); for (let n = m.at - 9 * M; n < m.at - 5 * M; n += 5000) L.here(s, m.a, { match: m.id }, n); for (let n = m.at + 4 * M; n <= m.at + 5 * M; n += 5000) { L.here(s, m.b, { match: m.id }, n); L.tick(s, n, rnd); } assert.equal(m.win, m.b);
});
test('both there but not connected: nobody loses', () => { const s = fresh(), m = first(s); for (let n = m.at; n < m.at + 12 * M; n += 5000) { for (const k of 'ab') L.here(s, m[k], { match: m.id }, n); L.tick(s, n, rnd); } assert.ok(!m.done); });
test('dropping out mid-fight: the score is kept, and the rival has 5 minutes to come back', () => {
  const s = fresh(), m = first(s), go = (k, n, o) => L.here(s, m[k], { match: m.id, ...o }, n); let n = m.at; go('a', n, { room: 'AAAAAA' });
  for (; n < m.at + 7 * M; n += 10000) { for (const k of 'ab') go(k, n, { code: 'AAAAAA', rounds: n > m.at + M ? 'b' : '', playing: true }); L.tick(s, n, rnd); } assert.ok(!m.done);
  const drop = n; go('a', n, { room: 'BBBBBB' }); assert.equal(L.room(s, m.b, m.id, n).rounds, 'b'); for (; n < drop + 5 * M; n += 5000) { go('a', n, {}); L.tick(s, n, rnd); } assert.ok(!m.done); go('a', n + 1, {}); L.tick(s, n + 1, rnd); assert.equal(m.win, m.a);
});
test('result: needs both phones, or one plus a minute of silence; contradictory phones replay', () => {
  for (const mode of ['both', 'lone', 'clash']) { const s = fresh(), m = first(s), n = m.at, go = (k, t, r) => L.here(s, m[k], { match: m.id, code: 'AAAAAA', rounds: r, playing: true }, t); L.here(s, m.a, { match: m.id, room: 'AAAAAA' }, n); go('a', n + M, 'ab'); go('b', n + M, 'ab');
    if (mode === 'clash') { go('a', n + 2 * M, 'aba'); go('b', n + 2 * M, 'abb'); assert.ok(!m.done); assert.equal(m.rounds, 'ab'); assert.equal(m.code, ''); continue; }
    go('a', n + 2 * M, 'aba'); L.tick(s, n + 2 * M, rnd); assert.ok(!m.done); if (mode === 'both') go('b', n + 2 * M + 1, 'aba'); else L.tick(s, n + 3 * M, rnd); assert.ok(m.done); assert.deepEqual(m.score, [2, 1]); }
});
test('another time only with both agreeing, same day, and not for strangers', () => {
  const s = fresh(), m = first(s), d = L.dateOf(m.at), t = L.at(d, 18 * 60 + 30), old = m.at, other = P.find(p => p !== m.a && p !== m.b), bad = f => assert.throws(f, L.Oops);
  bad(() => L.ask(s, other, { match: m.id, time: t }, D0)); bad(() => L.ask(s, m.a, { match: m.id, time: L.at(L.addDays(d, 1), 1200) }, D0)); L.ask(s, m.a, { match: m.id, time: t }, D0); assert.equal(m.at, old);
  bad(() => L.answer(s, m.a, { match: m.id, yes: true, time: t }, D0)); bad(() => L.answer(s, m.b, { match: m.id, yes: true, time: t + M }, D0)); L.answer(s, m.b, { match: m.id, yes: false }, D0); assert.equal(m.at, old);
  L.ask(s, m.b, { match: m.id, time: t }, D0); L.answer(s, m.a, { match: m.id, yes: true, time: t }, D0); assert.equal(m.at, t); assert.equal(m.dead, t + L.WAIT); L.tick(s, t - 30 * M, rnd); assert.ok(m.told.half);
});
test('only the organiser starts and cancels; a cancelled one does not come back by itself', () => { const s = L.empty(P); assert.throws(() => L.start(s, 'roy', { date: '2027-01-04' }, D0, rnd, 'thomy'), L.Oops); assert.throws(() => L.start(s, 'thomy', { date: '2027-01-03' }, D0, rnd, 'thomy'), L.Oops); L.start(s, 'thomy', { date: '2027-01-04' }, D0, rnd, 'thomy'); assert.throws(() => L.start(s, 'thomy', { date: '2027-01-05' }, D0, rnd, 'thomy'), L.Oops); L.cancel(s, 'thomy', 'thomy'); assert.equal(L.wake(s, D0), null); });
test('the next tournament is created the day before it starts', () => { const s = fresh(3); run(s, () => 'aa', s => s.n === 2); assert.equal(s.cur.n, 2); assert.equal(s.cur.start, '2027-01-22'); assert.equal(s.past.length, 1); });
