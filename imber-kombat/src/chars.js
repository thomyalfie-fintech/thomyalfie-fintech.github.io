// The ten fighters. Stats are PROVISIONAL until Thomas sends each friend's real ones:
// strength, agility, intelligence and resistance always add up to 24.
const f = (id, name, str, agi, int, res, special, c1, c2, css, look, plain) => ({ id, name, weight: 78, height: 178, str, agi, int, res, special, c1, c2, glow: css, css: '#' + css.toString(16).padStart(6, '0'), look, plain });
export const SPECIAL = { bolt: 'Energy Wave', rush: 'Bull Rush', spin: 'Cyclone Kick', quake: 'Ground Quake' };
export const CHARS = [
  f('thomy', 'THOMY', 6, 6, 7, 5, 'bolt', 0x1f6fb0, 0x16232e, 0x4fd2ff, { hair: 'short', top: 'tee', bottom: 'joggers' }),
  f('gasti', 'GASTI', 7, 5, 6, 6, 'rush', 0x2e8b57, 0x20262a, 0x5fe39a, { hair: 'buzz', top: 'tank', bottom: 'shorts' }),
  f('yair', 'YAIR', 5, 8, 6, 5, 'spin', 0xe0a020, 0x2a2118, 0xffd24a, { hair: 'side', top: 'tee', bottom: 'shorts' }),
  f('roy', 'ROY', 8, 6, 5, 5, 'rush', 0xb5281b, 0x1c1c20, 0xff7a3c, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'own' },
    { hair: 'curly', top: 'tank', bottom: 'joggers', shoes: 'boots', gloves: 'wraps' }),
  f('roi', 'ROI', 6, 7, 5, 6, 'quake', 0x6a4bc4, 0x1d1a2c, 0xb494ff, { hair: 'side', top: 'tank', bottom: 'joggers' }),
  f('rotem', 'ROTEM', 5, 7, 7, 5, 'bolt', 0xd1477a, 0x271a22, 0xff86b4, { hair: 'short', top: 'tee', bottom: 'shorts' }),
  f('shadma', 'SHADMA', 7, 6, 4, 7, 'quake', 0x8a5a2b, 0x231b14, 0xf0a860, { hair: 'buzz', top: 'tank', bottom: 'joggers' }),
  f('tapi', 'TAPI', 4, 9, 6, 5, 'spin', 0x20a5a0, 0x14282a, 0x55f0e4, { hair: 'curly', top: 'tee', bottom: 'shorts' }),
  f('damian', 'DAMIAN', 6, 5, 8, 5, 'bolt', 0x8e9aa3, 0x1b2126, 0xe4eef4, { hair: 'side', top: 'tee', bottom: 'joggers' }),
  f('polak', 'POLAK', 7, 4, 5, 8, 'rush', 0xc9c23a, 0x26261a, 0xf5ee6a, { hair: 'short', top: 'tank', bottom: 'joggers' }),
];
export const charOf = id => CHARS.find(c => c.id === id);
