var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// worker.js
import { DurableObject } from "cloudflare:workers";

// league.js
var TZ = "Asia/Jerusalem";
var MIN = 6e4;
var WAIT = 5 * MIN;
var EARLY = 10 * MIN;
var SEEN = 75e3;
var LIVE = 3e4;
var LONE = 6e4;
var ROUND_DAYS = [1, 2, 3, 4, 6, 7, 8, 9, 11];
var TIE_DAY = 12;
var SEMI_DAY = 13;
var FINAL_DAY = 14;
var PAUSE = 5;
var HOURS = [20, 21, 22, 23];
var fmt = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
var parts = /* @__PURE__ */ __name((ms) => Object.fromEntries(fmt.formatToParts(ms).map((p) => [p.type, p.value])), "parts");
var dateOf = /* @__PURE__ */ __name((ms) => {
  const p = parts(ms);
  return `${p.year}-${p.month}-${p.day}`;
}, "dateOf");
var clock = /* @__PURE__ */ __name((ms) => {
  const p = parts(ms);
  return `${p.hour}:${p.minute}`;
}, "clock");
var addDays = /* @__PURE__ */ __name((d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10), "addDays");
function at(date, minute) {
  const want = Date.parse(date + "T00:00:00Z") + minute * MIN;
  let t = want;
  for (let i = 0; i < 3; i++) {
    const p = parts(t);
    t += want - Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  }
  return t;
}
__name(at, "at");
var realDate = /* @__PURE__ */ __name((d) => typeof d === "string" && /^\d{4}-\d\d-\d\d$/.test(d) && !isNaN(Date.parse(d)) && addDays(d, 0) === d, "realDate");
var shuffle = /* @__PURE__ */ __name((a, rnd2) => {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) {
    const j = rnd2(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}, "shuffle");
function roundRobin(ids) {
  const p = ids.length % 2 ? [...ids, null] : [...ids], n = p.length, out = [];
  for (let r = 0; r < n - 1; r++) {
    const day = [];
    for (let i = 0; i < n / 2; i++) {
      const a = p[i], b = p[n - 1 - i];
      if (a && b) day.push((r + i) % 2 ? [b, a] : [a, b]);
    }
    out.push(day);
    p.splice(1, 0, p.pop());
  }
  return out;
}
__name(roundRobin, "roundRobin");
var empty = /* @__PURE__ */ __name((players) => ({ v: 1, players, n: 0, cur: null, next: null, past: [] }), "empty");
var add = /* @__PURE__ */ __name((c, stage, day, a, b, t) => {
  const m = { id: `${c.n}-${c.ms.length + 1}`, stage, day, a, b, at: t, done: false, rounds: "", claim: { a: "", b: "" }, here: { a: 0, b: 0 }, live: { a: 0, b: 0 }, full: { a: 0, b: 0 }, dead: t + WAIT, code: "", told: {} };
  c.ms.push(m);
  return m;
}, "add");
function begin(s, date, rnd2) {
  const c = s.cur = { n: ++s.n, start: date, phase: "league", ms: [], lots: shuffle(s.players, rnd2), top: null, champ: null };
  s.next = null;
  roundRobin(shuffle(s.players, rnd2)).forEach((day, r) => day.forEach(([a, b]) => add(c, "L", ROUND_DAYS[r], a, b, at(addDays(date, ROUND_DAYS[r] - 1), HOURS[rnd2(HOURS.length)] * 60))));
  return c;
}
__name(begin, "begin");
var count = /* @__PURE__ */ __name((r) => [[...r].filter((x) => x === "a").length, [...r].filter((x) => x === "b").length], "count");
var complete = /* @__PURE__ */ __name((r) => Math.max(...count(r)) === 2, "complete");
var valid = /* @__PURE__ */ __name((r) => typeof r === "string" && /^[ab]{0,3}$/.test(r) && !complete(r.slice(0, -1)), "valid");
function table(c, players, stage = "L") {
  const t = Object.fromEntries(players.map((id) => [id, { id, played: 0, won: 0, pts: 0, rw: 0, rl: 0 }]));
  for (const m of c.ms) {
    if (m.stage !== stage || !m.done || !t[m.a] || !t[m.b]) continue;
    const [x, y] = m.score;
    for (const [id, w, l] of [[m.a, x, y], [m.b, y, x]]) {
      const r = t[id];
      r.played++;
      r.rw += w;
      r.rl += l;
      if (m.win === id) {
        r.won++;
        r.pts += l ? 1 : 2;
      }
    }
  }
  const lot = /* @__PURE__ */ __name((id) => c.lots.indexOf(id), "lot");
  return Object.values(t).sort((p, q) => q.pts - p.pts || q.rw - p.rw || p.rl - q.rl || lot(p.id) - lot(q.id));
}
__name(table, "table");
function cut(c, players) {
  const t = table(c, players), p4 = t[3].pts;
  if (t.length < 5 || t[4].pts !== p4) return { through: t.slice(0, 4).map((r) => r.id), tied: [] };
  return { through: t.filter((r) => r.pts > p4).map((r) => r.id), tied: t.filter((r) => r.pts === p4).map((r) => r.id) };
}
__name(cut, "cut");
var dayDate = /* @__PURE__ */ __name((c, day) => addDays(c.start, day - 1), "dayDate");
function finish(c, m, rounds, how, win) {
  m.done = true;
  m.how = how;
  m.rounds = rounds;
  m.score = count(rounds);
  m.win = win === void 0 ? m.score[0] > m.score[1] ? m.a : m.b : win;
  m.ask = null;
  m.code = "";
}
__name(finish, "finish");
var walk = /* @__PURE__ */ __name((c, m, side) => finish(c, m, side + side, "walkover"), "walk");
function nobody(c, m, players) {
  const ko = m.stage === "S" || m.stage === "F", t = ko && table(c, players).map((r) => r.id);
  finish(c, m, "", "nobody", ko ? [m.a, m.b].sort((x, y) => t.indexOf(x) - t.indexOf(y))[0] : null);
  if (!ko) m.score = [0, 2].map(() => 0);
}
__name(nobody, "nobody");
var NAME = /* @__PURE__ */ __name((id) => id[0].toUpperCase() + id.slice(1), "NAME");
var STAGE = { L: "League match", T: "Tie-break", S: "Semifinal", F: "The final" };
var both = /* @__PURE__ */ __name((m) => [[m.a, m.b], [m.b, m.a]], "both");
var closes = /* @__PURE__ */ __name((c, m) => at(addDays(dateOf(m.at), 1), 180), "closes");
var marks = /* @__PURE__ */ __name((m) => [["day", at(dateOf(m.at), 600)], ["half", m.at - 30 * MIN], ["now", m.at]], "marks");
function tick(s, now, rnd2) {
  const out = [], tell = /* @__PURE__ */ __name((to, title, body, tag) => out.push({ to: [].concat(to), title, body, tag }), "tell"), c = s.cur;
  if (s.mail) {
    out.push(...s.mail.filter((x) => x.at <= now).map((x) => x.msg));
    s.mail = s.mail.filter((x) => x.at > now);
  }
  if (c) {
    for (const m of c.ms) if (!m.done) {
      for (const [k, t] of marks(m)) {
        if (now < t || m.told[k]) continue;
        m.told[k] = 1;
        if (now - t > (k === "day" ? 8 * 60 : 4) * MIN || k === "day" && m.at - now < 45 * MIN) continue;
        for (const [me, foe] of both(m)) k === "day" ? tell(me, `${STAGE[m.stage]} today at ${clock(m.at)}`, `You fight ${NAME(foe)}. Need another time? Ask in the game.`, m.id) : k === "half" ? tell(me, `You fight ${NAME(foe)} in 30 minutes`, `${STAGE[m.stage]} at ${clock(m.at)}. Get ready!`, m.id) : tell(me, `${NAME(foe)} is your rival: fight now!`, "Enter the game. You have 5 minutes, then the match is lost 2-0.", m.id);
      }
      if (m.ask && now >= m.at) m.ask = null;
      if (now >= m.at) settle(s, c, m, now, tell);
    }
    advance(s, c, now, rnd2, tell);
  }
  if (s.next && !s.stopped && now >= at(addDays(s.next, -1), 600)) {
    const d = s.next > dateOf(now) ? s.next : addDays(dateOf(now), 1);
    begin(s, d, rnd2);
    tell(s.players, "A new tournament starts tomorrow", "Your nine matches are ready. Open the game to see them.", "season");
  }
  return out;
}
__name(tick, "tick");
function settle(s, c, m, now, tell) {
  for (const k of ["a", "b"]) {
    const o = k === "a" ? "b" : "a";
    if (m.full[k] && now >= m.full[k] + LONE && m.claim[k].startsWith(m.claim[o])) return finish(c, m, m.claim[k], "played");
  }
  if (m.full.a || m.full.b) return;
  const shut = closes(c, m);
  if (now < shut && (!m.dead || now < m.dead)) return;
  if (now < shut && ["a", "b"].every((k) => m.live[k] && now - m.live[k] < LIVE)) {
    m.dead = now + MIN;
    return;
  }
  const end = m.dead ? Math.min(m.dead, now) : now, open = Math.max(m.at, m.dead ? m.dead - WAIT : 0), last = /* @__PURE__ */ __name((k) => Math.max(m.here[k], m.live[k]), "last");
  const here2 = /* @__PURE__ */ __name((k) => last(k) >= end - SEEN, "here"), seen = /* @__PURE__ */ __name((k) => last(k) >= open, "seen");
  let w = here2("a") !== here2("b") ? here2("a") ? "a" : "b" : null;
  if (!w && here2("a") && now < shut) {
    m.dead = now + WAIT;
    return;
  }
  if (!w && seen("a") !== seen("b")) w = seen("a") ? "a" : "b";
  if (w) {
    walk(c, m, w);
    const [won, lost] = w === "a" ? [m.a, m.b] : [m.b, m.a];
    tell(won, "You win 2-0", `${NAME(lost)} did not show up in time.`, m.id);
    tell(lost, "Match lost 2-0", `${NAME(won)} waited 5 minutes for you.`, m.id);
    return;
  }
  if (now < shut && seen("a")) {
    m.dead = 0;
    return;
  }
  nobody(c, m, s.players);
  tell([m.a, m.b], "Match closed", m.win ? `Nobody played it. ${NAME(m.win)} goes through, with the better league position.` : "Nobody played it, so there are no points.", m.id);
}
__name(settle, "settle");
function advance(s, c, now, rnd2, tell) {
  const left = /* @__PURE__ */ __name((st) => c.ms.some((m) => m.stage === st && !m.done), "left"), hour = /* @__PURE__ */ __name(() => HOURS[rnd2(HOURS.length)] * 60, "hour");
  const slot = /* @__PURE__ */ __name((day, min) => {
    let d = dayDate(c, day), t = at(d, min);
    while (t < now + 30 * MIN) {
      d = addDays(d, 1);
      t = at(d, min);
    }
    return t;
  }, "slot");
  if (c.phase === "league" && !left("L")) {
    const k = cut(c, s.players);
    if (k.tied.length) {
      c.phase = "tie";
      c.tied = k.tied;
      c.through = k.through;
      const rr = roundRobin(shuffle(k.tied, rnd2)), gap = rr.length > 1 ? Math.floor(Math.min(30, 180 / (rr.length - 1)) / 5) * 5 : 0, one = hour();
      rr.forEach((r, i) => r.forEach(([a, b]) => add(c, "T", TIE_DAY, a, b, slot(TIE_DAY, rr.length > 1 ? 1200 + i * gap : one))));
      tell(k.tied, "You are in the tie-break", `${k.tied.map(NAME).join(", ")}: ${4 - k.through.length === 1 ? "one place" : 4 - k.through.length + " places"} left in the semifinals.`, "stage");
    } else {
      c.top = k.through;
    }
  }
  if (c.phase === "tie" && !left("T")) {
    const all = table(c, s.players), rw = /* @__PURE__ */ __name((id) => all.find((r) => r.id === id).rw, "rw"), lot = /* @__PURE__ */ __name((id) => c.lots.indexOf(id), "lot");
    const t = table(c, c.tied, "T").sort((p, q) => q.pts - p.pts || q.rw - p.rw || rw(q.id) - rw(p.id) || lot(p.id) - lot(q.id)).map((r) => r.id);
    c.top = [...c.through, ...t.slice(0, 4 - c.through.length)];
  }
  if (c.top && (c.phase === "league" || c.phase === "tie")) {
    c.phase = "semis";
    const d = shuffle(c.top, rnd2);
    for (const [a, b] of [[d[0], d[1]], [d[2], d[3]]]) {
      const m = add(c, "S", SEMI_DAY, a, b, slot(SEMI_DAY, hour()));
      for (const [me, foe] of both(m)) tell(me, "You are in the semifinals!", `Your rival is ${NAME(foe)}, at ${clock(m.at)}.`, "stage");
    }
    tell(s.players.filter((p) => !c.top.includes(p)), "The semifinals are set", c.ms.filter((m) => m.stage === "S").map((m) => `${NAME(m.a)} vs ${NAME(m.b)}`).join(" and ") + ".", "stage");
  }
  if (c.phase === "semis" && !left("S")) {
    c.phase = "final";
    const [a, b] = c.ms.filter((m2) => m2.stage === "S").map((m2) => m2.win), late = Math.max(...c.ms.filter((m2) => m2.stage === "S").map((m2) => m2.at));
    let t = slot(FINAL_DAY, hour());
    if (dateOf(t) <= dateOf(late)) t = at(addDays(dateOf(late), 1), hour());
    const m = add(c, "F", FINAL_DAY, a, b, t);
    tell(s.players, `The final: ${NAME(a)} vs ${NAME(b)}`, `At ${clock(m.at)}.`, "stage");
  }
  if (c.phase === "final" && !left("F")) {
    const f = c.ms.find((m) => m.stage === "F");
    c.phase = "over";
    c.champ = f.win;
    s.past.unshift({ n: c.n, champ: f.win, second: f.win === f.a ? f.b : f.a, date: dateOf(f.at) });
    s.past.length = Math.min(s.past.length, 20);
    s.next = addDays(dateOf(f.at), PAUSE);
    tell(s.players, `${NAME(f.win)} is the champion!`, `The next tournament starts on ${s.next.slice(8)}/${s.next.slice(5, 7)}.`, "stage");
  }
}
__name(advance, "advance");
function wake(s, now) {
  const t = [];
  if (s.next && !s.stopped) t.push(at(addDays(s.next, -1), 600));
  for (const m of s.cur?.ms || []) if (!m.done) {
    for (const [k, x] of marks(m)) if (!m.told[k]) t.push(x);
    if (m.dead) t.push(m.dead);
    t.push(closes(s.cur, m));
    for (const k of ["a", "b"]) if (m.full[k]) t.push(m.full[k] + LONE);
  }
  for (const x of s.mail || []) t.push(x.at);
  return t.length ? Math.max(now + 1e3, Math.min(...t)) : null;
}
__name(wake, "wake");
var Oops = class extends Error {
  static {
    __name(this, "Oops");
  }
};
var no = /* @__PURE__ */ __name((t) => {
  throw new Oops(t);
}, "no");
function mine(s, id, mid) {
  const m = s.cur?.ms.find((x) => x.id === mid);
  if (!m || m.a !== id && m.b !== id) no("That match is not yours.");
  return [m, m.a === id ? "a" : "b"];
}
__name(mine, "mine");
function start(s, id, { date }, now, rnd2, boss) {
  if (id !== boss) no("Only the organiser can start a tournament.");
  if (s.cur && s.cur.phase !== "over") no("There is already a tournament going on.");
  if (!realDate(date) || date <= dateOf(now) || date > addDays(dateOf(now), 60)) no("Choose a day from tomorrow on.");
  s.stopped = false;
  begin(s, date, rnd2);
  return [{ to: s.players, title: "The Imber Kombat tournament is on!", body: `It starts on ${date.slice(8)}/${date.slice(5, 7)}. Open the game to see your matches.`, tag: "season" }];
}
__name(start, "start");
function cancel(s, id, boss) {
  if (id !== boss) no("Only the organiser can cancel the tournament.");
  const on = s.cur && s.cur.phase !== "over";
  if (on) s.cur = null;
  s.next = null;
  s.stopped = true;
  return on ? [{ to: s.players, title: "Tournament cancelled", body: "The organiser cancelled it.", tag: "season" }] : [];
}
__name(cancel, "cancel");
function ask(s, id, { match, time }, now) {
  const [m, k] = mine(s, id, match), foe = k === "a" ? m.b : m.a;
  if (m.done || now >= m.at) no("This match can no longer be moved.");
  if (time === null) {
    if (m.ask?.by === id) m.ask = null;
    return [];
  }
  if (!Number.isInteger(time) || time % (5 * MIN)) no("Choose a time from the list.");
  const d = dateOf(m.at);
  if (dateOf(time) !== d || time < at(d, 480) || time > at(d, 1410)) no("It has to be on the same day, between 08:00 and 23:30.");
  if (time < now + 10 * MIN) no("Choose a time that gives you both at least 10 minutes.");
  if (time === m.at) no("The match is already at that time.");
  if (s.cur.ms.some((x) => x !== m && !x.done && [x.a, x.b].some((p) => p === m.a || p === m.b) && Math.abs(x.at - time) < 20 * MIN)) no("One of you has another match around that time.");
  if (m.ask && m.ask.by !== id) no(`${NAME(foe)} has already asked for another time. Answer that first.`);
  m.ask = { by: id, time };
  return [{ to: [foe], title: `${NAME(id)} asks for another time`, body: `${clock(time)} instead of ${clock(m.at)}. Open the game to accept or not.`, tag: m.id + "ask" }];
}
__name(ask, "ask");
function answer(s, id, { match, yes, time }, now) {
  const [m] = mine(s, id, match), q = m.ask;
  if (!q || q.by === id || m.done || now >= m.at || yes && q.time !== time) no("That request is no longer open.");
  m.ask = null;
  if (!yes) return [{ to: [q.by], title: `${NAME(id)} cannot change the time`, body: `The match stays at ${clock(m.at)}.`, tag: m.id + "ask" }];
  if (q.time < now + MIN) no("That time has already passed.");
  m.at = q.time;
  m.dead = m.at + WAIT;
  m.told = { day: 1 };
  return [{ to: [q.by], title: `${NAME(id)} accepts`, body: `You now fight at ${clock(m.at)}.`, tag: m.id + "ask" }];
}
__name(answer, "answer");
function here(s, id, d, now) {
  const [m, k] = mine(s, id, d.match), o = k === "a" ? "b" : "a";
  if (m.done) return;
  if (now < m.at - EARLY) no("The room opens 10 minutes before the match.");
  m.here[k] = now;
  if (!m.dead && now >= m.at) m.dead = now + WAIT;
  if (d.room && k === "a" && /^[A-Z0-9]{6}$/.test(d.room) && d.room !== m.code && !m.full.a && !m.full.b) {
    const [x, y] = [m.claim.a, m.claim.b];
    m.rounds = x.length > y.length ? x : y;
    m.claim = { a: m.rounds, b: m.rounds };
    m.code = d.room;
  }
  const was = m.live[k];
  m.live[k] = d.playing ? now : 0;
  if (was && !d.playing) m.dead = Math.max(m.dead, now + WAIT, m.at + WAIT);
  if (d.code && d.code === m.code && valid(d.rounds) && d.rounds.startsWith(m.claim[k]) && d.rounds.startsWith(m.rounds)) {
    m.claim[k] = d.rounds;
    const mineR = m.claim[k], his = m.claim[o];
    if (!mineR.startsWith(his) && !his.startsWith(mineR)) {
      m.claim = { a: m.rounds, b: m.rounds };
      m.full = { a: 0, b: 0 };
      m.code = "";
      m.clash = (m.clash || 0) + 1;
    } else {
      m.rounds = mineR.length < his.length ? mineR : his;
      if (complete(mineR)) m.full[k] ||= now;
      if (complete(mineR) && mineR === his) finish(s.cur, m, mineR, "played");
    }
  }
}
__name(here, "here");
function later(s, at2, msg) {
  (s.mail ||= []).push({ at: at2, msg });
}
__name(later, "later");
function view(s, now) {
  const c = s.cur;
  return { now, tz: TZ, next: s.stopped ? null : s.next, past: s.past, cur: c && {
    n: c.n,
    start: c.start,
    phase: c.phase,
    top: c.top,
    tied: c.tied || null,
    champ: c.champ,
    table: table(c, s.players),
    ms: c.ms.map((m) => ({ id: m.id, stage: m.stage, day: m.day, a: m.a, b: m.b, at: m.at, done: m.done, score: m.score, win: m.win, how: m.how, ask: m.ask || null }))
  } };
}
__name(view, "view");
function room(s, id, mid, now) {
  const [m, k] = mine(s, id, mid), o = k === "a" ? "b" : "a";
  return { now, at: m.at, dead: m.dead, side: k, foe: m[o], foeHere: now - Math.max(m.here[o], m.live[o]) < 2e4, code: m.code, rounds: m.rounds, clash: m.clash || 0, done: m.done, how: m.how, score: m.score, win: m.win };
}
__name(room, "room");

// push.js
var te = new TextEncoder();
var cat = /* @__PURE__ */ __name((...a) => {
  const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
  let p = 0;
  for (const x of a) {
    o.set(x, p);
    p += x.length;
  }
  return o;
}, "cat");
var b64u = /* @__PURE__ */ __name((b) => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), "b64u");
var unb64u = /* @__PURE__ */ __name((s) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)), "unb64u");
var EC = { name: "ECDH", namedCurve: "P-256" };
var SIG = { name: "ECDSA", namedCurve: "P-256" };
var hkdf = /* @__PURE__ */ __name(async (salt, ikm, info, n) => new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]), n * 8)), "hkdf");
var HOSTS = [/^fcm\.googleapis\.com$/, /^(.+\.)?push\.apple\.com$/, /^updates\.push\.services\.mozilla\.com$/, /^(.+\.)?notify\.windows\.com$/];
function cleanSub(s) {
  try {
    const u = new URL(s.endpoint), { p256dh, auth } = s.keys;
    if (u.protocol !== "https:" || u.port || s.endpoint.length > 1e3 || !HOSTS.some((h) => h.test(u.hostname)) || unb64u(p256dh).length !== 65 || unb64u(auth).length !== 16) return null;
    return { endpoint: u.href, keys: { p256dh, auth } };
  } catch {
    return null;
  }
}
__name(cleanSub, "cleanSub");
async function newVapid() {
  const k = await crypto.subtle.generateKey(SIG, true, ["sign", "verify"]);
  return { pub: b64u(await crypto.subtle.exportKey("raw", k.publicKey)), jwk: await crypto.subtle.exportKey("jwk", k.privateKey) };
}
__name(newVapid, "newVapid");
async function encrypt(sub, text) {
  const ua = unb64u(sub.keys.p256dh), salt = crypto.getRandomValues(new Uint8Array(16)), me = await crypto.subtle.generateKey(EC, true, ["deriveBits"]), pub = new Uint8Array(await crypto.subtle.exportKey("raw", me.publicKey));
  const secret = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: await crypto.subtle.importKey("raw", ua, EC, false, []) }, me.privateKey, 256));
  const ikm = await hkdf(unb64u(sub.keys.auth), secret, cat(te.encode("WebPush: info\0"), ua, pub), 32), cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16), iv = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const body = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]), cat(te.encode(text), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0, 65]), pub, body);
}
__name(encrypt, "encrypt");
async function vapidHeader(v, endpoint, subject) {
  const e = /* @__PURE__ */ __name((o) => b64u(te.encode(JSON.stringify(o))), "e"), head = e({ typ: "JWT", alg: "ES256" }) + "." + e({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1e3) + 12 * 3600, sub: subject });
  const k = await crypto.subtle.importKey("jwk", v.jwk, SIG, false, ["sign"]);
  return `vapid t=${head}.${b64u(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, te.encode(head)))}, k=${v.pub}`;
}
__name(vapidHeader, "vapidHeader");
async function send(v, sub, msg, subject, ttl = 3600) {
  try {
    const r = await fetch(sub.endpoint, { method: "POST", redirect: "manual", headers: { Authorization: await vapidHeader(v, sub.endpoint, subject), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: String(ttl), Urgency: "high" }, body: await encrypt(sub, JSON.stringify(msg)) });
    await r.body?.cancel();
    return r.ok ? "ok" : r.status === 404 || r.status === 410 ? "gone" : "fail " + r.status;
  } catch {
    return "fail";
  }
}
__name(send, "send");

// ../src/keys.js
var PUB = {
  "thomy": [
    "py0O2LCTKyAmArkl4Ad3LjRqRs0vC1I2oVl3tXPDOMY",
    "oDV4mhX6JI4u2ynptd3iUfjctAKIx2roCOtCAcBsv6g"
  ],
  "gasti": [
    "kHJly6Q7pD2U3lJEPckOTz8QYTdz9CPFdQ6NiCJJPoQ",
    "0bY_dF1nMuSanVTuizzDzf6g5jV-ikQgXBTLwu-ozEY"
  ],
  "yair": [
    "beuOBsizQDS1r_Mjwiq8ydnFJMfYkx2_BTtU6T_GuFg",
    "9taKjnfyy1_YsRORoz5Uh_1F_n0l3Gd-y49v7v-wGcM"
  ],
  "roy": [
    "yR8_c_9TfkugW7buvuBElbOnPUNMuylcZ_qwLA79oGc",
    "gxeM4SixNQ9kv-trH30POIUdTmD5PFzRG9iCjp7-LmI"
  ],
  "roi": [
    "bpvu03uXo-APdEWQPHB_pSHR5EJHKmMK2anX6ws9-oI",
    "9IuaeNfOhMlpCDM0VAb47cgfOQEA3Nu53LnjDpkqSYY"
  ],
  "rotem": [
    "iXHqPk3xJSY50eOBJkewyR5p1PE8cXS0g5ggnXtLXYY",
    "EaqVI-kVDZf4poVCI-RWwvIg_GnGkhR9CthU9m4Ujho"
  ],
  "shadma": [
    "aSvqq4CEDhaB6E6gc9UFWoqrItcoSKENrAGniWTozis",
    "iGqzpNqomXDP1_licSk25hryHeYRUFbsn_KE2JyzW7k"
  ],
  "tapi": [
    "Vw2m7XmweyDxtz9d_P0u8Kyj6CoCk8LkY_lEaHxud2s",
    "r52aff0LGaXiBTSNxgtvacbx0kgVfcWwce2rqAf6PWo"
  ],
  "damian": [
    "j7tm7KmNutKEPrOEsFs_53a-XUlkhqk8-qlsPTNo8mI",
    "REQHmMXXXgtx0GVkl6jCSwTzGUJd58mIIKAWX3ReFz4"
  ],
  "polak": [
    "RZuDlGnS1knHGRVgqNGRKx71ApvP3JNqnEmT-gR36wU",
    "jegswMyELRLbDxQERs7wS1LSoe-a3B-rUHDQW8ocW98"
  ]
};

// service.js
var GAME = "https://thomyalfie-fintech.github.io/imber-kombat/";
var BOSS = "thomy";
var PLAYERS = Object.keys(PUB);
var rnd = /* @__PURE__ */ __name((n) => {
  const a = new Uint32Array(1), top = Math.floor(2 ** 32 / n) * n;
  do
    crypto.getRandomValues(a);
  while (a[0] >= top);
  return a[0] % n;
}, "rnd");
var json = /* @__PURE__ */ __name((o, status = 200) => Response.json(o, { status, headers: { "Cache-Control": "no-store" } }), "json");
var un = /* @__PURE__ */ __name((s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), "un");
var ALG = { name: "ECDSA", namedCurve: "P-256" };
async function signed(id, op, ts, body, sig) {
  try {
    const k = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: PUB[id][0], y: PUB[id][1] }, ALG, false, ["verify"]);
    return await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, k, un(sig), new TextEncoder().encode(`imber-league|${op}|${ts}|${body}`));
  } catch {
    return false;
  }
}
__name(signed, "signed");
var WRITES = /* @__PURE__ */ new Set(["start", "cancel", "ask", "answer", "here", "sub", "unsub", "test"]);
var Service = class {
  static {
    __name(this, "Service");
  }
  constructor(store, { now = Date.now, send: send2 = send } = {}) {
    Object.assign(this, { store, now, send: send2, tail: Promise.resolve() });
  }
  // one thing at a time, in order
  solo(f) {
    const r = this.tail.then(f);
    this.tail = r.catch(() => {
    });
    return r;
  }
  async load() {
    return await this.store.get("league") || empty(PLAYERS);
  }
  async vapid() {
    let v = await this.store.get("vapid");
    if (!v) {
      v = await newVapid();
      await this.store.put("vapid", v);
    }
    return v;
  }
  async keep(s) {
    await this.store.put("league", s);
    const t = wake(s, this.now());
    t ? await this.store.setAlarm(t) : await this.store.deleteAlarm();
  }
  async deliver(list) {
    if (!list.length) return;
    const v = await this.vapid(), jobs = [];
    for (const m of list) for (const id of m.to) jobs.push([id, m]);
    const subs = {}, dead = [];
    for (const id of new Set(jobs.map((j) => j[0]))) subs[id] = await this.store.get("sub:" + id) || [];
    const res = { ok: 0, gone: 0, fail: 0 }, flat = jobs.flatMap(([id, m]) => subs[id].map((s) => [id, s, m]));
    for (let i = 0; i < flat.length; i += 5) await Promise.all(flat.slice(i, i + 5).map(async ([id, s, m]) => {
      const r = await this.send(v, s, { title: m.title, body: m.body, tag: m.tag }, GAME);
      res[r.split(" ")[0]]++;
      if (r === "gone") dead.push([id, s.endpoint]);
    }));
    for (const [id, e] of dead) await this.store.put("sub:" + id, (await this.store.get("sub:" + id) || []).filter((s) => s.endpoint !== e));
    if (flat.length) await this.store.put("sent", { at: this.now(), ...res });
  }
  async alarm() {
    const out = await this.solo(async () => {
      const s = await this.load(), o = tick(s, this.now(), rnd);
      await this.keep(s);
      return o;
    });
    await this.deliver(out);
  }
  // returns [answer, work to finish after answering]
  async handle(op, method, text) {
    if (op === "state" && method === "GET") return this.solo(async () => {
      const s = await this.load(), t = this.now();
      let out = [];
      if (wake(s, t) === t + 1e3) {
        out = tick(s, t, rnd);
        await this.keep(s);
      }
      return [json({ ...view(s, t), push: (await this.vapid()).pub, boss: BOSS, sent: await this.store.get("sent") || null }), this.deliver(out)];
    });
    if (method !== "POST" || !WRITES.has(op)) return [json({ error: "Not found" }, 404)];
    if (text.length > 4e3) return [json({ error: "Too long" }, 413)];
    let q, d;
    try {
      q = JSON.parse(text);
      d = JSON.parse(q.body);
    } catch {
      return [json({ error: "Bad request" }, 400)];
    }
    const now = this.now();
    if (!d || typeof d !== "object" || !Object.hasOwn(PUB, q.id) || typeof q.ts !== "number" || typeof q.sig !== "string") return [json({ error: "Bad request" }, 400)];
    if (Math.abs(now - q.ts) > 12e4) return [json({ error: "clock", now }, 409)];
    if (!await signed(q.id, op, q.ts, q.body, q.sig)) return [json({ error: "This phone could not prove which fighter is yours. Enter your code again." }, 401)];
    return this.solo(async () => {
      const id = q.id, t = this.now();
      if (op === "sub" || op === "unsub") {
        const sub = cleanSub(d.sub);
        if (!sub) return [json({ error: "This phone did not give a valid address for notifications." }, 400)];
        for (const p of PLAYERS) {
          const l = await this.store.get("sub:" + p) || [], rest = l.filter((x) => x.endpoint !== sub.endpoint);
          if (p === id && op === "sub") await this.store.put("sub:" + p, [sub, ...rest].slice(0, 4));
          else if (rest.length !== l.length) await this.store.put("sub:" + p, rest);
        }
        return [json({ ok: true })];
      }
      const s = await this.load(), out = tick(s, t, rnd);
      let res;
      try {
        if (op === "start") out.push(...start(s, id, d, t, rnd, BOSS));
        else if (op === "cancel") out.push(...cancel(s, id, BOSS));
        else if (op === "ask") out.push(...ask(s, id, d, t));
        else if (op === "answer") out.push(...answer(s, id, d, t));
        else if (op === "test") later(s, t + 3e3, { to: [id], title: "Notifications are on", body: "You will get your tournament matches here.", tag: "test" });
        else here(s, id, d, t);
        if (op === "here") out.push(...tick(s, t, rnd));
        res = json(op === "here" ? room(s, id, d.match, t) : view(s, t));
      } catch (e) {
        if (!(e instanceof Oops)) throw e;
        res = json({ error: e.message }, 400);
      }
      await this.keep(s);
      return [res, this.deliver(out)];
    });
  }
};

// worker.js
var ORIGINS = ["https://thomyalfie-fintech.github.io"];
var League = class extends DurableObject {
  static {
    __name(this, "League");
  }
  constructor(ctx, env) {
    super(ctx, env);
    this.s = new Service(ctx.storage);
  }
  async fetch(r) {
    const [res, later2] = await this.s.handle(new URL(r.url).pathname.split("/").pop(), r.method, r.method === "POST" ? await r.text() : "");
    if (later2) this.ctx.waitUntil(later2);
    return res;
  }
  alarm() {
    return this.s.alarm();
  }
};
async function api(request, env) {
  const o = request.headers.get("Origin"), cors = ORIGINS.includes(o) || o && o === env.DEV_ORIGIN ? { "Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "GET, POST", "Access-Control-Allow-Headers": "Content-Type", "Access-Control-Max-Age": "86400", Vary: "Origin" } : {};
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  let res;
  const ns = env.LEAGUE || env.ROOMS;
  try {
    res = await ns.get(ns.idFromName("imber")).fetch(request);
  } catch (e) {
    console.error(e);
    res = Response.json({ error: "The tournament service had a problem. Try again." }, { status: 500 });
  }
  res = new Response(res.body, res);
  for (const k in cors) res.headers.set(k, cors[k]);
  return res;
}
__name(api, "api");
var worker_default = { fetch: /* @__PURE__ */ __name((r, env) => new URL(r.url).pathname.startsWith("/api/") ? api(r, env) : new Response("Imber Kombat tournament service"), "fetch") };

// ../../../build/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;

// ../../../build/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;

// .wrangler/tmp/bundle-cocks7/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = worker_default;

// ../../../build/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");

// .wrangler/tmp/bundle-cocks7/middleware-loader.entry.ts
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;
export {
  League,
  __INTERNAL_WRANGLER_MIDDLEWARE__,
  api,
  middleware_loader_entry_default as default
};
//# sourceMappingURL=worker.js.map
