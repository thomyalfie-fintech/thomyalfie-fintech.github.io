// Tournament rules. Pure: receives the state, the time and the dice, and never looks at the clock
// or the network, so a whole tournament can be replayed in a test (test/league.test.js).
export const TZ = 'Asia/Jerusalem';
export const MIN = 60000, WAIT = 5 * MIN, EARLY = 10 * MIN;      // how long a rival is waited for; how early the room opens
const SEEN = 75000, LIVE = 30000, LONE = 60000;
export const ROUND_DAYS = [1, 2, 3, 4, 6, 7, 8, 9, 11];           // the nine league days; 5, 10 and 12 are rest days
export const TIE_DAY = 12, SEMI_DAY = 13, FINAL_DAY = 14, PAUSE = 5;
export const HOURS = [20, 21, 22, 23];

/* ---------- dates ---------- */
const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' });
const parts = ms => Object.fromEntries(fmt.formatToParts(ms).map(p => [p.type, p.value]));
export const dateOf = ms => { const p = parts(ms); return `${p.year}-${p.month}-${p.day}`; };
export const clock = ms => { const p = parts(ms); return `${p.hour}:${p.minute}`; };
export const addDays = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
// the instant at which the wall clock in TZ shows that date and minute of the day
export function at(date, minute) {
  const want = Date.parse(date + 'T00:00:00Z') + minute * MIN; let t = want;
  for (let i = 0; i < 3; i++) { const p = parts(t); t += want - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`); }
  return t;
}
const realDate = d => typeof d === 'string' && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && addDays(d, 0) === d;

/* ---------- a season ---------- */
const shuffle = (a, rnd) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
// everyone against everyone: list of rounds, each one a list of pairs
export function roundRobin(ids) {
  const p = ids.length % 2 ? [...ids, null] : [...ids], n = p.length, out = [];
  for (let r = 0; r < n - 1; r++) { const day = []; for (let i = 0; i < n / 2; i++) { const a = p[i], b = p[n - 1 - i]; if (a && b) day.push((r + i) % 2 ? [b, a] : [a, b]); } out.push(day); p.splice(1, 0, p.pop()); }
  return out;
}
export const empty = players => ({ v: 1, players, n: 0, cur: null, next: null, past: [] });
const add = (c, stage, day, a, b, t) => { const m = { id: `${c.n}-${c.ms.length + 1}`, stage, day, a, b, at: t, done: false, rounds: '', claim: { a: '', b: '' }, here: { a: 0, b: 0 }, live: { a: 0, b: 0 }, full: { a: 0, b: 0 }, dead: t + WAIT, code: '', told: {} }; c.ms.push(m); return m; };
export function begin(s, date, rnd) {
  const c = s.cur = { n: ++s.n, start: date, phase: 'league', ms: [], lots: shuffle(s.players, rnd), top: null, champ: null }; s.next = null;
  roundRobin(shuffle(s.players, rnd)).forEach((day, r) => day.forEach(([a, b]) => add(c, 'L', ROUND_DAYS[r], a, b, at(addDays(date, ROUND_DAYS[r] - 1), HOURS[rnd(HOURS.length)] * 60))));
  return c;
}

/* ---------- points ---------- */
export const count = r => [[...r].filter(x => x === 'a').length, [...r].filter(x => x === 'b').length];
const complete = r => Math.max(...count(r)) === 2;
const valid = r => typeof r === 'string' && /^[ab]{0,3}$/.test(r) && !complete(r.slice(0, -1));
export function table(c, players, stage = 'L') {
  const t = Object.fromEntries(players.map(id => [id, { id, played: 0, won: 0, pts: 0, rw: 0, rl: 0 }]));
  for (const m of c.ms) {
    if (m.stage !== stage || !m.done || !t[m.a] || !t[m.b]) continue; const [x, y] = m.score;
    for (const [id, w, l] of [[m.a, x, y], [m.b, y, x]]) { const r = t[id]; r.played++; r.rw += w; r.rl += l; if (m.win === id) { r.won++; r.pts += l ? 1 : 2; } }
  }
  const lot = id => c.lots.indexOf(id);
  return Object.values(t).sort((p, q) => q.pts - p.pts || q.rw - p.rw || p.rl - q.rl || lot(p.id) - lot(q.id));
}
// who is through to the semifinals, or who still has to play for it
export function cut(c, players) {
  const t = table(c, players), p4 = t[3].pts; if (t.length < 5 || t[4].pts !== p4) return { through: t.slice(0, 4).map(r => r.id), tied: [] };
  return { through: t.filter(r => r.pts > p4).map(r => r.id), tied: t.filter(r => r.pts === p4).map(r => r.id) };
}
const dayDate = (c, day) => addDays(c.start, day - 1);

function finish(c, m, rounds, how, win) { m.done = true; m.how = how; m.rounds = rounds; m.score = count(rounds); m.win = win === undefined ? (m.score[0] > m.score[1] ? m.a : m.b) : win; m.ask = null; m.code = ''; }
const walk = (c, m, side) => finish(c, m, side + side, 'walkover');
// nobody came: no points. In a knockout match somebody has to go on, so the better one in the league does
function nobody(c, m, players) {
  const ko = m.stage === 'S' || m.stage === 'F', t = ko && table(c, players).map(r => r.id);
  finish(c, m, '', 'nobody', ko ? [m.a, m.b].sort((x, y) => t.indexOf(x) - t.indexOf(y))[0] : null); if (!ko) m.score = [0, 2].map(() => 0);
}

/* ---------- what happens as time goes by ---------- */
const NAME = id => id[0].toUpperCase() + id.slice(1);
const STAGE = { L: 'League match', T: 'Tie-break', S: 'Semifinal', F: 'The final' };
const both = m => [[m.a, m.b], [m.b, m.a]];
const closes = (c, m) => at(addDays(dateOf(m.at), 1), 180); // 03:00 of the next day
const marks = m => [['day', at(dateOf(m.at), 600)], ['half', m.at - 30 * MIN], ['now', m.at]];

export function tick(s, now, rnd) {
  const out = [], tell = (to, title, body, tag) => out.push({ to: [].concat(to), title, body, tag }), c = s.cur;
  if (s.mail) { out.push(...s.mail.filter(x => x.at <= now).map(x => x.msg)); s.mail = s.mail.filter(x => x.at > now); }
  if (c) {
    for (const m of c.ms) if (!m.done) {
      for (const [k, t] of marks(m)) {
        if (now < t || m.told[k]) continue; m.told[k] = 1;
        if (now - t > (k === 'day' ? 8 * 60 : 4) * MIN || (k === 'day' && m.at - now < 45 * MIN)) continue; // too late to be useful
        for (const [me, foe] of both(m)) k === 'day' ? tell(me, `${STAGE[m.stage]} today at ${clock(m.at)}`, `You fight ${NAME(foe)}. Need another time? Ask in the game.`, m.id)
          : k === 'half' ? tell(me, `You fight ${NAME(foe)} in 30 minutes`, `${STAGE[m.stage]} at ${clock(m.at)}. Get ready!`, m.id)
            : tell(me, `${NAME(foe)} is your rival: fight now!`, 'Enter the game. You have 5 minutes, then the match is lost 2-0.', m.id);
      }
      if (m.ask && now >= m.at) m.ask = null;
      if (now >= m.at) settle(s, c, m, now, tell);
    }
    advance(s, c, now, rnd, tell);
  }
  if (s.next && !s.stopped && now >= at(addDays(s.next, -1), 600)) { const d = s.next > dateOf(now) ? s.next : addDays(dateOf(now), 1); begin(s, d, rnd); tell(s.players, 'A new tournament starts tomorrow', 'Your nine matches are ready. Open the game to see them.', 'season'); }
  return out;
}

function settle(s, c, m, now, tell) {
  // one phone told the whole result and the other one went silent: believe it after a minute
  for (const k of ['a', 'b']) { const o = k === 'a' ? 'b' : 'a'; if (m.full[k] && now >= m.full[k] + LONE && m.claim[k].startsWith(m.claim[o])) return finish(c, m, m.claim[k], 'played'); }
  if (m.full.a || m.full.b) return;
  const shut = closes(c, m);
  if (now < shut && (!m.dead || now < m.dead)) return;
  if (now < shut && ['a', 'b'].every(k => m.live[k] && now - m.live[k] < LIVE)) { m.dead = now + MIN; return; }
  const end = m.dead ? Math.min(m.dead, now) : now, open = Math.max(m.at, m.dead ? m.dead - WAIT : 0), last = k => Math.max(m.here[k], m.live[k]);
  const here = k => last(k) >= end - SEEN, seen = k => last(k) >= open;
  let w = here('a') !== here('b') ? (here('a') ? 'a' : 'b') : null;
  if (!w && here('a') && now < shut) { m.dead = now + WAIT; return; }              // both are there and cannot connect: more time
  if (!w && seen('a') !== seen('b')) w = seen('a') ? 'a' : 'b';
  if (w) { walk(c, m, w); const [won, lost] = w === 'a' ? [m.a, m.b] : [m.b, m.a]; tell(won, 'You win 2-0', `${NAME(lost)} did not show up in time.`, m.id); tell(lost, 'Match lost 2-0', `${NAME(won)} waited 5 minutes for you.`, m.id); return; }
  if (now < shut && seen('a')) { m.dead = 0; return; }                              // both came and both left: still open until the night ends
  nobody(c, m, s.players); tell([m.a, m.b], 'Match closed', m.win ? `Nobody played it. ${NAME(m.win)} goes through, with the better league position.` : 'Nobody played it, so there are no points.', m.id);
}

function advance(s, c, now, rnd, tell) {
  const left = st => c.ms.some(m => m.stage === st && !m.done), hour = () => HOURS[rnd(HOURS.length)] * 60;
  // if the night ran late or the service slept, never schedule in the past
  const slot = (day, min) => { let d = dayDate(c, day), t = at(d, min); while (t < now + 30 * MIN) { d = addDays(d, 1); t = at(d, min); } return t; };
  if (c.phase === 'league' && !left('L')) {
    const k = cut(c, s.players);
    if (k.tied.length) {
      c.phase = 'tie'; c.tied = k.tied; c.through = k.through; const rr = roundRobin(shuffle(k.tied, rnd)), gap = rr.length > 1 ? Math.floor(Math.min(30, 180 / (rr.length - 1)) / 5) * 5 : 0, one = hour();
      rr.forEach((r, i) => r.forEach(([a, b]) => add(c, 'T', TIE_DAY, a, b, slot(TIE_DAY, rr.length > 1 ? 1200 + i * gap : one))));
      tell(k.tied, 'You are in the tie-break', `${k.tied.map(NAME).join(', ')}: ${4 - k.through.length === 1 ? 'one place' : 4 - k.through.length + ' places'} left in the semifinals.`, 'stage');
    } else { c.top = k.through; }
  }
  if (c.phase === 'tie' && !left('T')) {
    const all = table(c, s.players), rw = id => all.find(r => r.id === id).rw, lot = id => c.lots.indexOf(id);
    const t = table(c, c.tied, 'T').sort((p, q) => q.pts - p.pts || q.rw - p.rw || rw(q.id) - rw(p.id) || lot(p.id) - lot(q.id)).map(r => r.id); c.top = [...c.through, ...t.slice(0, 4 - c.through.length)];
  }
  if (c.top && (c.phase === 'league' || c.phase === 'tie')) {
    c.phase = 'semis'; const d = shuffle(c.top, rnd);
    for (const [a, b] of [[d[0], d[1]], [d[2], d[3]]]) { const m = add(c, 'S', SEMI_DAY, a, b, slot(SEMI_DAY, hour())); for (const [me, foe] of both(m)) tell(me, 'You are in the semifinals!', `Your rival is ${NAME(foe)}, at ${clock(m.at)}.`, 'stage'); }
    tell(s.players.filter(p => !c.top.includes(p)), 'The semifinals are set', c.ms.filter(m => m.stage === 'S').map(m => `${NAME(m.a)} vs ${NAME(m.b)}`).join(' and ') + '.', 'stage');
  }
  if (c.phase === 'semis' && !left('S')) {
    c.phase = 'final'; const [a, b] = c.ms.filter(m => m.stage === 'S').map(m => m.win), late = Math.max(...c.ms.filter(m => m.stage === 'S').map(m => m.at)); let t = slot(FINAL_DAY, hour());
    if (dateOf(t) <= dateOf(late)) t = at(addDays(dateOf(late), 1), hour()); const m = add(c, 'F', FINAL_DAY, a, b, t); tell(s.players, `The final: ${NAME(a)} vs ${NAME(b)}`, `At ${clock(m.at)}.`, 'stage');
  }
  if (c.phase === 'final' && !left('F')) {
    const f = c.ms.find(m => m.stage === 'F'); c.phase = 'over'; c.champ = f.win; s.past.unshift({ n: c.n, champ: f.win, second: f.win === f.a ? f.b : f.a, date: dateOf(f.at) }); s.past.length = Math.min(s.past.length, 20);
    s.next = addDays(dateOf(f.at), PAUSE); tell(s.players, `${NAME(f.win)} is the champion!`, `The next tournament starts on ${s.next.slice(8)}/${s.next.slice(5, 7)}.`, 'stage');
  }
}

// when does something have to happen next?
export function wake(s, now) {
  const t = []; if (s.next && !s.stopped) t.push(at(addDays(s.next, -1), 600));
  for (const m of s.cur?.ms || []) if (!m.done) { for (const [k, x] of marks(m)) if (!m.told[k]) t.push(x); if (m.dead) t.push(m.dead); t.push(closes(s.cur, m)); for (const k of ['a', 'b']) if (m.full[k]) t.push(m.full[k] + LONE); }
  for (const x of s.mail || []) t.push(x.at);
  return t.length ? Math.max(now + 1000, Math.min(...t)) : null;
}

/* ---------- what each player can do. Each one returns { out } with messages to send, or throws a text for the player ---------- */
export class Oops extends Error { }
const no = t => { throw new Oops(t); };
function mine(s, id, mid) { const m = s.cur?.ms.find(x => x.id === mid); if (!m || (m.a !== id && m.b !== id)) no('That match is not yours.'); return [m, m.a === id ? 'a' : 'b']; }

export function start(s, id, { date }, now, rnd, boss) {
  if (id !== boss) no('Only the organiser can start a tournament.'); if (s.cur && s.cur.phase !== 'over') no('There is already a tournament going on.');
  if (!realDate(date) || date <= dateOf(now) || date > addDays(dateOf(now), 60)) no('Choose a day from tomorrow on.');
  s.stopped = false; begin(s, date, rnd); return [{ to: s.players, title: 'The Imber Kombat tournament is on!', body: `It starts on ${date.slice(8)}/${date.slice(5, 7)}. Open the game to see your matches.`, tag: 'season' }];
}
export function cancel(s, id, boss) { if (id !== boss) no('Only the organiser can cancel the tournament.'); const on = s.cur && s.cur.phase !== 'over'; if (on) s.cur = null; s.next = null; s.stopped = true; return on ? [{ to: s.players, title: 'Tournament cancelled', body: 'The organiser cancelled it.', tag: 'season' }] : []; }

export function ask(s, id, { match, time }, now) {
  const [m, k] = mine(s, id, match), foe = k === 'a' ? m.b : m.a; if (m.done || now >= m.at) no('This match can no longer be moved.');
  if (time === null) { if (m.ask?.by === id) m.ask = null; return []; }
  if (!Number.isInteger(time) || time % (5 * MIN)) no('Choose a time from the list.'); const d = dateOf(m.at);
  if (dateOf(time) !== d || time < at(d, 480) || time > at(d, 1410)) no('It has to be on the same day, between 08:00 and 23:30.');
  if (time < now + 10 * MIN) no('Choose a time that gives you both at least 10 minutes.'); if (time === m.at) no('The match is already at that time.');
  if (s.cur.ms.some(x => x !== m && !x.done && [x.a, x.b].some(p => p === m.a || p === m.b) && Math.abs(x.at - time) < 20 * MIN)) no('One of you has another match around that time.');
  if (m.ask && m.ask.by !== id) no(`${NAME(foe)} has already asked for another time. Answer that first.`);
  m.ask = { by: id, time }; return [{ to: [foe], title: `${NAME(id)} asks for another time`, body: `${clock(time)} instead of ${clock(m.at)}. Open the game to accept or not.`, tag: m.id + 'ask' }];
}
export function answer(s, id, { match, yes, time }, now) {
  const [m] = mine(s, id, match), q = m.ask; if (!q || q.by === id || m.done || now >= m.at || (yes && q.time !== time)) no('That request is no longer open.'); m.ask = null;
  if (!yes) return [{ to: [q.by], title: `${NAME(id)} cannot change the time`, body: `The match stays at ${clock(m.at)}.`, tag: m.id + 'ask' }];
  if (q.time < now + MIN) no('That time has already passed.');
  m.at = q.time; m.dead = m.at + WAIT; m.told = { day: 1 }; return [{ to: [q.by], title: `${NAME(id)} accepts`, body: `You now fight at ${clock(m.at)}.`, tag: m.id + 'ask' }];
}

// A phone in the match room says "I am here" every few seconds. Side a opens the room, side b follows its code.
export function here(s, id, d, now) {
  const [m, k] = mine(s, id, d.match), o = k === 'a' ? 'b' : 'a'; if (m.done) return; if (now < m.at - EARLY) no('The room opens 10 minutes before the match.');
  m.here[k] = now; if (!m.dead && now >= m.at) m.dead = now + WAIT;
  if (d.room && k === 'a' && /^[A-Z0-9]{6}$/.test(d.room) && d.room !== m.code && !m.full.a && !m.full.b) { const [x, y] = [m.claim.a, m.claim.b]; m.rounds = x.length > y.length ? x : y; m.claim = { a: m.rounds, b: m.rounds }; m.code = d.room; }
  const was = m.live[k]; m.live[k] = d.playing ? now : 0; if (was && !d.playing) m.dead = Math.max(m.dead, now + WAIT, m.at + WAIT);
  if (d.code && d.code === m.code && valid(d.rounds) && d.rounds.startsWith(m.claim[k]) && d.rounds.startsWith(m.rounds)) {
    m.claim[k] = d.rounds; const mineR = m.claim[k], his = m.claim[o];
    if (!mineR.startsWith(his) && !his.startsWith(mineR)) { m.claim = { a: m.rounds, b: m.rounds }; m.full = { a: 0, b: 0 }; m.code = ''; m.clash = (m.clash || 0) + 1; } // the phones disagree: that round is played again
    else { m.rounds = mineR.length < his.length ? mineR : his; if (complete(mineR)) m.full[k] ||= now; if (complete(mineR) && mineR === his) finish(s.cur, m, mineR, 'played'); }
  }
}

// a message to be sent a little later, by the same alarm that sends all the others
export function later(s, at, msg) { (s.mail ||= []).push({ at, msg }); }

/* ---------- what everyone can see ---------- */
export function view(s, now) {
  const c = s.cur; return { now, tz: TZ, next: s.stopped ? null : s.next, past: s.past, cur: c && {
    n: c.n, start: c.start, phase: c.phase, top: c.top, tied: c.tied || null, champ: c.champ, table: table(c, s.players),
    ms: c.ms.map(m => ({ id: m.id, stage: m.stage, day: m.day, a: m.a, b: m.b, at: m.at, done: m.done, score: m.score, win: m.win, how: m.how, ask: m.ask || null })),
  } };
}
export function room(s, id, mid, now) { const [m, k] = mine(s, id, mid), o = k === 'a' ? 'b' : 'a'; return { now, at: m.at, dead: m.dead, side: k, foe: m[o], foeHere: now - Math.max(m.here[o], m.live[o]) < 20000, code: m.code, rounds: m.rounds, clash: m.clash || 0, done: m.done, how: m.how, score: m.score, win: m.win }; }
