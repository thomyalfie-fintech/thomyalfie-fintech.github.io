// Weapon rules. str/spd/rng/dur are the 1-10 bars shown in the market; `m` holds the numbers the fight uses.
// good / bad: situations where the weapon does +35% or -35% damage.
const w = (id, name, price, lvl, bars, dur, m, good, bad, trait, weak) => ({ id, name, price, lvl, slot: 'weapon', bars, dur, m, good, bad, trait, weak });
const m = (s, a, r, dmg, reach, push, o = {}) => ({ s, a, r, dmg, reach, lo: 700, hi: 1550, stun: 23, bs: 15, push, lvl: 2, wpn: 1, ...o });
export const COND = { air: 'Jumping rivals', block: 'Blocking rivals', attack: 'Rivals mid-attack', far: 'Long range', close: 'Point-blank range', crouch: 'Crouching rivals', walk: 'Rivals on the move' };
export const WEAPONS = [
  w('pin', 'Rolling Pin', 0, 1, [6, 6, 4, 7], 7, m(10, 4, 18, 72, 900, 60, { stun: 33 }), 'attack', 'far', 'Dizzy: the rival stays stunned longer', 'Short reach'),
  w('belt', 'Belt', 150, 1, [4, 6, 9, 8], 8, m(11, 4, 19, 52, 1550, -80, { lo: 1200, hi: 1600 }), 'walk', 'crouch', 'Whip: pulls the rival towards you', 'Goes over crouching rivals'),
  w('noodle', 'Pool Noodle', 180, 1, [2, 9, 9, 9], 10, m(7, 4, 13, 34, 1450, 70), 'far', 'block', 'Bonk: the fastest long weapon', 'Tickles anyone who blocks'),
  w('bat', 'Baseball Bat', 300, 2, [8, 3, 6, 6], 5, m(15, 5, 24, 94, 1120, 150, { lvl: 3, launch: 95 }), 'air', 'close', 'Home run: sends the rival flying', 'Slow, easy to punish if you miss'),
  w('flop', 'Flip-Flop', 320, 2, [3, 6, 10, 4], 4, m(13, 1, 18, 0, 0, 0, { lvl: 1, shot: 'flop' }), 'walk', 'block', 'Mum mode: thrown across the arena', 'Can be jumped or knocked back'),
  w('knife', 'Kitchen Knife', 380, 3, [4, 10, 2, 8], 9, m(6, 3, 10, 48, 700, 30, { stun: 18, lvl: 2 }), 'block', 'air', 'Sharp: hurts even through a block', 'You must be very close'),
  w('chicken', 'Rubber Chicken', 420, 3, [3, 7, 5, 9], 9, m(8, 4, 14, 44, 950, 50), 'crouch', 'attack', 'Squeak: charges your super fast', 'Loses every trade of blows'),
  w('pan', 'Frying Pan', 500, 4, [7, 5, 4, 9], 8, m(11, 6, 20, 78, 880, 85, { lvl: 3 }), 'close', 'far', 'Clang: sends projectiles back', 'Short reach'),
  w('chair', 'Chair', 550, 4, [10, 2, 6, 2], 3, m(15, 5, 25, 128, 1050, 110, { lvl: 3, launch: 80 }), 'attack', 'block', 'Smash: the hardest single hit', 'Breaks after three hits'),
  w('plunger', 'Plunger', 600, 5, [4, 6, 6, 7], 7, m(10, 4, 17, 56, 1050, 20), 'close', 'air', 'Sticky: slows the rival for 2 seconds', 'Hardly pushes anyone away'),
  w('baguette', 'Baguette', 650, 5, [5, 6, 7, 4], 5, m(10, 4, 18, 60, 1180, 60), 'crouch', 'block', 'Snack: every hit gives you health back', 'Goes stale and snaps quickly'),
  w('sword', 'Sword', 800, 6, [8, 6, 8, 7], 6, m(12, 4, 22, 80, 1300, 70, { lvl: 3 }), 'far', 'block', 'Long blade: strong at a distance', 'Bounces off a block and leaves you open'),
  w('selfie', 'Selfie Stick', 850, 7, [3, 7, 9, 5], 6, m(10, 4, 18, 42, 1400, 40), 'air', 'close', 'Flash: drains the rival\'s super bar', 'Weak up close'),
  w('fish', 'Frozen Fish', 950, 8, [7, 5, 5, 5], 5, m(10, 4, 18, 90, 1060, 50, { lvl: 3, lo: 0, hi: 1200, launch: 60 }), 'walk', 'attack', 'Slippery: always knocks down', 'Starts slowly, thaws after five hits'),
];
export const weapon = id => WEAPONS.find(x => x.id === id) || null;
