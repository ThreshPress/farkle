
/* ===================== DICE & CUPS ===================== */
const PIPS = { 1: [[.5, .5]], 2: [[.27, .27], [.73, .73]], 3: [[.27, .27], [.5, .5], [.73, .73]], 4: [[.27, .27], [.73, .27], [.27, .73], [.73, .73]], 5: [[.27, .27], [.73, .27], [.5, .5], [.27, .73], [.73, .73]], 6: [[.27, .25], [.73, .25], [.27, .5], [.73, .5], [.27, .75], [.73, .75]] };
// BoxGeometry face order: +x, -x, +y, -y, +z, -z  -> values 3,4,1,6,2,5 (opposites sum to 7)
const FACE_VALUES = [3, 4, 1, 6, 2, 5];

function dieLook(type, dc, pc) {
  if (type === 'std' || !CATALOG[type] || !CATALOG[type].look) return { base: PAL.dice[dc] || PAL.dice[0], pip: PAL.pip[pc] || PAL.pip[0], style: 'resin', rough: .28 };
  return CATALOG[type].look;
}
function faceCanvas(v, L, size = 256) {
  const c = canvas(size), x = c.getContext('2d');
  const b = canvas(size), bx = b.getContext('2d');
  const base = hex2rgb(L.base);
  // base surface
  const img = x.createImageData(size, size), d = img.data;
  const bimg = bx.createImageData(size, size), bd = bimg.data;
  const sd = v * 13.7;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const u = i / size, w = j / size, k = (j * size + i) * 4;
    let t = 1, bump = 160;
    switch (L.style) {
      case 'bone': { const n = NZ.fbm(u * 3 + sd, w * 18, 4); const p = NZ.fbm(u * 40 + sd, w * 40, 2); t = .78 + n * .3 - (p > .72 ? .12 : 0); bump = 150 + n * 40 - (p > .72 ? 50 : 0); break; }
      case 'wood': { const n = NZ.fbm(u * 2 + sd, w * 14, 4); const r = Math.sin((u * 8 + n * 5) * TAU) * .5 + .5; t = .7 + r * .22 + n * .2; bump = 140 + r * 40; break; }
      case 'marble': { const n = NZ.fbm(u * 4 + sd, w * 4, 5); const vein = Math.abs(Math.sin((u + w * .6 + n * 1.6) * 9)); t = .86 + vein * .14 - (vein < .06 ? .25 : 0); break; }
      case 'jade': { const n = NZ.fbm(u * 5 + sd, w * 5, 5); t = .7 + n * .5; break; }
      case 'metal': { const n = NZ.fbm(u * 1.5 + sd, w * 60, 2); t = .85 + n * .2; bump = 150 + n * 30; break; }
      case 'gloss': { const n = NZ.fbm(u * 6 + sd, w * 6, 3); t = .9 + n * .18; break; }
      case 'glass': t = 1; break;
      default: { const n = NZ.fbm(u * 6 + sd, w * 6, 3); t = .94 + n * .1; }
    }
    d[k] = clamp(base[0] * t, 0, 255); d[k + 1] = clamp(base[1] * t, 0, 255); d[k + 2] = clamp(base[2] * t, 0, 255); d[k + 3] = 255;
    bd[k] = bd[k + 1] = bd[k + 2] = bump; bd[k + 3] = 255;
  }
  x.putImageData(img, 0, 0); bx.putImageData(bimg, 0, 0);
  // pips: recessed, with a soft shaded rim
  const pr = size * .085;
  for (const [pu, pv] of PIPS[v]) {
    const r = v === 1 ? pr * 1.55 : pr, cx = pu * size, cy = pv * size;
    const g = x.createRadialGradient(cx - r * .25, cy - r * .3, r * .1, cx, cy, r);
    const pc = hex2rgb(L.pip);
    g.addColorStop(0, `rgb(${pc.map(q => clamp(q * .75, 0, 255)).join(',')})`);
    g.addColorStop(.75, `rgb(${pc.join(',')})`);
    g.addColorStop(1, `rgba(${pc.map(q => clamp(q * .55, 0, 255)).join(',')},1)`);
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
    const bg = bx.createRadialGradient(cx, cy, r * .2, cx, cy, r * 1.08);
    bg.addColorStop(0, '#000'); bg.addColorStop(.8, '#202020'); bg.addColorStop(1, 'rgb(160,160,160)');
    bx.fillStyle = bg; bx.beginPath(); bx.arc(cx, cy, r * 1.08, 0, TAU); bx.fill();
  }
  // worn edges
  const eg = x.createRadialGradient(size / 2, size / 2, size * .42, size / 2, size / 2, size * .75);
  eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, L.style === 'glass' ? 'rgba(255,255,255,.12)' : 'rgba(0,0,0,.22)');
  x.fillStyle = eg; x.fillRect(0, 0, size, size);
  return { c, b };
}
const DMAT = {};
function diceMaterials(type, dc = 0, pc = 0) {
  const L = dieLook(type, dc, pc);
  const key = type === 'std' ? `std${dc}_${pc}` : type;
  if (DMAT[key]) return DMAT[key];
  const mats = FACE_VALUES.map(v => {
    const f = faceCanvas(v, L);
    const map = tex(f.c, 1), bump = tex(f.b, 1, false);
    map.wrapS = map.wrapT = bump.wrapS = bump.wrapT = THREE.ClampToEdgeWrapping;
    const o = { map, bumpMap: bump, bumpScale: 2.2, roughness: L.rough != null ? L.rough : .3, metalness: L.metal || 0 };
    let m;
    if (L.style === 'glass') m = new THREE.MeshPhysicalMaterial(Object.assign(o, { transmission: .92, thickness: .8, ior: 1.5, roughness: .04, clearcoat: 1, attenuationColor: new THREE.Color('#bfe6ff'), attenuationDistance: 2.5 }));
    else if (L.style === 'jade') m = new THREE.MeshPhysicalMaterial(Object.assign(o, { transmission: .35, thickness: 1, ior: 1.6, clearcoat: .8, clearcoatRoughness: .2, sheen: .4, sheenColor: new THREE.Color('#9fe0b8') }));
    else if (L.style === 'resin' || L.style === 'gloss' || L.style === 'marble') m = new THREE.MeshPhysicalMaterial(Object.assign(o, { clearcoat: .9, clearcoatRoughness: .12 }));
    else m = new THREE.MeshStandardMaterial(o);
    if (L.glow) { m.emissive = new THREE.Color(L.glow); m.emissiveIntensity = .22; m.emissiveMap = map; }
    return m;
  });
  return (DMAT[key] = mats);
}
const DIE_GEO = () => G('die', () => new RoundedBoxGeometry(1, 1, 1, 4, .13));
const GLOW_MAT = new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: .55, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false });
function makeDie(type, dc, pc) {
  const g = new THREE.Group();
  const m = mesh(DIE_GEO(), diceMaterials(type, dc, pc));
  g.add(m);
  const glow = new THREE.Mesh(G('dieglow', () => new RoundedBoxGeometry(1.16, 1.16, 1.16, 3, .2)), GLOW_MAT);
  glow.visible = false; g.add(glow);
  g.userData = { body: m, glow, type };
  return g;
}

/* ---------- 2D dice for the UI (SVG) ---------- */
function dieSVG(v, type = 'std', dc = 0, pc = 0, size = 56) {
  const L = dieLook(type, dc, pc);
  const pip = L.pip, base = L.base;
  const id = 'g' + Math.random().toString(36).slice(2, 8);
  let pips = '';
  for (const [u, w] of (PIPS[v] || [])) pips += `<circle cx="${u * 100}" cy="${w * 100}" r="${v === 1 ? 13 : 8.5}" fill="${pip}"/>`;
  const shine = L.style === 'metal' ? '.55' : L.style === 'glass' ? '.7' : '.35';
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}" aria-hidden="true"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="${shine}"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient></defs><rect x="4" y="4" width="92" height="92" rx="18" fill="${base}"/><rect x="4" y="4" width="92" height="92" rx="18" fill="url(#${id})"/>${pips}</svg>`;
}

/* ---------- cups ---------- */
const CUP_SCALE = 1.25;
function makeCup(style = 0, color = 0) {
  const g = new THREE.Group();
  const col = PAL.cup[color] || PAL.cup[0];
  const prof = [[0, 0], [1.02, 0], [1.1, .08], [1.12, .22], [1.0, .34], [.98, 1.0], [1.04, 1.75], [1.14, 2.15], [1.2, 2.3], [1.16, 2.42], [1.04, 2.42], [.96, 2.3], [.9, .42], [0, .42]];
  let body;
  if (style === 2) body = metalMat('#a3a7ab', .35);
  else if (style === 1) { const w = T.planks('#9a6a3c', '#5e3b1d', 512, 3); body = M(new THREE.Color(col).lerp(new THREE.Color('#b08050'), .55), .55, { map: w.map, bumpMap: w.bump, bumpScale: 1 }); }
  else { const l = T.leather(); body = M(col, .62, { map: l.map, bumpMap: l.bump, bumpScale: 1.5 }); }
  const cm = mesh(G('cupG', () => lathe(prof, 40)), body);
  g.add(cm);
  const trim = style === 3 || style === 2 ? goldMat() : M('#c9a35a', .35, { metalness: .9 });
  for (const [y, r] of [[2.28, 1.19], [.12, 1.1]]) {
    const ring = mesh(new THREE.TorusGeometry(r, .07, 10, 48), style === 0 ? M('#6e5a3a', .5, { metalness: .6 }) : trim);
    ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring);
  }
  if (style === 3) { // gilded studs
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; const s = mesh(G('stud', () => new THREE.SphereGeometry(.09, 10, 8)), trim); s.position.set(Math.sin(a) * 1.07, 1.35, Math.cos(a) * 1.07); g.add(s); }
  }
  // dark interior
  const inner = mesh(G('cupIn', () => new THREE.CircleGeometry(.9, 32)), M('#120a06', .9, { noRim: true }), false, true);
  inner.rotation.x = -Math.PI / 2; inner.position.y = .43; g.add(inner);
  g.scale.setScalar(CUP_SCALE);
  return g;
}

/* ---------- coins ---------- */
let COIN_MAT = null;
function coinStack(max = 40) {
  if (!COIN_MAT) COIN_MAT = goldMat();
  const im = new THREE.InstancedMesh(G('coin', () => new THREE.CylinderGeometry(.55, .55, .14, 22)), COIN_MAT, max);
  im.castShadow = true; im.receiveShadow = true; im.count = 0;
  const d = new THREE.Object3D();
  const slots = [];
  for (let i = 0; i < max; i++) {
    const stack = i % 3, h = Math.floor(i / 3);
    const sx = [0, 1.15, .55][stack], sz = [0, .1, .95][stack];
    slots.push([sx + rand(-.06, .06), .07 + h * .145, sz + rand(-.06, .06), rand(0, TAU)]);
  }
  im.userData.set = n => {
    n = clamp(Math.floor(n), 0, max);
    for (let i = 0; i < n; i++) { const s = slots[i]; d.position.set(s[0], s[1], s[2]); d.rotation.set(rand(-.03, .03), s[3], rand(-.03, .03)); d.updateMatrix(); im.setMatrixAt(i, d.matrix); }
    im.count = n; im.instanceMatrix.needsUpdate = true;
  };
  return im;
}
