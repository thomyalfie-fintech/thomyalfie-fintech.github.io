import * as THREE from 'three';
const rnd = (s => () => (s = (s * 16807) % 2147483647) / 2147483647)(4217);
const canvas = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
export const glowTex = canvas(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.55)'); r.addColorStop(.6, 'rgba(255,255,255,.12)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });

// Colour grading inside the tone mapping step, so it costs no extra pass: cold shadows, warm lights, a little more contrast
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `vec3 CustomToneMapping( vec3 color ) {
  vec3 c = ACESFilmicToneMapping( color ); float l = dot( c, vec3( .2126, .7152, .0722 ) );
  c *= mix( vec3( .88, 1.01, 1.12 ), vec3( 1.07, 1.0, .9 ), smoothstep( .04, .7, l ) ); c = mix( vec3( l ), c, 1.1 ); c = mix( c, c * c * ( 3. - 2. * c ), .32 ); return clamp( c, 0., 1. ); }`);
export function buildStage(real, renderer) {
  const scene = new THREE.Group(); real.add(scene);
  real.background = new THREE.Color(0x0a141c); real.fog = new THREE.Fog(0x12222c, 11, 46);
  // reflejos: un cuarto oscuro con paneles cálidos y fríos
  const env = new THREE.Scene(); const panel = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); env.add(m); };
  env.background = new THREE.Color(0x0d1a22); panel(0x9fd0ff, 5, 0, 7, -5, 9, 3); panel(0xff8a3a, 7, -8, 2, 1, 2, 4); panel(0xff8a3a, 7, 8, 2, 1, 2, 4); panel(0x6fa9c9, 1.6, 0, 6, 8, 12, 4);
  const pm = new THREE.PMREMGenerator(renderer); real.environment = pm.fromScene(env, .04).texture; real.environmentIntensity = .75; pm.dispose();

  real.add(new THREE.HemisphereLight(0x7fa6bf, 0x241a14, 1.0));
  const key = new THREE.DirectionalLight(0xffe2c4, 2.5); key.position.set(-3.5, 7.5, 6); key.castShadow = true; key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -6.5, right: 6.5, top: 5, bottom: -3, near: 1, far: 20 }); key.shadow.bias = -.0012; key.shadow.normalBias = .03; real.add(key);
  const rimA = new THREE.DirectionalLight(0x8fd0ff, 2.6); rimA.position.set(3, 5, -7); real.add(rimA);
  const rimB = new THREE.DirectionalLight(0xff8b45, 1.3); rimB.position.set(-7, 2.5, -3); real.add(rimB);

  // piso de losas mojadas
  const seedTiles = (g, w, h, rough) => {
    g.fillStyle = rough ? '#777' : '#20272a'; g.fillRect(0, 0, w, h); const n = 8, s = w / n;
    for (let y = 0; y < n; y++) for (let x = -1; x < n; x++) {
      const o = (y % 2) * s / 2, v = rnd();
      g.fillStyle = rough ? `rgb(${[0, 1, 2].map(() => 120 + v * 70 | 0)})` : `rgb(${50 + v * 22 | 0},${59 + v * 23 | 0},${61 + v * 21 | 0})`;
      g.fillRect(x * s + o + 2, y * s + 2, s - 4, s - 4); if (x * s + o + s > w) g.fillRect(x * s + o + 2 - w, y * s + 2, s - 4, s - 4);
    }
    for (let i = 0; i < 1600; i++) { g.fillStyle = rough ? `rgba(0,0,0,${rnd() * .25})` : `rgba(${rnd() < .5 ? '0,0,0' : '170,190,190'},${rnd() * .1})`; const r = rnd() * 9; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, r * 1.7, r, rnd() * 3, 0, 7); g.fill(); }
    if (rough) for (let i = 0; i < 26; i++) { const x = rnd() * w, y = rnd() * h, r = 20 + rnd() * 70; const q = g.createRadialGradient(x, y, r * .5, x, y, r); q.addColorStop(0, 'rgba(52,52,52,.9)'); q.addColorStop(1, 'rgba(18,18,18,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); }
  };
  const col = canvas(1024, 1024, (g, w, h) => seedTiles(g, w, h, 0)), rough = canvas(1024, 1024, (g, w, h) => seedTiles(g, w, h, 1)); rough.colorSpace = THREE.NoColorSpace;
  for (const t of [col, rough]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3.5, 2); t.anisotropy = 8; }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(28, 16), new THREE.MeshStandardMaterial({ color: 0x9a9a9a, map: col, roughnessMap: rough, roughness: 1, metalness: .15 })); floor.rotation.x = -Math.PI / 2; floor.position.z = -1; floor.receiveShadow = true; scene.add(floor);

  const stone = new THREE.MeshStandardMaterial({ color: 0x36444a, roughness: .8 }), darkS = new THREE.MeshStandardMaterial({ color: 0x1a2429, roughness: .9 }), wood = new THREE.MeshStandardMaterial({ color: 0x5b2318, roughness: .55 });
  const add = (g, m, x, y, z, shadow) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = !!shadow; o.receiveShadow = true; scene.add(o); return o; };
  // baranda y escalones del fondo
  add(new THREE.BoxGeometry(28, .5, .7), stone, 0, .25, -6.2); add(new THREE.BoxGeometry(28, 1, .7), stone, 0, .5, -6.9); add(new THREE.BoxGeometry(28, 1.5, 3), darkS, 0, .75, -8.6);
  // columnas
  for (const x of [-9.2, -5.6, 5.6, 9.2]) {
    add(new THREE.CylinderGeometry(.42, .5, 6.4, 14), wood, x, 4.1, -7.6); add(new THREE.CylinderGeometry(.68, .78, .5, 14), stone, x, 1.6, -7.6); add(new THREE.BoxGeometry(1.5, .28, 1.2), darkS, x, 7.3, -7.6);
    for (const y of [2.5, 6.4]) add(new THREE.TorusGeometry(.46, .06, 6, 20), new THREE.MeshStandardMaterial({ color: 0xb08a4a, roughness: .35, metalness: .9 }), x, y, -7.6).rotation.x = Math.PI / 2;
  }
  // techo curvo
  const roofS = new THREE.Shape(); roofS.moveTo(-12.5, 1.5); roofS.quadraticCurveTo(-7, -.05, 0, 0); roofS.quadraticCurveTo(7, -.05, 12.5, 1.5); roofS.lineTo(11, 1.55); roofS.quadraticCurveTo(6, 1.1, 0, 1.2); roofS.quadraticCurveTo(-6, 1.1, -11, 1.55);
  const roof = add(new THREE.ExtrudeGeometry(roofS, { depth: 2.2, bevelEnabled: false, curveSegments: 24 }), darkS, 0, 7.45, -8.6);
  // gran gota de piedra y luz en el centro: el emblema de Imber
  const drop = new THREE.Shape(); drop.moveTo(0, 1.75); drop.bezierCurveTo(.35, 1.0, 1.05, .45, 1.05, -.35); drop.absarc(0, -.35, 1.05, 0, Math.PI, true); drop.bezierCurveTo(-1.05, .45, -.35, 1.0, 0, 1.75);
  const ring = add(new THREE.TorusGeometry(2.25, .2, 10, 48), stone, 0, 4.55, -8.3); const disc = add(new THREE.CircleGeometry(2.2, 40), darkS, 0, 4.55, -8.38);
  const emblem = add(new THREE.ShapeGeometry(drop, 20), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2f7f97), fog: false }), 0, 4.45, -8.2);
  // faroles
  const lamps = [], glowM = c => new THREE.SpriteMaterial({ map: glowTex, color: c, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  for (const [x, y, z, s] of [[-7.4, 4.9, -7, 1], [7.4, 4.9, -7, 1], [-3.7, 5.7, -7.2, .8], [3.7, 5.7, -7.2, .8]]) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
    const body = new THREE.Mesh(new THREE.SphereGeometry(.42, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff9a45).multiplyScalar(1.25), fog: false })); body.scale.y = 1.2; g.add(body);
    for (const q of [.5, -.5]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(.2, .24, .12, 12), darkS); c.position.y = q; g.add(c); }
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(.015, .015, 3), darkS); cord.position.y = 2; g.add(cord);
    const sp = new THREE.Sprite(glowM(0xff7a28)); sp.scale.setScalar(4.2); sp.material.opacity = .5; g.add(sp); scene.add(g); lamps.push(g);
    // reflejo alargado en el piso mojado
    const r = new THREE.Mesh(new THREE.PlaneGeometry(1.5 * s, 7), new THREE.MeshBasicMaterial({ map: glowTex, color: 0xff7a28, transparent: true, opacity: .22, blending: THREE.AdditiveBlending, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.set(x * .86, .012, -2.6); scene.add(r);
  }
  const er = new THREE.Mesh(new THREE.PlaneGeometry(4, 8), new THREE.MeshBasicMaterial({ map: glowTex, color: 0x3fb4d8, transparent: true, opacity: .2, blending: THREE.AdditiveBlending, depthWrite: false })); er.rotation.x = -Math.PI / 2; er.position.set(0, .011, -2.4); scene.add(er);
  // cielo: montañas y resplandor
  const sky = canvas(1024, 512, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#07101a'); s.addColorStop(.6, '#1d3947'); s.addColorStop(1, '#3a5a60'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) { const x = rnd() * w, y = rnd() * h * .6, r = 60 + rnd() * 130; const q = g.createRadialGradient(x, y, 0, x, y, r); const a = .05 + rnd() * .09; q.addColorStop(0, rnd() < .5 ? `rgba(120,160,175,${a})` : `rgba(4,9,14,${a * 2})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    [['#24434d', 300, 90], ['#18313a', 360, 80], ['#0f2129', 420, 60]].forEach(([c, y, a], k) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, y - Math.abs(Math.sin(x * .006 * (k + 1) + k * 2)) * a - Math.abs(Math.sin(x * .021 + k)) * a * .35 + rnd() * 5); g.lineTo(w, h); g.fill(); });
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(74, 34), new THREE.MeshBasicMaterial({ map: sky, fog: false, depthWrite: false })); back.position.set(0, 9, -26); back.renderOrder = -1; scene.add(back);
  // lluvia
  const N = 420, rg = new THREE.BufferGeometry(), rp = new Float32Array(N * 6), rs = []; for (let i = 0; i < N; i++) rs.push({ x: rnd() * 22 - 11, y: rnd() * 10, z: rnd() * 12 - 7, v: 13 + rnd() * 6, l: .22 + rnd() * .28 });
  rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); const rain = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: 0xa9d4e6, transparent: true, opacity: .3, depthWrite: false })); rain.frustumCulled = false; scene.add(rain);
  const M = 34, ringG = new THREE.RingGeometry(.8, 1, 18); ringG.rotateX(-Math.PI / 2); const rip = new THREE.InstancedMesh(ringG, new THREE.MeshBasicMaterial({ color: 0x9ccbdc, transparent: true, opacity: .22, depthWrite: false }), M); rip.frustumCulled = false; scene.add(rip);
  const rr = Array.from({ length: M }, () => ({ x: 0, z: 0, t: rnd() })), mt = new THREE.Matrix4();
  let bolt = 6; const base = key.intensity;
  // lobby backdrop: amber light through rain
  const lob = canvas(1024, 512, (g, w, h) => {
    const q = g.createRadialGradient(w / 2, h * .42, 20, w / 2, h * .42, w * .62); q.addColorStop(0, '#ffc45e'); q.addColorStop(.35, '#e8872a'); q.addColorStop(.75, '#8a3a14'); q.addColorStop(1, '#3a160c'); g.fillStyle = q; g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const x = rnd() * w * 1.3, y = rnd() * h - 60, l = 60 + rnd() * 260; g.strokeStyle = `rgba(255,200,120,${.03 + rnd() * .1})`; g.lineWidth = .6 + rnd() * 2.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x - l * .3, y + l); g.stroke(); }
    g.globalCompositeOperation = 'source-over'; g.lineWidth = 16; g.strokeStyle = 'rgba(255,238,200,.5)'; g.beginPath(); g.arc(w / 2, h * .42, 142, 0, 7); g.stroke();
    g.fillStyle = 'rgba(255,238,200,.5)'; g.beginPath(); g.moveTo(w / 2, h * .42 - 112); g.bezierCurveTo(w / 2 + 24, h * .42 - 60, w / 2 + 72, h * .42 - 20, w / 2 + 72, h * .42 + 32); g.arc(w / 2, h * .42 + 32, 72, 0, Math.PI); g.bezierCurveTo(w / 2 - 72, h * .42 - 20, w / 2 - 24, h * .42 - 60, w / 2, h * .42 - 112); g.fill();
  });
  const lobby = new THREE.Mesh(new THREE.PlaneGeometry(19, 9.5), new THREE.MeshBasicMaterial({ map: lob, fog: false, toneMapped: false })); lobby.position.set(0, 1.05, -5); lobby.visible = false; real.add(lobby);
  return {
    key, back, set lobby(v) { lobby.visible = v; scene.visible = !v; }, group: scene, wall: lobby,
    flash() { bolt = 0; },
    update(dt, time, cx, calm) {
      rs.forEach((r, i) => { r.y -= r.v * dt; if (r.y < 0) { r.y += 10; r.x = rnd() * 22 - 11; } const k = i * 6, x = r.x + cx * .6; rp[k] = x; rp[k + 1] = r.y; rp[k + 2] = r.z; rp[k + 3] = x + r.l * .12; rp[k + 4] = r.y + r.l; rp[k + 5] = r.z; }); rg.attributes.position.needsUpdate = true;
      rr.forEach((r, i) => { r.t += dt * 2.4; if (r.t > 1) { r.t -= 1; r.x = cx + rnd() * 13 - 6.5; r.z = rnd() * 7 - 4; } const s = .02 + r.t * .15; mt.makeScale(s * (r.t > .92 ? 0 : 1), 1, s); mt.setPosition(r.x, .014, r.z); rip.setMatrixAt(i, mt); }); rip.instanceMatrix.needsUpdate = true;
      lamps.forEach((l, i) => { l.rotation.z = Math.sin(time * 1.1 + i) * .05; });
      bolt += dt; const b = calm ? 0 : bolt < .09 ? 1 : bolt < .15 ? .15 : bolt < .5 ? Math.max(0, .8 - (bolt - .15) * 2.3) : 0; back.material.color.setScalar(1 + b * 1.7); rimA.intensity = 2.6 + b * 5; key.intensity = base;
      emblem.material.color.setHex(0x23687e).multiplyScalar(1 + Math.sin(time * 1.7) * .14);
    },
  };
}
