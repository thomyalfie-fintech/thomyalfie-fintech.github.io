import { ITEMS, SLOTS, item, baseLook, cleanLook } from './items.js';
import { charOf } from './chars.js';
// Progress lives on this phone. `v` allows changing the format later without losing anybody's items.
const KEY = 'ik-save';
const fresh = () => ({ v: 1, me: null, key: null, xp: 0, coins: 0, wins: 0, losses: 0, owned: {}, looks: {}, level: 0 });
export let save = fresh();
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.v === 1) save = { ...fresh(), ...s }; } catch {}
export const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); return true; } catch { return false; } };
export const needed = l => 50 * l * (l - 1); // total XP to reach level l
export const levelOf = xp => { let l = 1; while (l < 20 && xp >= needed(l + 1)) l++; return l; };
export const owns = it => it.price === 0 || !!save.owned[it.slot + ':' + it.id];
export const myLook = id => cleanLook(charOf(id), save.looks[id]);
export const setLook = (id, l) => { save.looks[id] = l; store(); };
export function buy(it) { if (owns(it) || save.coins < it.price || levelOf(save.xp) < it.lvl) return false; save.coins -= it.price; save.owned[it.slot + ':' + it.id] = 1; store(); return true; }
const PAY = { cpu: [[60, 50], [100, 80], [160, 120]], net: [200, 140] };
export function reward(won, online, level, perfect) {
  const [c, x] = online ? PAY.net : PAY.cpu[level], before = levelOf(save.xp), out = { coins: won ? c + (perfect ? 40 : 0) : Math.round(c * .3), xp: won ? x : Math.round(x * .3), gifts: [] };
  save.coins += out.coins; save.xp += out.xp; won ? save.wins++ : save.losses++; out.level = levelOf(save.xp);
  // every new level gives away one item of that level
  for (let l = before + 1; l <= out.level; l++) { const g = ITEMS.filter(i => i.price && i.lvl === l && !owns(i)).sort((a, b) => a.price - b.price)[0]; if (g) { save.owned[g.slot + ':' + g.id] = 1; out.gifts.push(g); } }
  out.up = out.level > before; store(); return out;
}
