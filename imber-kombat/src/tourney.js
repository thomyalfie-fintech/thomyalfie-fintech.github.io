// Tournament screens: my match, table, calendar and finals, plus the waiting room of each match.
import { getState, post, now, pushState, pushOn } from './league.js';
import { CHARS, charOf } from './chars.js';
import { save } from './save.js';
import { newCode } from './net.js';
const MIN = 60000, EARLY = 10 * MIN, el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h !== undefined) e.innerHTML = h; return e; };
const btn = (text, f, c = '') => { const b = el('button', c); b.textContent = text; b.onclick = f; return b; };
const name = id => charOf(id)?.name || '?', STAGE = { L: 'League', T: 'Tie-break', S: 'Semifinal', F: 'Final' };
const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h >= 24 ? `${Math.floor(h / 24)} d ${h % 24} h` : h ? `${h} h ${m} min` : `${m}:${String(s % 60).padStart(2, '0')}`; };
const TABS = [['me', 'My match'], ['table', 'Table'], ['days', 'Matches'], ['finals', 'Finals']];

// g: what the game lends us → app, face(id), ok(), toast(t), show(id), menu(), needKey(), load(ids), fight(o), drop(), inFight(), sound(n)
export function createTour(g) {
  let D = null, tab = 'me', err = '', picking = null, sure = false, R = null, loading = false, painted = '';
  const box = el('section', '', `<button class="back" id="tback">Back</button><div id="ttabs" class="seg"></div><div id="tbody"></div>`), room = el('section', 'sheet', `<h2 class="big" id="rt"></h2><div class="pair"></div><p id="rm" role="status"></p><div id="rc"></div><div class="two"></div>`);
  box.id = 'tour'; room.id = 'troom'; box.hidden = room.hidden = true; g.app.insertBefore(box, document.getElementById('toast')); g.app.insertBefore(room, document.getElementById('toast'));
  const body = box.querySelector('#tbody'), openBtn = document.getElementById('tourney');
  box.querySelector('#tback').onclick = () => { g.ok(); g.menu(); };
  const tz = () => D?.tz || 'Asia/Jerusalem', f = o => { const c = new Intl.DateTimeFormat('en-GB', { timeZone: tz(), ...o }); return ms => c.format(ms); };
  const hhmm = ms => f({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })(ms), day = ms => f({ weekday: 'short', day: 'numeric', month: 'short' })(ms), ymd = ms => new Intl.DateTimeFormat('en-CA', { timeZone: tz() }).format(ms);
  const when = ms => `${ymd(ms) === ymd(now()) ? 'Today' : ymd(ms) === ymd(now() + 864e5) ? 'Tomorrow' : day(ms)}, ${hhmm(ms)}`, dOf = s => day(Date.parse(s + 'T12:00:00Z'));
  const mine = () => (D?.cur?.ms || []).filter(m => m.a === save.me || m.b === save.me), next = () => mine().filter(m => !m.done).sort((a, b) => a.at - b.at)[0], foe = m => m.a === save.me ? m.b : m.a;

  async function refresh() { if (loading) return; loading = true; try { D = await getState(); err = ''; } catch (e) { err = e.message; } loading = false; badge(); if (!box.hidden) draw(); }
  // one action with its button: nothing is pressed twice, and a failure is said out loud
  async function act(b, op, data, done) { g.ok(); b.disabled = true; try { D = { ...D, ...await post(op, data) }; picking = null; sure = false; if (done) g.toast(done); } catch (e) { g.toast(e.message); refresh(); } b.disabled = false; badge(); draw(true); body.scrollTop = 0; }
  function badge() {
    if (!openBtn) return; const m = next(), t = m && m.at - now(); let s = '';
    if (D?.cur?.champ) s = `${name(D.cur.champ)} is the champion`; else if (m?.ask && m.ask.by !== save.me) s = `${name(foe(m))} asks for another time`; else if (m) s = t <= EARLY ? `Fight ${name(foe(m))} now` : `${when(m.at)} vs ${name(foe(m))}`; else if (D?.cur) s = 'See the table';
    openBtn.querySelector('small').textContent = s; openBtn.classList.toggle('hot', !!m && (t <= EARLY || (!!m.ask && m.ask.by !== save.me)));
  }
  const duel = (a, b) => [a, b].map(id => { const e = el('div', 'duo'); e.style.backgroundImage = `url(${g.face(id)})`; e.style.setProperty('--c', charOf(id).css); e.append(el('span', '', name(id))); return e; });

  function draw(force) {
    const key = JSON.stringify([tab, err, picking, sure, D && { ...D, now: 0 }, save.me, pushState(), next() && next().at - now() <= EARLY]); if (!force && key === painted) return; painted = key;
    box.querySelector('#ttabs').replaceChildren(...TABS.map(([id, n]) => { const b = btn(n, () => { g.ok(); tab = id; picking = null; draw(); body.scrollTop = 0; }, tab === id ? 'on' : ''); b.setAttribute('aria-pressed', tab === id); return b; }));
    const top = body.scrollTop; body.className = 't-' + tab; body.replaceChildren(...(D ? { me: drawMe, table: drawTable, days: drawDays, finals: drawFinals }[tab]() : [el('p', 'note', err || 'Loading the tournament…'), ...(err ? [btn('Try again', refresh, 'go')] : [])])); body.scrollTop = top; count();
  }
  function notify() {
    const s = pushState(), w = el('div', 'bell'); if (!save.key || (s === 'never' && !g.setup())) return [];
    if (s === 'on') w.append(el('p', 'note', 'Notifications are on for this phone.'));
    else if (s === 'home' || s === 'never') { w.append(el('p', '', g.setup() ? 'To get told about your matches, open the game from its icon on your home screen.' : 'Update your iPhone to get told about your matches.')); if (g.setup()) w.append(btn('Show me how', () => { g.ok(); g.setup()(); })); }
    else if (s === 'blocked') w.append(el('p', '', 'Notifications are blocked. Allow them for Imber Kombat in your phone settings.'));
    else { const b = btn('Turn on notifications', async () => { g.ok(); b.disabled = true; try { g.toast(await pushOn(D.push) ? 'Done. You will be told about every match.' : 'Without that permission the game cannot notify you.'); } catch (e) { g.toast(e.message || 'This phone did not allow notifications.'); } draw(true); }); w.append(el('p', '', 'Get told when your match is coming, or when a rival asks for another time.'), b); }
    return [w];
  }
  function drawMe() {
    const c = D.cur, out = [], boss = save.me === D.boss && save.key;
    if (!save.key && g.setup()) { out.push(el('p', 'note', 'First put the game on your home screen and open it from there. Then enter your code and turn on notifications.'), btn('Show me how', () => { g.ok(); g.setup()(); }, 'go')); const r = el('div', 'two'); r.append(btn('Enter my code here', () => { g.ok(); g.needKey(); })); out.push(r); }
    else if (!save.key) { out.push(el('p', 'note', 'Enter your code to play the tournament with your fighter.'), btn('Enter my code', () => { g.ok(); g.needKey(); }, 'go')); }
    if (!c || c.phase === 'over') {
      if (c?.champ) out.push(el('p', 'champ', `${name(c.champ)} won the tournament!`)); out.push(el('p', 'note', D.next ? `The next tournament starts on ${dOf(D.next)}.` : 'There is no tournament right now.'));
      if (boss && !D.next) { const first = now(); out.push(el('p', '', 'Choose the first day. It lasts 14 days, and everyone gets one match a day.'), el('div', 'chips')); for (let i = 1; i <= 8; i++) { const d = ymd(first + i * 864e5), b = btn(dOf(d), () => { g.ok(); picking = d; draw(); }, picking === d ? 'on' : ''); out.at(-1).append(b); } if (picking) { const b = btn(`Start on ${dOf(picking)}`, () => act(b, 'start', { date: picking }, 'The tournament is set!'), 'go'); out.push(b); } }
      else if (!D.next) out.push(el('p', 'note', save.me === D.boss ? 'You can start one as soon as you enter your code.' : `${name(D.boss)} can start one.`));
    } else if (save.key) {
      const m = next();
      if (!m) out.push(el('p', 'note', c.phase === 'league' || c.phase === 'tie' ? 'You have played all your matches. Now wait for the others.' : 'Your tournament is over. See the finals.'));
      else {
        const t = m.at - now(), q = m.ask, d = el('div', 'pair'); d.append(...duel(m.a, m.b)); out.push(d);
        out.push(el('p', 'time', `${STAGE[m.stage]}, ${when(m.at)} <b data-at="${m.at}"></b>`));
        if (q && q.by !== save.me) { const row = el('div', 'two'), y = btn(`Accept ${hhmm(q.time)}`, () => act(y, 'answer', { match: m.id, yes: true, time: q.time }, `New time: ${hhmm(q.time)}`), 'yes'), n = btn(`Keep ${hhmm(m.at)}`, () => act(n, 'answer', { match: m.id, yes: false }, 'The match stays at the same time.')); row.append(y, n); out.push(el('p', 'asked', `${name(q.by)} asks to fight at <b>${hhmm(q.time)}</b>.`), row); }
        else if (q) { const b = btn('Take back the request', () => act(b, 'ask', { match: m.id, time: null }, 'Request taken back.')); const row = el('div', 'two'); row.append(b); out.push(el('p', 'asked', `You asked for <b>${hhmm(q.time)}</b>. Waiting for ${name(foe(m))} to accept.`), row); }
        if (t <= EARLY) out.push(btn('Enter the match', () => { g.ok(); enter(m); }, 'go'));
        else if (!q && picking !== m.id) { const row = el('div', 'two'); row.append(btn('Request another time', () => { g.ok(); picking = m.id; draw(); })); out.push(row); }
        else if (!q) {
          const chips = el('div', 'chips'), d0 = ymd(m.at); for (let x = m.at - 24 * 60 * MIN; x < m.at + 24 * 60 * MIN; x += 30 * MIN) { const h = hhmm(x); if (ymd(x) !== d0 || h < '08:00' || h > '23:30' || x < now() + 15 * MIN || x === m.at) continue; const b = btn(h, () => act(b, 'ask', { match: m.id, time: x }, `Sent to ${name(foe(m))}.`)); chips.append(b); }
          const row = el('div', 'two'); row.append(btn('Never mind', () => { g.ok(); picking = null; draw(); })); out.push(el('p', '', `Choose a time for the same day. It only changes if ${name(foe(m))} accepts.`), chips, row);
        }
      }
    }
    out.push(...notify());
    if (boss && (D.next || (c && c.phase !== 'over'))) { const row = el('div', 'two end'), b = btn(sure ? 'Yes, cancel it for everyone' : 'Cancel the tournament', () => { if (!sure) { g.ok(); sure = true; return draw(); } act(b, 'cancel', {}, 'Tournament cancelled.'); }, sure ? 'danger' : ''); row.append(b); if (sure) row.append(btn('Keep it', () => { g.ok(); sure = false; draw(); })); out.push(row); }
    return out;
  }
  const none = () => [el('p', 'note', D.next ? `The next tournament starts on ${dOf(D.next)}.` : 'There is no tournament right now.')];
  function drawTable() {
    if (!D.cur) return none(); const t = el('table', '', '<thead><tr><th></th><th>Fighter</th><th>Played</th><th>Won</th><th>Rounds</th><th>Points</th></tr></thead>'), b = el('tbody'), top = D.cur.top;
    D.cur.table.forEach((r, i) => { const e = el('tr', (r.id === save.me ? 'me ' : '') + (top ? top.includes(r.id) ? 'in' : '' : i < 4 && D.cur.table.some(x => x.played) ? 'in' : ''), `<td>${i + 1}</td><td><i style="background:${charOf(r.id).css}"></i>${name(r.id)}</td><td>${r.played}</td><td>${r.won}</td><td>${r.rw}-${r.rl}</td><td>${r.pts}</td>`); b.append(e); }); t.append(b);
    return [t, el('p', 'note', 'Win 2-0: 2 points. Win 2-1: 1 point. The first four go to the semifinals.')];
  }
  const line = m => { const r = el('div', 'mt-row' + (m.a === save.me || m.b === save.me ? ' me' : '')); r.append(el('span', m.win === m.a ? 'w' : '', name(m.a)), el('b', '', m.done ? m.how === 'nobody' ? 'not played' : m.score.join(' - ') : hhmm(m.at)), el('span', m.win === m.b ? 'w' : '', name(m.b))); return r; };
  function drawDays() {
    const c = D.cur; if (!c) return none(); const by = {}; for (const m of [...c.ms].sort((a, b) => a.at - b.at)) (by[ymd(m.at)] ||= []).push(m); const REST = { 5: 'Rest day', 10: 'Rest day', 12: c.phase === 'league' ? 'Rest day, or tie-break for 4th place' : 'Rest day', 13: 'Semifinals', 14: 'Final' };
    for (const n in REST) { const d = ymd(Date.parse(c.start + 'T12:00:00Z') + (n - 1) * 864e5); by[d] ||= REST[n]; }
    return Object.keys(by).sort().map(d => { const e = el('div', 'day' + (d === ymd(now()) ? ' today' : '')); e.append(el('h2', '', `${dOf(d)}${d === ymd(now()) ? ', today' : ''}`)); typeof by[d] === 'string' ? e.append(el('p', 'note', by[d])) : e.append(...by[d].map(line)); return e; });
  }
  function drawFinals() {
    const c = D.cur, out = [], k = (t, ms, n) => { const e = el('div', 'ko'); e.append(el('h2', '', t)); for (let i = 0; i < n; i++) e.append(ms[i] ? line(ms[i]) : el('div', 'mt-row tbd', '<span>?</span><b>vs</b><span>?</span>')); return e; };
    if (c) { const of = s => c.ms.filter(m => m.stage === s), T = of('T'); if (c.champ) out.push(el('p', 'champ', `${name(c.champ)} is the champion!`)); if (T.length) out.push(k('Tie-break', T, T.length)); const r = el('div', 'bracket'); r.append(k('Semifinals', of('S'), 2), k('Final', of('F'), 1)); out.push(r); if (!c.top) out.push(el('p', 'note', 'The first four of the table play the semifinals, paired at random.')); } else out.push(...none());
    if (D.past.length) out.push(el('h2', '', 'Champions'), ...D.past.map(p => el('p', '', `${dOf(p.date)}: <b>${name(p.champ)}</b> beat ${name(p.second)}`))); return out;
  }
  function count() { body.querySelectorAll('[data-at]').forEach(e => { const t = e.dataset.at - now(); e.textContent = t > 0 ? `in ${left(t)}` : 'now'; }); }

  /* ---------- the waiting room ---------- */
  function enter(m) { leave(); R = { id: m.id, m, foe: foe(m), code: '', base: '', rounds: '', playing: false, busy: false, tried: 0, clash: 0, said: '' }; roomShow(); g.load([m.a, m.b]); ping(); R.timer = setInterval(ping, 5000); R.clock = setInterval(roomClock, 500); }
  function roomShow() { room.querySelector('#rt').textContent = R.m.stage === 'L' ? 'League match' : STAGE[R.m.stage]; room.querySelector('.pair').replaceChildren(...duel(R.m.a, R.m.b)); room.querySelector('.two').replaceChildren(btn('Leave', () => { g.ok(); leave(); open('me'); })); g.show('troom'); roomClock(); }
  function roomClock() {
    if (!R || room.hidden) return; const s = R.last, t = now(), rc = room.querySelector('#rc'); let msg = R.said || (s?.foeHere ? `${name(R.foe)} is here. Connecting…` : `Waiting for ${name(R.foe)}…`), c = '';
    if (s) { if (t < s.at && !s.foeHere) { c = left(s.at - t); msg = `The match is at ${hhmm(s.at)}. It can start as soon as you are both here.`; } else if (s.dead && !s.foeHere) { c = left(s.dead - t); msg = `If ${name(R.foe)} does not arrive in time, you win 2-0.`; } }
    room.querySelector('#rm').textContent = msg; rc.textContent = c;
  }
  async function ping(extra = {}) {
    const r = R; if (!r || (r.busy && !extra.force)) return; r.busy = true; const { force, ...more } = extra; let s;
    try { s = await post('here', { match: r.id, code: r.code, rounds: r.rounds, playing: r.playing, ...more }); r.said = ''; } catch (e) { if (R === r) { r.said = e.message; r.busy = false; roomClock(); } return; }
    if (R !== r) return; r.busy = false; r.last = s; roomClock();
    if (s.done) { if (r.playing && !r.ended && s.how === 'played') { r.final = s; clearInterval(r.timer); return; } return over(s); } // the last K.O. is still on screen: let it finish
    if (r.playing || r.net) { if (s.clash > r.clash) { r.clash = s.clash; g.drop(); r.net = r.playing = r.ended = false; g.toast('The two phones did not agree, so the last round is played again.'); roomShow(); } return; }
    r.clash = s.clash; if (performance.now() - r.tried < 4000) return;
    if (s.side === 'a') { if (!more.room) { r.code = newCode(); r.rounds = ''; return ping({ room: r.code }); } if (s.code === r.code) connect(r, s); } else if (s.code) { r.code = s.code; connect(r, s); }
  }
  function connect(r, s) {
    r.tried = performance.now(); r.net = true; r.base = r.rounds = s.rounds;
    g.fight({ host: s.side === 'a', code: r.code, foe: r.foe, rounds: s.rounds, start() { if (R === r) { r.playing = true; ping({ force: true }); } }, gone(t) { if (R !== r || r.ended) return; if (r.final) return over(r.final); const was = r.playing; r.net = r.playing = false; r.tried = performance.now(); if (was) { g.toast('The connection was cut. The score is kept: wait here to go on.'); roomShow(); } else if (/version|prove|expected/.test(t)) r.said = t; ping({ force: true }); } });
  }
  function over(s) { const r = R, won = s.win === save.me, showed = r.ended; leave(); refresh(); if (showed) return; g.drop(); open('me'); g.sound(won ? 'coin' : 'no'); g.toast(won ? s.how === 'walkover' ? `You win 2-0: ${name(r.foe)} did not show up.` : `You win ${Math.max(...s.score)}-${Math.min(...s.score)}!` : s.how === 'walkover' ? 'You lost 2-0: you were not there in time.' : 'The match is closed.'); }
  function leave() { if (!R) return; clearInterval(R.timer); clearInterval(R.clock); R = null; }

  function open(t) { tab = t || tab; picking = null; sure = false; painted = ''; g.show('tour'); draw(true); refresh(); }
  setInterval(() => { if (!box.hidden) { count(); draw(); } }, 1000);
  setInterval(() => { if (!document.hidden && !R && !g.inFight()) refresh(); }, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !g.inFight()) refresh(); });
  if (save.key && pushState() === 'on') setTimeout(async () => { try { if (!D) await refresh(); if (D) await pushOn(D.push, true); } catch { } }, 4000); // keeps the address of this phone fresh
  refresh();
  return {
    open, badge,
    async bell() { if (await Notification.requestPermission() !== 'granted') return false; if (!D) await refresh(); if (!D) throw new Error(err); const y = await pushOn(D.push); draw(true); return y; }, get busy() { return !!R; },
    get live() { return !!R?.playing && !R.ended; },
    round(w) { if (!R?.playing || R.ended || w < 0) return; R.rounds += 'ab'[w]; ping({ force: true }); },
    ended() { if (!R) return; R.ended = true; if (R.final) over(R.final); }, // the result screen is up; keep telling the service until it confirms
    left() { if (R && !R.ended) { const was = R.playing; leave(); if (was) g.toast('Come back within 5 minutes or you lose the match.'); } },
  };
}
