// The intro before each fight: the eyes of both on slanted strips, then face to face over the storm.
// Only pictures and CSS, so it is light on the phone. It uses the ready-made pictures in intro/, two small ones per fighter.
const url = (id, side, eyes) => `intro/${id}-${side}${eyes ? '-eyes' : ''}.webp`, CUT = 1500, END = 3700;
export const warm = (id, side) => { for (const e of [false, true]) new Image().src = url(id, side, e); };
const wait = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]);
let run = 0;
// people: [{ c, pics }] with pics = [bust, eyes] canvases when they wear something of their own. ready: what has to be loaded by the end
export async function playIntro(root, people, { skip, ready, sfx, done }) {
  const me = ++run, $ = s => root.querySelector(s), alive = () => me === run; root.className = ''; root.onpointerdown = null;
  const load = people.flatMap(({ c, pics }, i) => [false, true].map(async e => {
    const im = $(`.${e ? 'eyes' : 'bust'}.p${i}`), own = pics?.[+e]; im.src = own ? own.toDataURL() : url(c.id, i, e); try { await im.decode(); } catch {}
  }));
  people.forEach(({ c, tag }, i) => { $(`.name.p${i} b`).textContent = c.name; $(`.name.p${i} small`).textContent = tag; });
  await wait(Promise.all(load), 1500); if (!alive()) return;
  let t = [], over = false; const at = (ms, f) => t.push(setTimeout(() => alive() && f(), ms));
  const finish = async () => { if (over) return; over = true; t.forEach(clearTimeout); await wait(ready, 4000); if (!alive()) return; root.classList.add('out'); setTimeout(() => { if (alive()) { run++; done(); } }, 220); };
  void root.offsetWidth; root.classList.add('eyes-in'); sfx('swing', 3); at(380, () => sfx('swing', 3)); at(CUT, () => { root.classList.add('face-off'); sfx('super'); }); at(CUT + 330, () => sfx('hit', 4)); at(END, finish);
  if (skip) root.onpointerdown = finish;
}
export const stopIntro = () => { run++; };
