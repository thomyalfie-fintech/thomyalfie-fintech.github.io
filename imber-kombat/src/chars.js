// The ten fighters. Strength, agility, intelligence and resistance go from 1 to 10.
// PROVISIONAL (invented, adding up to 24) until Thomas sends each friend's real ones. Real: Thomy, Gasti, Yair, Roy, Roi, Rotem, Shadma, Damian, Tapi, Polak. mh = height the 3D model was made at, when it is not the real one.
const f = (id, name, str, agi, int, res, special, c1, c2, css, look, plain, real) => ({ id, name, weight: 78, height: 178, str, agi, int, res, special, c1, c2, glow: css, css: '#' + css.toString(16).padStart(6, '0'), look, plain, ...real });
export const SPECIAL = { bolt: 'Energy Wave', rush: 'Bull Rush', spin: 'Cyclone Kick', quake: 'Ground Quake' };
export const CHARS = [
  f('thomy', 'THOMY', 5, 3, 8, 6, 'bolt', 0x1f6fb0, 0x16232e, 0x4fd2ff, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'none' },
    { hair: 'short', top: 'tank', bottom: 'shorts', shoes: 'sneakers', gloves: 'none' },
    { weight: 83, height: 181, sup: 'fly', supName: 'Comet Kick' }),
  f('gasti', 'GASTI', 5, 3, 7, 2, 'rush', 0x2e8b57, 0x20262a, 0x5fe39a, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'none' },
    { hair: 'curly', beard: 'mustache', top: 'tee', bottom: 'shorts', shoes: 'sneakers', gloves: 'none' },
    { weight: 73, height: 180, sup: 'knee', supName: 'Flying Knee' }),
  f('yair', 'YAIR', 7, 2, 5, 9, 'spin', 0xe0a020, 0x2a2118, 0xffd24a, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'none' },
    { hair: 'curly', top: 'tee', bottom: 'joggers', face: 'glasses', gloves: 'none' },
    { weight: 92, height: 175, sup: 'slap', supName: 'Mega Slap', hairCol: 0xa8431c, specs: true }),
  f('roy', 'ROY', 9, 4, 10, 3, 'rush', 0xb5281b, 0x1c1c20, 0xff7a3c, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'own' },
    { hair: 'curly', top: 'tank', bottom: 'joggers', shoes: 'boots', gloves: 'wraps' },
    { weight: 80, height: 181, sup: 'sky', supName: 'Sky Punch' }),
  f('roi', 'ROI', 8, 6, 7, 5, 'quake', 0x6a4bc4, 0x1d1a2c, 0xb494ff, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'none' },
    { hair: 'side', beard: 'stubble', top: 'tee', bottom: 'board', shoes: 'sneakers', gloves: 'none' },
    { weight: 84, height: 187, sup: 'mind', supName: 'Mind Blast', whiteTee: true }),
  f('rotem', 'ROTEM', 6, 2, 7, 3, 'bolt', 0x9c2140, 0x23408e, 0xff86b4, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'none' },
    { hair: 'short', beard: 'goatee', top: 'tee', bottom: 'jeans', shoes: 'sneakers', gloves: 'none' },
    { weight: 82, height: 183, sup: 'code', supName: 'Code Crash' }),
  f('shadma', 'SHADMA', 4, 9, 6, 9, 'quake', 0x8a5a2b, 0xc9a13a, 0xf0a860, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'none' },
    { hair: 'curly', top: 'tee', bottom: 'joggers', shoes: 'sneakers', gloves: 'none' },
    { weight: 65, height: 160, sup: 'yell', supName: 'Big Scream' }),
  f('tapi', 'TAPI', 9, 5, 2, 6, 'spin', 0x20a5a0, 0x14282a, 0x55f0e4, { hair: 'own', top: 'own', bottom: 'own', shoes: 'barefoot', gloves: 'none' },
    { hair: 'long', top: 'tee', bottom: 'joggers', shoes: 'barefoot', gloves: 'none' },
    { weight: 87, height: 187, sup: 'butt', supName: 'Butt Slam' }),
  f('damian', 'DAMIAN', 9, 6, 2, 9, 'bolt', 0x8e9aa3, 0x1b2126, 0xe4eef4, { hair: 'own', top: 'own', bottom: 'own', shoes: 'barefoot', gloves: 'none' },
    { hair: 'side', top: 'gi', bottom: 'gipants', shoes: 'barefoot', gloves: 'none' },
    { weight: 80, height: 175, sup: 'lock', supName: 'Judo Slam' }),
  f('polak', 'POLAK', 5, 3, 3, 8, 'rush', 0xc9c23a, 0x26261a, 0xf5ee6a, { hair: 'own', top: 'own', bottom: 'own', shoes: 'own', gloves: 'own' },
    { hair: 'short', top: 'tank', bottom: 'joggers', shoes: 'boots', gloves: 'wraps' },
    { weight: 70, height: 178, sup: 'head', supName: 'Headbutt' }),
];
export const charOf = id => CHARS.find(c => c.id === id);
