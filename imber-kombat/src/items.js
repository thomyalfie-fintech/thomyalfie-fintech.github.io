// Catalogue of everything a fighter can wear. lvl = player level needed to buy it. price 0 = everybody starts with it.
import { WEAPONS } from './weapons.js';
const I = (slot, rows) => rows.map(([id, name, price = 0, lvl = 1]) => ({ slot, id, name, price, lvl }));
export const SLOTS = [
  { id: 'hair', name: 'Hair' }, { id: 'beard', name: 'Facial hair' }, { id: 'hat', name: 'Headwear' }, { id: 'face', name: 'Face' },
  { id: 'top', name: 'Top' }, { id: 'bottom', name: 'Bottom' }, { id: 'shoes', name: 'Shoes' }, { id: 'gloves', name: 'Gloves' }, { id: 'back', name: 'Back' },
  { id: 'weapon', name: 'Weapon' }, { id: 'fx', name: 'Hit effect' }, { id: 'pose', name: 'Victory' }, { id: 'c1', name: 'Colour 1' }, { id: 'c2', name: 'Colour 2' },
];
export const ITEMS = [
  ...I('hair', [['own', 'Signature'], ['bald', 'Bald'], ['buzz', 'Buzz cut'], ['short', 'Short'], ['side', 'Side part'], ['curly', 'Curly'], ['pony', 'Ponytail', 90], ['long', 'Long hair', 120, 2], ['spikes', 'Spikes', 160, 2], ['topknot', 'Top knot', 180, 3], ['mohawk', 'Mohawk', 260, 4], ['afro', 'Afro', 320, 5]]),
  ...I('beard', [['none', 'Clean shave'], ['stubble', 'Stubble'], ['mustache', 'Moustache'], ['goatee', 'Goatee', 80], ['beard', 'Full beard', 120, 2], ['handlebar', 'Handlebar', 200, 3], ['wizard', 'Wizard beard', 420, 6]]),
  ...I('hat', [['none', 'None'], ['band', 'Headband'], ['cap', 'Cap'], ['beanie', 'Beanie', 100], ['chef', 'Chef hat', 200, 2], ['cowboy', 'Cowboy hat', 280, 3], ['party', 'Party hat', 220, 3], ['cone', 'Traffic cone', 380, 4], ['viking', 'Viking helmet', 520, 6], ['crown', 'Crown', 1200, 9]]),
  ...I('face', [['none', 'None'], ['shades', 'Sunglasses'], ['glasses', 'Glasses', 80], ['patch', 'Eye patch', 140, 2], ['ninja', 'Ninja mask', 220, 3], ['clown', 'Clown nose', 180, 3], ['goggles', 'Ski goggles', 300, 5]]),
  ...I('top', [['own', 'Signature'], ['bare', 'No shirt'], ['tank', 'Tank top'], ['tee', 'T-shirt'], ['hoodie', 'Hoodie', 160, 2], ['hawaii', 'Hawaiian shirt', 240, 2], ['gi', 'Fighting robe', 300, 3], ['vest', 'Leather vest', 360, 4], ['tux', 'Tuxedo', 520, 6], ['armor', 'Golden armour', 1400, 10]]),
  ...I('bottom', [['own', 'Signature'], ['shorts', 'Shorts'], ['joggers', 'Joggers'], ['jeans', 'Jeans', 120], ['board', 'Board shorts', 160, 2], ['gipants', 'Robe trousers', 220, 3], ['kilt', 'Kilt', 340, 4], ['suit', 'Suit trousers', 400, 6], ['goldleg', 'Golden greaves', 1100, 10]]),
  ...I('shoes', [['own', 'Signature'], ['barefoot', 'Barefoot'], ['sneakers', 'Trainers'], ['flops', 'Flip-flops', 90], ['hightops', 'High tops', 180, 2], ['boots', 'Boots', 260, 3], ['clown', 'Clown shoes', 340, 5], ['gold', 'Golden shoes', 900, 9]]),
  ...I('gloves', [['own', 'Signature'], ['none', 'None'], ['wraps', 'Hand wraps'], ['dish', 'Rubber gloves', 110], ['boxing', 'Boxing gloves', 240, 2], ['mitts', 'Oven mitts', 260, 4], ['gaunt', 'Gauntlets', 600, 7]]),
  ...I('back', [['none', 'None'], ['pack', 'Backpack', 150, 2], ['cape', 'Cape', 350, 4], ['guitar', 'Guitar', 420, 5], ['wings', 'Angel wings', 900, 8], ['jet', 'Jetpack', 1300, 10]]),
  ...I('fx', [['chispas', 'Sparks'], ['agua', 'Water splash', 150, 2], ['cristal', 'Crystal', 250, 3], ['comic', 'Comic', 300, 4], ['papel', 'Confetti', 400, 5]]),
  ...I('pose', [['win', 'Fist up'], ['bow', 'Bow', 90], ['flex', 'Flex', 180, 2], ['clap', 'Slow clap', 240, 3], ['dance', 'Dance', 400, 4], ['nap', 'Nap', 500, 6]]),
  ...WEAPONS,
];
export const COLORS = [0xb5281b, 0xe0702a, 0xe0b02a, 0x5fae3c, 0x1f8a70, 0x20a5a0, 0x1f6fb0, 0x3d4fc4, 0x7a45b8, 0xd1477a, 0xe9e6dc, 0x8e9aa3, 0x4b3524, 0x1b1f24];
export const item = (slot, id) => ITEMS.find(x => x.slot === slot && x.id === id);
// "Signature" pieces come with a friend's own 3D model, which in turn has no bare chest, bald head or other beards
const NOT = { hair: ['bald'], top: ['bare'] };
export const fits = (c, x) => c.plain ? x.slot !== 'beard' && !NOT[x.slot]?.includes(x.id) : x.id !== 'own';
export const ofSlot = (slot, c) => ITEMS.filter(x => x.slot === slot && fits(c, x));
export const DEFAULT = { hair: 'short', beard: 'none', hat: 'none', face: 'none', top: 'tee', bottom: 'joggers', shoes: 'sneakers', gloves: 'wraps', back: 'none', weapon: 'pin', fx: 'chispas', pose: 'win' };
export const baseLook = c => ({ ...DEFAULT, c1: c.c1, c2: c.c2, ...c.look });
export function randomLook(c, level) {
  const l = baseLook(c), pick = a => a[Math.random() * a.length | 0];
  for (const s of ['hat', 'face', 'top', 'bottom', 'shoes', 'gloves', 'back', 'weapon', 'pose']) if (Math.random() < .5) l[s] = pick(ofSlot(s, c).filter(x => x.lvl <= level + 1)).id;
  return l;
}
// a look that arrives from another phone is only accepted if every piece exists
export function cleanLook(c, l) { const out = baseLook(c); for (const s in DEFAULT) if (l && item(s, l[s]) && fits(c, item(s, l[s]))) out[s] = l[s]; for (const s of ['c1', 'c2']) if (l && COLORS.includes(l[s])) out[s] = l[s]; return out; }
