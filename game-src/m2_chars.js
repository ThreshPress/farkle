
/* ===================== CHARACTERS ===================== */
// Stylised tabletop figures: seated, facing +Z, table top at y = 0.
const ARM_L1 = 2.05, ARM_L2 = 1.9;
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _q1 = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const DOWN = new THREE.Vector3(0, -1, 0);

function torsoGeo(kind) {
  return G('torso' + kind, () => {
    const p = kind === 'robe'
      ? [[0, -3.4], [2.15, -3.4], [2.45, -2.2], [2.4, -.6], [2.2, 1], [2.05, 2.3], [1.72, 3.35], [1.15, 4.0], [.55, 4.3], [0, 4.32]]
      : [[0, -3.3], [1.95, -3.3], [2.28, -2.2], [2.3, -.8], [2.12, .9], [2.02, 2.25], [1.74, 3.3], [1.18, 3.98], [.58, 4.28], [0, 4.3]];
    const g = lathe(p, 36); g.scale(1, 1, .84); return g;
  });
}
function sphere(r, ws = 24, hs = 16) { return G('sph' + r + ws, () => new THREE.SphereGeometry(r, ws, hs)); }
function capsule(r, l) { return G('cap' + r + l, () => new THREE.CapsuleGeometry(r, l, 6, 14)); }
function torus(r, t, arc = TAU, rs = 10, ts = 36) { return G('tor' + r + t + arc, () => new THREE.TorusGeometry(r, t, rs, ts, arc)); }

function dbl(m) { const c = rimify(m.clone()); c.side = THREE.DoubleSide; return c; }
function makeChar(lookIn, opt = {}) {
  const L = FK.sanitizeLook(lookIn);
  const skinC = new THREE.Color(PAL.skin[L.sk]), hairC = PAL.hair[L.hc], c1 = PAL.cloth[L.c1], c2 = PAL.cloth[L.c2];
  const mats = {
    skin: M(skinC, .52, { rimK: .8 }),
    blush: new THREE.MeshBasicMaterial({ color: '#ff7a7a', transparent: true, opacity: .28, depthWrite: false }),
    hair: M(hairC, .48, { rimK: 1.3 }),
    c1: clothMat(c1), c2: clothMat(c2),
    dark: M('#1b120c', .55), white: M('#fbf7f0', .25, { rimK: .2 }),
    iris: M(PAL.eyes[L.ey], .12, { rimK: 0 }), shine: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    leather: M('#5a3a22', .6), lips: M(new THREE.Color(PAL.skin[L.sk]).lerp(new THREE.Color('#a8343a'), .5), .45),
  };
  const root = new THREE.Group(); root.name = 'char';
  const body = new THREE.Group(); root.add(body);
  const add = (geo, mat, parent = body, pos, rot, scl, cast = true) => {
    const m = mesh(geo, mat, cast, true);
    if (pos) m.position.set(...pos); if (rot) m.rotation.set(...rot); if (scl) m.scale.set(...scl);
    parent.add(m); return m;
  };

  /* --- stool & legs (mostly hidden under the table) --- */
  const wood = M('#4a2e19', .7);
  add(G('stool', () => new THREE.CylinderGeometry(2.2, 2.1, .5, 24)), wood, root, [0, -3.75, -.3]);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5; add(G('sleg', () => new THREE.CylinderGeometry(.16, .2, 3.6, 8)), wood, root, [Math.sin(a) * 1.5, -5.75, Math.cos(a) * 1.5 - .3], [Math.cos(a) * .12, 0, -Math.sin(a) * .12]); }
  const pants = M(new THREE.Color(c2).multiplyScalar(.45), .8);
  for (const s of [-1, 1]) {
    add(capsule(.62, 1.8), pants, root, [s * .95, -3.05, .95], [Math.PI / 2, 0, 0]);
    add(capsule(.55, 2.8), pants, root, [s * .95, -5.0, 2.05]);
    add(sphere(.72), mats.leather, root, [s * .95, -6.95, 2.45], null, [1, .7, 1.45]);
  }

  /* --- torso & outfit --- */
  const out = L.out;
  const shirtMat = out === 4 ? clothMat('#d8ccb0') : out === 2 ? M('#8d9196', .45, { metalness: .85, map: T.chain().map, bumpMap: T.chain().bump, bumpScale: 2 }) : mats.c1;
  add(torsoGeo(out === 1 ? 'robe' : 'tunic'), shirtMat);
  // belt
  add(torus(2.27, .2), out === 1 ? clothMat('#cbb88f') : mats.leather, body, [0, -.6, 0], [Math.PI / 2, 0, 0], [1, .84, 1]);
  if (out !== 1) add(G('buckle', () => new RoundedBoxGeometry(.62, .5, .2, 2, .06)), goldMat(), body, [0, -.6, 1.93]);
  // collar
  add(torus(.82, .24), out === 2 ? metalMat('#9aa0a6') : mats.c2, body, [0, 4.02, 0], [Math.PI / 2, 0, 0]);
  if (out === 1) { // mantle
    const mant = add(G('mantle', () => lathe([[.95, 4.35], [1.6, 4.0], [2.25, 3.25], [2.62, 2.35], [2.72, 1.9], [2.6, 1.85]], 36)), mats.c2);
    mant.scale.set(1, 1, .9); mant.material = dbl(mats.c2);
    add(sphere(.22), goldMat(), body, [0, 3.6, 1.62]);
  }
  if (out === 2) { // tabard + pauldrons
    const tab = add(G('tabard', () => new RoundedBoxGeometry(2.4, 5.4, .3, 2, .12)), mats.c1, body, [0, .7, 1.73], [-.06, 0, 0]);
    add(G('crossV', () => new THREE.BoxGeometry(.38, 3.2, .06)), mats.c2, tab, [0, .4, .17]);
    add(G('crossH', () => new THREE.BoxGeometry(1.7, .38, .06)), mats.c2, tab, [0, 1.0, .17]);
    for (const s of [-1, 1]) add(G('paul', () => new THREE.SphereGeometry(1.0, 20, 12, 0, TAU, 0, 1.6)), metalMat('#a9adb2', .3), body, [s * 1.85, 3.2, 0], [0, 0, -s * .5], [1, .8, 1]);
  }
  if (out === 3) { // doublet buttons + ruff
    for (let i = 0; i < 5; i++) add(sphere(.13, 10, 8), goldMat(), body, [0, 3.2 - i * .78, 1.72 + Math.sin(i * .5) * .05 + (i > 2 ? .08 : 0)]);
    add(torus(.95, .36, TAU, 12, 28), clothMat('#f4efe4'), body, [0, 4.15, 0], [Math.PI / 2, 0, 0], [1, 1, .55]);
  }
  if (out === 4) { // open vest + strap
    const vest = add(G('vest', () => { const g = lathe([[1.98, -1.3], [2.38, -.8], [2.2, .9], [2.1, 2.25], [1.82, 3.3], [1.25, 3.95]], 36, Math.PI * .16 + Math.PI, TAU - Math.PI * .32); g.rotateY(Math.PI); g.scale(1, 1, .86); return g; }), mats.c1);
    vest.material = dbl(mats.c1);
    const strap = add(torus(2.25, .14), mats.leather, body, [0, 1.2, 0], [Math.PI / 2, .65, 0], [1, .86, 1]);
  }

  /* --- head --- */
  const head = new THREE.Group(); head.position.set(0, 6.65, 0); body.add(head);
  add(G('neck', () => new THREE.CylinderGeometry(.58, .66, 1.1, 16)), mats.skin, body, [0, 4.6, 0]);
  add(sphere(2.3, 40, 28), mats.skin, head, [0, 0, 0], null, [1, .97, .95]);
  for (const s of [-1, 1]) add(sphere(.52, 16, 12), mats.skin, head, [s * 2.18, -.05, .05], null, [.45, .85, .7]);
  add(sphere(.31, 16, 12), M(skinC.clone().lerp(new THREE.Color('#d9776b'), .2), .45, { rimK: .5 }), head, [0, -.32, 2.22], null, [1, .9, .9]);
  for (const s of [-1, 1]) { const b = add(G('blush', () => new THREE.CircleGeometry(.4, 20)), mats.blush, head, [s * 1.3, -.5, 1.72], [0, s * .62, 0], null, false); b.renderOrder = 2; }
  const eyes = [], brows = [];
  for (const s of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(s * .78, .22, 1.95); head.add(e);
    add(sphere(.46, 20, 14), mats.white, e, [0, 0, 0], null, [1, 1.18, .45], false);
    add(sphere(.31, 18, 12), mats.iris, e, [0, -.03, .14], null, [1, 1.1, .42], false);
    add(sphere(.085, 8, 6), mats.shine, e, [-.1 * s - .02, .12, .3], null, null, false);
    eyes.push(e);
    const br = new THREE.Group(); br.position.set(s * .8, .98, 2.02); head.add(br);
    add(capsule(.11, .5), mats.hair, br, [0, 0, 0], [0, 0, Math.PI / 2], null, false);
    brows.push(br);
  }
  // mouths
  const mouth = new THREE.Group(); mouth.position.set(0, -1.02, 2.0); head.add(mouth);
  const mSmile = add(torus(.34, .075, Math.PI, 8, 18), mats.lips, mouth, [0, .12, 0], [0, 0, Math.PI], null, false);
  const mOpen = add(sphere(.4, 18, 12), M('#5a1a1c', .6, { rimK: 0 }), mouth, [0, -.02, -.05], null, [1, .75, .4], false);
  const mFlat = add(capsule(.07, .4), mats.lips, mouth, [0, 0, 0], [0, 0, Math.PI / 2], null, false);
  const mFrown = add(torus(.3, .07, Math.PI, 8, 18), mats.lips, mouth, [0, -.12, 0], null, null, false);
  for (const mm of [mSmile, mOpen, mFlat, mFrown]) mm.userData.keep = true;

  /* --- hair --- */
  const hairCap = (tilt = -.3, th = 1.32) => add(G('hcap' + th, () => new THREE.SphereGeometry(2.42, 36, 18, 0, TAU, 0, th)), mats.hair, head, [0, .08, -.05], [tilt, 0, 0], [1, .98, .97]);
  const hasHood = L.hat === 1, bigHat = L.hat === 4 || L.hat === 5 || L.hat === 6;
  if (L.hs !== 5 && !hasHood) hairCap(L.hs === 4 ? -.15 : -.3, L.hs === 4 ? 1.1 : 1.32);
  if (L.hs === 0 && !hasHood) for (let i = -2; i <= 2; i++) add(sphere(.55, 12, 10), mats.hair, head, [i * .55, 1.5 - Math.abs(i) * .1, 1.6 - Math.abs(i) * .2], [.4, 0, i * .2], [1, .55, .7]);
  if (L.hs === 1) {
    add(sphere(2.35, 30, 20), mats.hair, head, [0, -1.15, -.85], null, [1.04, 1.45, .74]);
    for (const s of [-1, 1]) add(capsule(.52, 2.2), mats.hair, head, [s * 2.0, -1.6, .55], [0, 0, s * .08]);
  }
  if (L.hs === 2) { add(sphere(.95, 20, 14), mats.hair, head, [0, 2.15, -.95]); add(torus(.55, .16), mats.c2, head, [0, 1.75, -.85], [1.2, 0, 0]); }
  if (L.hs === 3) for (const s of [-1, 1]) for (let k = 0; k < 6; k++) add(sphere(.42 - k * .03, 12, 10), mats.hair, head, [s * (1.95 - k * .02), -1.0 - k * .62, .55 + k * .1]);
  if (L.hs === 3) for (const s of [-1, 1]) add(sphere(.24, 10, 8), mats.c2, head, [s * 1.92, -4.55, 1.08]);
  if (L.hs === 4 && !hasHood) {
    for (let i = 0; i < 34; i++) {
      const y = 1 - (i / 33) * 1.15, r = Math.sqrt(1 - y * y), a = i * 2.39996;
      if (y < -.05 && Math.cos(a) > .3) continue;
      add(sphere(.72, 12, 10), mats.hair, head, [Math.sin(a) * r * 2.25, y * 2.25 + .15, Math.cos(a) * r * 2.15 - .1], null, null, i % 3 === 0);
    }
  }
  if (L.hs === 5) { add(torus(2.18, .42, TAU, 12, 40), mats.hair, head, [0, .55, -.15], [Math.PI / 2 + .2, 0, 0], [1, 1, .8]); }

  /* --- facial hair --- */
  if (L.fh === 1 || L.fh === 2 || L.fh === 4) for (const s of [-1, 1]) add(capsule(.16, .62), mats.hair, head, [s * .45, -.68, 2.12], [0, 0, s * 1.15]);
  if (L.fh === 2) add(sphere(1, 24, 16), mats.hair, head, [0, -1.95, 1.05], null, [1.75, 1.25, 1.12]);
  if (L.fh === 3) add(G('goatee', () => new THREE.ConeGeometry(.42, 1.1, 14)), mats.hair, head, [0, -2.05, 1.72], [Math.PI + .35, 0, 0]);
  if (L.fh === 4) add(sphere(1, 24, 16), mats.hair, head, [0, -2.7, 1.15], null, [1.4, 2.05, 1.0]);

  /* --- headwear --- */
  const hatGroup = new THREE.Group(); head.add(hatGroup);
  if (L.hat === 1) {
    const hm = dbl(mats.c1);
    add(G('hood', () => new THREE.SphereGeometry(2.78, 36, 20, Math.PI / 2 + .95, TAU - 1.9, 0, 2.25)), hm, hatGroup, [0, .15, -.12], null, [1, 1.02, 1]);
    add(G('cowl', () => lathe([[1.0, -2.0], [2.2, -2.4], [3.0, -3.2], [3.15, -3.55]], 36)), hm, hatGroup, [0, -.2, -.15]);
    add(G('liri', () => new THREE.ConeGeometry(.55, 3.6, 14)), hm, hatGroup, [0, .1, -3.0], [-1.9, 0, 0]);
    // fringe peeking out
    for (let i = -1; i <= 1; i++) add(sphere(.5, 10, 8), mats.hair, head, [i * .6, 1.45, 1.62], [.4, 0, 0], [1, .5, .7]);
  }
  if (L.hat === 2) {
    const cap = add(sphere(2.4, 28, 14), mats.c1, hatGroup, [0, 1.8, -.15], [-.18, 0, .12], [1.12, .38, 1.1]);
    add(torus(2.18, .2), mats.c2, hatGroup, [0, 1.55, -.1], [Math.PI / 2 - .18, .1, 0]);
    const f = add(sphere(.5, 12, 10), M(c2 === c1 ? '#f2efe8' : c2, .5), hatGroup, [1.3, 2.9, -1.4], [-.9, .3, -.5], [.32, 2.6, .9]);
    add(capsule(.04, 2.4), M('#efe8da', .4), hatGroup, [1.3, 2.9, -1.4], [-.9, .3, -.5]);
  }
  if (L.hat === 3) {
    const gm = goldMat();
    add(G('crown', () => new THREE.CylinderGeometry(2.05, 2.15, .75, 36, 1, true)), gm, hatGroup, [0, 2.0, -.1]).material.side = THREE.DoubleSide;
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; add(G('cpt', () => new THREE.ConeGeometry(.26, .75, 10)), gm, hatGroup, [Math.sin(a) * 2.05, 2.7, Math.cos(a) * 2.05 - .1]); add(sphere(.13, 8, 6), gm, hatGroup, [Math.sin(a) * 2.05, 3.1, Math.cos(a) * 2.05 - .1]); }
    const gems = [M('#c0182c', .1, { emissive: '#5a0010', metalness: .2 }), M('#1f5fd6', .1, { emissive: '#001a5a', metalness: .2 })];
    for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; add(sphere(.2, 12, 10), gems[i % 2], hatGroup, [Math.sin(a) * 2.13, 2.0, Math.cos(a) * 2.13 - .1], null, [1, 1, .6]).lookAt(0, 2, 0); }
  }
  if (L.hat === 4) {
    const wm = mats.c1;
    add(G('wbrim', () => new THREE.CylinderGeometry(3.6, 3.6, .14, 40)), wm, hatGroup, [0, 1.55, -.15], [-.12, 0, 0]);
    add(G('wcone', () => { const g = new THREE.ConeGeometry(2.15, 6.2, 32, 12); const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) + 3.1, k = Math.pow(y / 6.2, 2.2); p.setZ(i, p.getZ(i) - k * 2.2); p.setX(i, p.getX(i) + k * .4); } g.computeVertexNormals(); return g; }), wm, hatGroup, [0, 4.6, -.4], [-.12, 0, 0]);
    add(torus(2.12, .2), mats.c2, hatGroup, [0, 1.85, -.2], [Math.PI / 2 - .12, 0, 0]);
    add(G('star', () => new THREE.OctahedronGeometry(.42)), M('#ffd35a', .3, { emissive: '#a06a00', metalness: .6 }), hatGroup, [0, 2.7, 1.62], [0, 0, .3]);
  }
  if (L.hat === 5) {
    const mm = metalMat('#a2a6ab', .3);
    add(G('helm', () => new THREE.SphereGeometry(2.55, 32, 16, 0, TAU, 0, 1.45)), mm, hatGroup, [0, .45, -.05]);
    const br = add(G('hbrim', () => lathe([[2.45, 0], [3.2, -.35], [3.75, -.72], [3.8, -.82], [3.7, -.82], [3.1, -.45], [2.4, -.1]], 40)), mm, hatGroup, [0, 1.0, -.05]);
    br.material = dbl(mm);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; add(sphere(.11, 8, 6), mm, hatGroup, [Math.sin(a) * 2.5, .95, Math.cos(a) * 2.5 - .05]); }
  }
  if (L.hat === 6) {
    const s = T.straw(); const sm = M('#e0bf73', .8, { map: s.map, bumpMap: s.bump, bumpScale: 1.5, side: THREE.DoubleSide });
    add(G('sbrim', () => lathe([[0, .0], [2.0, 0], [3.6, -.25], [4.4, -.75], [4.45, -.85], [4.3, -.82], [3.5, -.4], [1.9, -.12]], 40)), sm, hatGroup, [0, 1.65, -.1], [-.1, 0, 0]);
    add(G('scrown', () => lathe([[2.05, 0], [2.0, 1.2], [1.6, 1.75], [0, 1.85]], 32)), sm, hatGroup, [0, 1.6, -.15], [-.1, 0, 0]);
    add(G('sband', () => new THREE.CylinderGeometry(2.04, 2.07, .42, 32, 1, true)), mats.c1, hatGroup, [0, 1.85, -.13], [-.1, 0, 0]).material.side = THREE.DoubleSide;
  }
  if (L.hat === 7) {
    add(torus(2.2, .22, TAU, 8, 40), M('#3f6b2a', .6), hatGroup, [0, 1.35, -.1], [Math.PI / 2 - .25, 0, 0]);
    const fc = ['#ffd1e0', '#fff3b0', '#d6c2ff', '#ffffff', '#ffb3a6'];
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * TAU; const x = Math.sin(a) * 2.2, z = Math.cos(a) * 2.2 - .1, y = 1.35 + Math.cos(a) * .55;
      const fm = M(fc[i % fc.length], .5, { rimK: .5 });
      for (let k = 0; k < 5; k++) { const b = k / 5 * TAU; add(sphere(.17, 8, 6), fm, hatGroup, [x + Math.sin(b) * .2, y + Math.cos(b) * .2, z], null, null, false); }
      add(sphere(.12, 8, 6), M('#f2b53a', .5), hatGroup, [x, y, z + .05]);
    }
  }

  /* --- arms (2-bone IK) --- */
  const arms = [];
  for (const s of [-1, 1]) {
    const sh = new THREE.Group(); sh.position.set(s * 1.72, 3.15, 0); body.add(sh);
    const up = add(capsule(.54, ARM_L1 - .3), out === 2 ? shirtMat : mats.c1, sh, [0, -ARM_L1 / 2, 0]);
    if (out === 3) add(sphere(.85, 16, 12), mats.c2, sh, [0, -.35, 0], null, [1, 1.1, 1]);
    const el = new THREE.Group(); el.position.set(0, -ARM_L1, 0); sh.add(el);
    add(capsule(.47, ARM_L2 - .3), out === 2 ? shirtMat : mats.c1, el, [0, -ARM_L2 / 2, 0]);
    add(torus(.47, .13), mats.c2, el, [0, -ARM_L2 + .3, 0], [Math.PI / 2, 0, 0]);
    const hand = new THREE.Group(); hand.position.set(0, -ARM_L2, 0); el.add(hand);
    add(sphere(.58, 18, 12), mats.skin, hand, [0, -.25, 0], null, [.92, 1.05, .78]);
    add(capsule(.17, .35), mats.skin, hand, [s * -.45, -.05, .25], [.4, 0, s * .7]);
    const rest = new THREE.Vector3(s * 1.55, .55, 2.9);
    arms.push({ s, sh, el, hand, target: rest.clone(), cur: rest.clone(), rest });
  }

  /* --- behaviour --- */
  const st = { mood: 'idle', moodT: 0, blink: rand(1, 4), blinkT: 0, look: new THREE.Vector3(0, 1, 12), lookW: null, yaw: 0, pitch: 0, phase: rand(0, TAU), hold: null, cheer: 0, sad: 0, lean: 0, talk: 0, active: false };
  function setMood(m, hold = 2.5) { st.mood = m; st.moodT = hold; }
  function face(dt, t) {
    const m = st.mood;
    // brows
    const bTilt = m === 'sad' ? .42 : m === 'focus' ? -.3 : m === 'shock' ? 0 : m === 'cheer' || m === 'happy' ? .12 : .05;
    const bY = m === 'shock' ? 1.25 : m === 'cheer' ? 1.12 : m === 'sad' ? .98 : 1.0;
    brows.forEach((b, i) => { const s = i ? 1 : -1; b.rotation.z = damp(b.rotation.z, -s * bTilt, 12, dt); b.position.y = damp(b.position.y, bY, 12, dt); });
    // eyes (blink + squint)
    st.blink -= dt; if (st.blink < 0) { st.blinkT = .14; st.blink = rand(2, 5.5); }
    st.blinkT = Math.max(0, st.blinkT - dt);
    const sq = m === 'happy' || m === 'cheer' ? .62 : m === 'sad' ? .7 : m === 'shock' ? 1.18 : 1;
    const open = st.blinkT > 0 ? .08 : sq;
    eyes.forEach(e => { e.scale.y = damp(e.scale.y, open, 30, dt); });
    // mouth shapes
    mSmile.visible = m === 'happy' || m === 'idle' || m === 'focus';
    mOpen.visible = m === 'cheer' || m === 'shock';
    mFrown.visible = m === 'sad';
    mFlat.visible = false;
    if (m === 'focus') { mSmile.visible = false; mFlat.visible = true; }
    if (mOpen.visible) mOpen.scale.y = (m === 'cheer' ? .75 + Math.abs(Math.sin(t * 9)) * .3 : .95);
    if (m === 'idle') mSmile.scale.set(.8, .7, 1); else mSmile.scale.set(1, 1, 1);
  }
  function solveArm(a) {
    // target and shoulder in body space
    const S = _v1.copy(a.sh.position); const Tt = _v2.copy(a.cur).applyMatrix4(invBody);
    const d = _v3.copy(Tt).sub(S); let dist = d.length();
    dist = clamp(dist, .3, ARM_L1 + ARM_L2 - .02); d.normalize();
    const cosA = clamp((ARM_L1 * ARM_L1 + dist * dist - ARM_L2 * ARM_L2) / (2 * ARM_L1 * dist), -1, 1);
    const A = Math.acos(cosA);
    const pole = new THREE.Vector3(a.s * .9, -1, -.6).normalize();
    const pp = pole.clone().sub(d.clone().multiplyScalar(pole.dot(d))).normalize();
    const u = d.clone().multiplyScalar(Math.cos(A)).add(pp.multiplyScalar(Math.sin(A))).normalize();
    a.sh.quaternion.setFromUnitVectors(DOWN, u);
    const E = S.clone().add(u.clone().multiplyScalar(ARM_L1));
    const f = S.clone().add(d.clone().multiplyScalar(dist)).sub(E).normalize();
    _q1.setFromUnitVectors(DOWN, f);
    _q2.copy(a.sh.quaternion).invert();
    a.el.quaternion.copy(_q2.multiply(_q1));
  }
  const tmpM = new THREE.Matrix4(), invBody = new THREE.Matrix4();
  function update(dt, t) {
    st.moodT -= dt;
    if (st.moodT < 0 && st.mood !== 'idle') st.mood = st.active ? 'focus' : 'idle';
    const m = st.mood;
    // body motion
    const breathe = Math.sin(t * 1.7 + st.phase) * .012;
    body.scale.set(1 - breathe * .5, 1 + breathe, 1 - breathe * .5);
    const bounce = m === 'cheer' ? Math.abs(Math.sin(t * 7.5)) * .7 : 0;
    body.position.y = damp(body.position.y, bounce + (m === 'sad' ? -.35 : 0), 14, dt);
    st.lean = damp(st.lean, st.active ? .1 : m === 'sad' ? .16 : 0, 4, dt);
    body.rotation.x = st.lean + Math.sin(t * .6 + st.phase) * .015;
    body.rotation.z = Math.sin(t * .45 + st.phase * 2) * .02 + (m === 'cheer' ? Math.sin(t * 7.5) * .05 : 0);
    // head looks at the world target
    let yaw = 0, pitch = 0;
    if (st.lookW) {
      tmpM.copy(root.matrixWorld).invert();
      const lp = _v1.copy(st.lookW).applyMatrix4(tmpM).sub(_v2.set(0, 6.65 + body.position.y, 0));
      yaw = clamp(Math.atan2(lp.x, lp.z), -.9, .9);
      pitch = clamp(-Math.atan2(lp.y, Math.hypot(lp.x, lp.z)), -.25, .55);
    }
    if (m === 'sad') pitch = .45; if (m === 'cheer') pitch = -.3;
    st.yaw = damp(st.yaw, yaw + Math.sin(t * .3 + st.phase) * .05, 5, dt);
    st.pitch = damp(st.pitch, pitch, 5, dt);
    head.rotation.set(st.pitch, st.yaw, m === 'happy' ? Math.sin(t * 3) * .06 : 0);
    face(dt, t);
    // hands
    body.updateMatrix(); invBody.copy(body.matrix).invert();
    for (const a of arms) {
      let tg = a.rest.clone();
      tg.y += Math.sin(t * 1.3 + st.phase + a.s) * .05;
      if (st.hold && a.s === 1) tg.copy(st.hold.right);
      else if (st.hold && a.s === -1 && st.hold.left) tg.copy(st.hold.left);
      else if (m === 'cheer') tg.set(a.s * 2.1, 9.4 + Math.sin(t * 7.5 + a.s) * .4, 1.2);
      else if (m === 'sad') tg.set(a.s * 1.75, 6.6, 1.9);
      else if (m === 'shock') tg.set(a.s * 1.6, 5.2, 2.6);
      else if (m === 'happy') tg.set(a.s * 1.4, 2.4 + Math.sin(t * 10 + (a.s > 0 ? 0 : 1.6)) * .35, 3.0);
      a.cur.lerp(tg, 1 - Math.exp(-(st.hold ? 40 : 9) * dt));
      solveArm(a);
    }
  }
  mergeStatic(root);
  const api = {
    root, body, head, arms, st, setMood, update, mats,
    setActive(v) { st.active = v; if (st.mood === 'idle' || st.mood === 'focus') st.mood = v ? 'focus' : 'idle'; },
    lookAt(w) { st.lookW = w; },
    dispose() {
      root.traverse(o => { if (o.isMesh && o.userData.merged) o.geometry.dispose(); });
      root.traverse(o => { if (o.isMesh && o.material && !o.material.userData.shared) { const ms = Array.isArray(o.material) ? o.material : [o.material]; ms.forEach(mm => { if (!Object.values(DMAT).includes(mm)) mm.dispose && mm.dispose(); }); } });
    },
  };
  return api;
}
