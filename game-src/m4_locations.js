
/* ===================== LOCATIONS ===================== */
const TABLE_R = 15.5, BOARD_R = 7.5, SEAT_R = 17.6, FLOOR_Y = -7.5;
const LOCS = {
  tavern: { name: 'The Tavern', blurb: 'Candlelight, ale and a crackling hearth', sw: ['#3b2414', '#c8782e', '#1f4a33'] },
  hall: { name: 'Great Hall', blurb: 'Banners, torches and stained glass', sw: ['#2a2b33', '#9a1d22', '#d6a63f'] },
  camp: { name: 'Forest Camp', blurb: 'Moonlight, fireflies and a campfire', sw: ['#0d1627', '#2f4a2a', '#ff8a2a'] },
  meadow: { name: 'Summer Meadow', blurb: 'Blue skies and wildflowers', sw: ['#78b4e8', '#5f8f35', '#f4efe2'] },
};

function buildTable(style) {
  const g = new THREE.Group();
  let topMat, sideMat, rimMat, feltC;
  if (style === 'camp') {
    const r = T.rings(); const b = T.bark();
    topMat = M('#ffffff', .72, { map: r.map, bumpMap: r.bump, bumpScale: 1.4 });
    const bm = b.map.clone(); bm.needsUpdate = true; bm.repeat.set(6, 1);
    const bb = b.bump.clone(); bb.needsUpdate = true; bb.repeat.set(6, 1);
    sideMat = M('#ffffff', .9, { map: bm, bumpMap: bb, bumpScale: 2 });
    rimMat = M('#4a2e18', .55); feltC = '#3a2b1d';
  } else {
    const dark = style === 'hall';
    const p = dark ? T.planks('#5a3420', '#22130a', 1024, 8) : T.planks('#8a5a32', '#4a2c16', 1024, 7);
    topMat = M('#ffffff', dark ? .38 : .58, { map: p.map, bumpMap: p.bump, bumpScale: 1.2 });
    sideMat = M(dark ? '#2a170c' : '#4a2c16', .5);
    rimMat = M(dark ? '#2b160b' : '#5a361b', dark ? .3 : .45);
    feltC = dark ? '#6a1418' : style === 'meadow' ? '#1f3f66' : '#1e4a33';
  }
  const top = new THREE.Mesh(new THREE.CylinderGeometry(TABLE_R, TABLE_R, 1.2, 72), [sideMat, topMat, sideMat]);
  top.position.y = -.6; top.receiveShadow = true; top.castShadow = true; g.add(top);
  if (style !== 'camp') { const edge = mesh(new THREE.TorusGeometry(TABLE_R, .32, 12, 96), sideMat); edge.rotation.x = Math.PI / 2; edge.position.y = -.25; g.add(edge); }
  if (style === 'meadow') {
    const cl = T.cloth('#f3efe4');
    const cm = M('#ffffff', .85, { map: cl.map, bumpMap: cl.bump, bumpScale: 1, side: THREE.DoubleSide });
    const drape = mesh(G('drape', () => { const gg = new THREE.CylinderGeometry(TABLE_R + .45, TABLE_R + 1.5, 4.2, 96, 3, true); const p = gg.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), y = p.getY(i); const a = Math.atan2(z, x); const k = (2.1 - y) / 4.2; const w = 1 + Math.sin(a * 22) * .035 * k; p.setX(i, x * w); p.setZ(i, z * w); } gg.computeVertexNormals(); return gg; }), cm);
    drape.position.y = -2.1; g.add(drape);
    const cloth = mesh(new THREE.CircleGeometry(TABLE_R + .45, 96), cm); cloth.rotation.x = -Math.PI / 2; cloth.position.y = .015; g.add(cloth);
  }
  // dice tray: felt + raised rim
  const f = T.felt(feltC);
  const felt = mesh(new THREE.CircleGeometry(BOARD_R + .05, 72), M('#ffffff', .95, { map: f.map, bumpMap: f.bump, bumpScale: 1.5, rimK: .2 }), false, true);
  felt.rotation.x = -Math.PI / 2; felt.position.y = .03; g.add(felt);
  const rim = mesh(G('rim', () => lathe([[BOARD_R, 0], [BOARD_R, .82], [BOARD_R + .12, .98], [BOARD_R + .55, 1.02], [BOARD_R + .78, .86], [BOARD_R + .86, .04]], 96)), rimMat);
  g.add(rim);
  if (style === 'hall') { const inl = mesh(new THREE.TorusGeometry(BOARD_R + .36, .06, 8, 120), goldMat()); inl.rotation.x = Math.PI / 2; inl.position.y = 1.03; g.add(inl); }
  // pedestal
  const legMat = style === 'camp' ? sideMat : sideMat;
  const ped = mesh(G('ped', () => lathe([[2.4, -1.2], [1.6, -2.2], [1.3, -3.4], [1.7, -4.4], [1.2, -5.6], [3.2, -6.9], [5.2, -7.3], [5.2, -7.5], [0, -7.5]], 40)), legMat);
  g.add(ped);
  return g;
}
function candle(h = 2.6) {
  const g = new THREE.Group();
  const brass = M('#b8893c', .3, { metalness: .9 });
  g.add(mesh(G('cholder', () => lathe([[0, 0], [1.1, 0], [1.15, .12], [.5, .3], [.32, .7], [.55, .9], [.5, 1.0], [0, 1.0]], 28)), brass));
  const wax = mesh(G('wax' + h, () => new THREE.CylinderGeometry(.34, .36, h, 18)), M('#f1e6cf', .55, { emissive: '#3a2008', rimK: .3 }));
  wax.position.y = 1 + h / 2; g.add(wax);
  const fl = makeFlame(.9); fl.position.y = 1 + h + .02; g.add(fl);
  g.userData.flameY = 1 + h + .6;
  return g;
}
function tankard(pewter = false) {
  const g = new THREE.Group();
  const m = pewter ? metalMat('#9a9ea3', .4) : M('#6b4528', .6, { map: T.planks('#7a4e2a', '#4a2c16', 512, 4).map });
  g.add(mesh(G('tank', () => lathe([[0, 0], [1.05, 0], [1.0, 2.6], [.92, 2.62], [.92, .2], [0, .2]], 28)), m));
  const h = mesh(G('thandle', () => new THREE.TorusGeometry(.7, .16, 10, 20, Math.PI * 1.2)), m); h.position.set(1.05, 1.3, 0); h.rotation.z = -Math.PI * .6; g.add(h);
  const foam = mesh(G('foam', () => new THREE.SphereGeometry(.95, 20, 10, 0, TAU, 0, 1.2)), M('#f5ecd4', .9, { rimK: .3 })); foam.position.y = 2.25; foam.scale.y = .55; g.add(foam);
  for (const y of [.5, 2.1]) { const r = mesh(G('thoop', () => new THREE.TorusGeometry(1.03, .07, 8, 28)), M('#3a2b1c', .4, { metalness: .7 })); r.rotation.x = Math.PI / 2; r.position.y = y; g.add(r); }
  return g;
}
function barrel(s = 1) {
  const g = new THREE.Group();
  const p = T.planks('#7a5030', '#3d2412', 512, 12);
  const m = M('#ffffff', .7, { map: p.map, bumpMap: p.bump, bumpScale: 1.5 });
  const b = mesh(G('barrel', () => lathe([[0, 0], [3.2, 0], [3.7, 2.5], [3.9, 4.5], [3.7, 6.5], [3.2, 9], [0, 9]], 32)), m); g.add(b);
  const iron = M('#2c2825', .45, { metalness: .8 });
  for (const [y, r] of [[.9, 3.38], [2.8, 3.78], [6.2, 3.78], [8.1, 3.38]]) { const h = mesh(new THREE.TorusGeometry(r, .12, 8, 40), iron); h.rotation.x = Math.PI / 2; h.position.y = y; g.add(h); }
  g.scale.setScalar(s);
  return g;
}
function chandelier(iron = false) {
  const g = new THREE.Group();
  const m = iron ? M('#2a2624', .45, { metalness: .8 }) : M('#4a2e19', .6);
  const ring = mesh(new THREE.TorusGeometry(5, .4, 12, 48), m); ring.rotation.x = Math.PI / 2; g.add(ring);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; const ch = mesh(G('chain', () => new THREE.CylinderGeometry(.07, .07, 16, 6)), M('#2a2624', .5, { metalness: .8 })); ch.position.set(Math.cos(a) * 2.5, 8, Math.sin(a) * 2.5); ch.rotation.z = Math.cos(a) * -.3; ch.rotation.x = Math.sin(a) * .3; g.add(ch); }
  const flames = [];
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; const c = candle(1.6); c.scale.setScalar(.7); c.position.set(Math.cos(a) * 5, .2, Math.sin(a) * 5); g.add(c); flames.push(c); }
  return g;
}
function heraldry(c1, c2, motif) {
  const c = canvas(256, 512), x = c.getContext('2d');
  x.fillStyle = c1; x.fillRect(0, 0, 256, 512);
  x.fillStyle = c2;
  x.fillRect(0, 0, 256, 34); x.fillRect(0, 470, 256, 42);
  // swallowtail
  x.fillStyle = 'rgba(0,0,0,0)';
  x.save(); x.translate(128, 230);
  x.fillStyle = c2;
  x.beginPath(); x.moveTo(-70, -80); x.lineTo(70, -80); x.lineTo(70, 20); x.quadraticCurveTo(70, 90, 0, 120); x.quadraticCurveTo(-70, 90, -70, 20); x.closePath(); x.fill();
  x.fillStyle = c1;
  if (motif === 0) { x.fillRect(-12, -62, 24, 160); x.fillRect(-55, -10, 110, 24); }
  else if (motif === 1) { for (let i = 0; i < 3; i++) { x.beginPath(); x.arc(-30 + i * 30, -20 + (i % 2) * 40, 16, 0, TAU); x.fill(); } }
  else { x.beginPath(); x.moveTo(0, -60); x.lineTo(40, 0); x.lineTo(0, 90); x.lineTo(-40, 0); x.closePath(); x.fill(); }
  x.restore();
  // fabric shading
  for (let i = 0; i < 256; i += 4) { x.fillStyle = `rgba(0,0,0,${.06 + .06 * Math.sin(i / 256 * TAU * 3)})`; x.fillRect(i, 0, 4, 512); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function stainedGlass() {
  const c = canvas(256, 512), x = c.getContext('2d');
  const cols = ['#c0262d', '#2a5fc9', '#e0b53a', '#2e8f4a', '#7a3fb8', '#e8752a'];
  for (let j = 0; j < 512; j += 32) for (let i = 0; i < 256; i += 32) { x.fillStyle = pick(cols); x.fillRect(i, j, 32, 32); }
  x.strokeStyle = '#111'; x.lineWidth = 5;
  for (let j = 0; j <= 512; j += 32) { x.beginPath(); x.moveTo(0, j); x.lineTo(256, j); x.stroke(); }
  for (let i = 0; i <= 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); }
  x.lineWidth = 9; x.beginPath(); x.arc(128, 200, 80, 0, TAU); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function octWalls(g, R, H, mat, beamMat) {
  const n = 8, w = 2 * R * Math.tan(Math.PI / n);
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU + Math.PI / n;
    const wall = mesh(new THREE.BoxGeometry(w + 1, H, 2), mat, false, true);
    wall.position.set(Math.sin(a) * R, FLOOR_Y + H / 2, Math.cos(a) * R); wall.rotation.y = a; g.add(wall);
    if (beamMat) {
      const ca = (i / n) * TAU, cr = R / Math.cos(Math.PI / n);
      const post = mesh(G('post' + H, () => new THREE.BoxGeometry(2.6, H, 2.6)), beamMat, false, true);
      post.position.set(Math.sin(ca) * (cr - 1.2), FLOOR_Y + H / 2, Math.cos(ca) * (cr - 1.2)); post.rotation.y = ca; g.add(post);
      for (const y of [14, H - 4]) { const bm = mesh(new THREE.BoxGeometry(w, 1.6, 1.4), beamMat, false, true); bm.position.set(Math.sin(a) * (R - 1.4), FLOOR_Y + y, Math.cos(a) * (R - 1.4)); bm.rotation.y = a; g.add(bm); }
    }
  }
}
const wallPos = (a, R) => new THREE.Vector3(Math.sin(a) * R, 0, Math.cos(a) * R);

function buildLocation(id) {
  const g = new THREE.Group(), L = { id, group: g, lights: [], flick: [], fx: [], update: null };
  const key = (I, pos, ang = .9) => { const s = new THREE.SpotLight('#ffd9a8', I, 0, ang, .55, 2); s.position.set(...pos); s.target.position.set(0, 0, -1); s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -.0004; s.shadow.normalBias = .03; s.shadow.camera.near = 8; s.shadow.camera.far = 80; g.add(s, s.target); L.lights.push(s); L.key = s; return s; };
  const fill = (I, color, pos) => { const d = new THREE.DirectionalLight(color, I); d.position.set(...pos); g.add(d, d.target); L.lights.push(d); return d; };
  const point = (I, color, pos, flick = 0, dist = 0) => { const p = new THREE.PointLight(color, I, dist, 2); p.position.copy(pos); g.add(p); L.lights.push(p); if (flick) L.flick.push({ l: p, base: I, k: flick, s: rand(0, 99) }); return p; };
  const addFire = (pos, scale = 1, light = 0, color = '#ff8a3a') => {
    const f = makeFire({ count: Math.round(70 * scale), size: 5 * scale, rise: 4.5 * scale, spread: 1.2 * scale, life: 1.1 });
    f.position.copy(pos); g.add(f);
    const e = makeFire({ count: Math.round(30 * scale), size: 1.1, rise: 14 * scale, spread: 1.5 * scale, life: 2.6, c1: '#ffd07a', c2: '#ff4a0a', swirl: 1.2, gain: 3 });
    e.position.copy(pos); g.add(e);
    for (let i = 0; i < 3; i++) { const fl = makeFlame(2.2 * scale, 1.4); fl.position.copy(pos).add(new THREE.Vector3(rand(-.6, .6) * scale, -.2, rand(-.6, .6) * scale)); g.add(fl); }
    if (light) point(light, color, pos.clone().add(new THREE.Vector3(0, 2.5 * scale, 0)), .25);
  };
  const table = buildTable(id === 'camp' ? 'camp' : id); g.add(table);
  L.board = id;

  if (id === 'tavern') {
    L.fog = new THREE.FogExp2('#1a0f08', .0085); L.bg = '#120a05';
    L.env = { top: '#3a2414', mid: '#2a180c', bot: '#140a04', patches: [['#ffb060', 6, [-40, 4, -20]], ['#ffd8a0', 3, [0, 30, 0]], ['#7fa0d0', 1.5, [40, 10, -30]]] };
    L.rim = '#ffae6a'; L.expo = 3.0;
    const fl = T.planks('#6a4426', '#2e1a0c', 512, 6); fl.map.repeat.set(10, 10); fl.bump.repeat.set(10, 10);
    const floor = mesh(new THREE.CircleGeometry(80, 48), M('#ffffff', .75, { map: fl.map, bumpMap: fl.bump, bumpScale: 1.4, rimK: 0 }), false, true);
    floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; g.add(floor);
    const pl = T.plaster('#c9b28e');
    octWalls(g, 62, 48, M('#ffffff', .9, { map: pl.map, bumpMap: pl.bump, bumpScale: 2, rimK: 0 }), M('#2e1b0e', .7, { rimK: 0 }));
    // hearth on the back-left wall
    const hg = new THREE.Group(); const ha = Math.PI * 1.125; hg.position.copy(wallPos(ha, 58)); hg.rotation.y = ha + Math.PI; g.add(hg);
    const st = T.stone('#8a7e70', '#4a443d', 512, 8);
    const sm = M('#ffffff', .85, { map: st.map, bumpMap: st.bump, bumpScale: 2.5 });
    const box = (w, h, d, x, y, z, m = sm) => { const b = mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); hg.add(b); return b; };
    box(24, 2, 9, 0, FLOOR_Y + 1, 2); box(4, 16, 6, -10, FLOOR_Y + 9, 1); box(4, 16, 6, 10, FLOOR_Y + 9, 1); box(26, 4, 7, 0, FLOOR_Y + 18.5, 1.2); box(18, 30, 5, 0, FLOOR_Y + 35, -.5);
    box(16, 14, 1, 0, FLOOR_Y + 9, -2, M('#0a0503', 1, { noRim: true }));
    const logM = M('#3b2616', .9, { map: T.bark().map });
    for (let i = 0; i < 3; i++) { const lg = mesh(new THREE.CylinderGeometry(.9, .9, 9, 12), logM); lg.rotation.z = Math.PI / 2; lg.rotation.y = (i - 1) * .4; lg.position.set(0, FLOOR_Y + 2.8 + (i === 1 ? 1.2 : 0), 1.2 - i * .4); hg.add(lg); }
    const firePos = new THREE.Vector3(0, FLOOR_Y + 3.4, 1.4); hg.updateMatrixWorld(); const fw = hg.localToWorld(firePos.clone());
    addFire(fw, 1.6, 0); point(900, '#ff8a3a', fw.clone().add(new THREE.Vector3(0, 4, 0)).multiplyScalar(.92), .3);
    // moonlit window back-right
    const wa = Math.PI * .875, wp = wallPos(wa, 60.6);
    const win = mesh(new THREE.PlaneGeometry(12, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color('#6f8fc8').multiplyScalar(1.6) }), false, false);
    win.position.set(wp.x, 14, wp.z); win.rotation.y = wa + Math.PI; g.add(win);
    const fr = M('#24150a', .7);
    for (const [w, h, x, y] of [[13, 1, 0, 8], [13, 1, 0, -8], [1, 17, 6.2, 0], [1, 17, -6.2, 0], [.6, 16, 0, 0], [12, .6, 0, 0]]) { const b = mesh(new THREE.BoxGeometry(w, h, 1), fr); b.position.set(wp.x, 14 + y, wp.z).add(new THREE.Vector3(Math.cos(wa) * x, 0, -Math.sin(wa) * x)); b.rotation.y = wa; g.add(b); }
    point(260, '#7f9fd8', new THREE.Vector3(wp.x * .85, 14, wp.z * .85));
    // barrels & shelves
    for (const [a, r, s] of [[2.1, 46, 1], [2.25, 50, .9], [-2.4, 47, 1.05], [.55, 52, 1], [.7, 47, .85]]) { const b = barrel(s); b.position.set(Math.sin(a) * r, FLOOR_Y, Math.cos(a) * r); b.rotation.y = rand(0, TAU); g.add(b); }
    const bottleM = [new THREE.MeshPhysicalMaterial({ color: '#2f5a2a', roughness: .1, transmission: .4, thickness: 1 }), new THREE.MeshPhysicalMaterial({ color: '#5a3410', roughness: .12, transmission: .4, thickness: 1 })];
    const sa = Math.PI * 1.375, sp = wallPos(sa, 59);
    for (let k = 0; k < 2; k++) {
      const sh = mesh(new THREE.BoxGeometry(18, .6, 3), M('#3a2312', .7)); sh.position.set(sp.x, 6 + k * 7, sp.z); sh.rotation.y = sa; g.add(sh);
      for (let i = 0; i < 7; i++) { const bt = mesh(G('bottle', () => lathe([[0, 0], [.7, 0], [.75, 2.4], [.3, 3.2], [.25, 4.2], [0, 4.2]], 16)), bottleM[(i + k) % 2]); bt.position.copy(sh.position).add(new THREE.Vector3(Math.cos(sa) * (i - 3) * 2.3, .3, -Math.sin(sa) * (i - 3) * 2.3)); g.add(bt); }
    }
    // chandelier over the table & key light
    const ch = chandelier(false); ch.position.set(0, 24, 0); g.add(ch);
    key(2300, [0, 31, 5], .85);
    fill(.55, '#ffd7b0', [0, 18, 40]);
    // table dressing (camera side, away from the seats)
    for (const [x, z] of [[-11.5, 8.5], [11.8, 7.8]]) { const c = candle(2.4 + rand(0, .8)); c.position.set(x, 0, z); g.add(c); point(14, '#ffb35c', new THREE.Vector3(x, c.userData.flameY + .4, z), .35); }
    const t1 = tankard(false); t1.position.set(-8.8, 0, 11.2); t1.rotation.y = 1.2; g.add(t1);
    const t2 = tankard(true); t2.position.set(9.4, 0, 11.6); t2.rotation.y = 2.4; g.add(t2);
    const plate = mesh(new THREE.CylinderGeometry(2.2, 1.9, .2, 28), metalMat('#b4b7ba', .4)); plate.position.set(0, .1, 13); g.add(plate);
    const loaf = mesh(new THREE.SphereGeometry(1.4, 20, 14), M('#b9773a', .7)); loaf.scale.set(1.3, .65, .85); loaf.position.set(0, .8, 13); g.add(loaf);
    L.motes = makeMotes({ count: 110, radius: 16, height: 26, y0: 0, size: .9, color: '#ffdcae', gain: .8, drift: 1.4 }); g.add(L.motes);
    L.sound = 'tavern';
  }
  if (id === 'hall') {
    L.fog = new THREE.FogExp2('#0c0d14', .007); L.bg = '#08090d';
    L.env = { top: '#1c1d26', mid: '#22202a', bot: '#0b0a0c', patches: [['#ff9a4a', 3, [-40, 10, -20]], ['#ff9a4a', 3, [40, 10, -20]], ['#5f7fd8', 3, [0, 20, -60]], ['#ffd8a0', 2, [0, 40, 0]]] };
    L.rim = '#9fb6ff'; L.expo = 3.0;
    const fs = T.stone('#7d7a74', '#3c3a37', 512, 4); fs.map.repeat.set(9, 9); fs.bump.repeat.set(9, 9);
    const floor = mesh(new THREE.CircleGeometry(90, 48), M('#ffffff', .6, { map: fs.map, bumpMap: fs.bump, bumpScale: 2.2, rimK: 0 }), false, true);
    floor.rotation.x = -Math.PI / 2; floor.position.y = FLOOR_Y; g.add(floor);
    const ws = T.stone('#8c867c', '#47423c', 512, 10); ws.map.repeat.set(2, 2); ws.bump.repeat.set(2, 2);
    const wm = M('#ffffff', .85, { map: ws.map, bumpMap: ws.bump, bumpScale: 2.5, rimK: 0 });
    octWalls(g, 70, 70, wm, null);
    const pm = M('#ffffff', .8, { map: ws.map, bumpMap: ws.bump, bumpScale: 2 });
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU; const p = wallPos(a, 62);
      const col = mesh(new THREE.CylinderGeometry(2.6, 3, 70, 20), pm); col.position.set(p.x, FLOOR_Y + 35, p.z); g.add(col);
      if (Math.cos(a) < .4) { // torch
        const tp = wallPos(a, 59); const bracket = mesh(new THREE.CylinderGeometry(.5, .25, 3, 10), M('#2a2522', .4, { metalness: .8 })); bracket.position.set(tp.x, 8, tp.z); g.add(bracket);
        addFire(new THREE.Vector3(tp.x, 9.8, tp.z), .8, 0); point(420, '#ff9a4a', new THREE.Vector3(tp.x * .95, 11, tp.z * .95), .3);
      }
    }
    const motifs = [['#9a1d22', '#d6a63f', 0], ['#1d3a7a', '#e8e1d0', 1], ['#1f5a32', '#d6a63f', 2], ['#4a2063', '#e8e1d0', 0]];
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + Math.PI / 8; if (Math.cos(a) > .5) continue;
      const p = wallPos(a, 68.6); const mo = motifs[i % 4];
      const ban = mesh(G('banner', () => { const bg = new THREE.PlaneGeometry(10, 22, 6, 1); const q = bg.attributes.position; for (let k = 0; k < q.count; k++) q.setZ(k, Math.sin(q.getX(k) * .9) * .35); bg.computeVertexNormals(); return bg; }), M('#ffffff', .85, { map: heraldry(mo[0], mo[1], mo[2]), side: THREE.DoubleSide }));
      ban.position.set(p.x, 22, p.z); ban.rotation.y = a + Math.PI; g.add(ban);
    }
    const sg = stainedGlass();
    for (const a of [Math.PI * .875, Math.PI * 1.125]) {
      const p = wallPos(a, 68.9); const w = mesh(new THREE.PlaneGeometry(9, 26), new THREE.MeshBasicMaterial({ map: sg, color: new THREE.Color('#ffffff').multiplyScalar(1.7) }), false, false);
      w.position.set(p.x, 30, p.z); w.rotation.y = a + Math.PI; g.add(w);
    }
    fill(.7, '#8fa8ff', [0, 30, -60]);
    // throne
    const tg = new THREE.Group(); tg.position.set(0, FLOOR_Y, -50); g.add(tg);
    const dw = M('#3a1d10', .45), red = clothMat('#8a1a20'), gm = goldMat();
    const tb = (w, h, d, x, y, z, m) => { const b = mesh(new RoundedBoxGeometry(w, h, d, 2, .3), m); b.position.set(x, y, z); tg.add(b); };
    tb(14, 3, 10, 0, 1.5, 0, M('#6d6a66', .8)); tb(9, 4, 7, 0, 5, 0, dw); tb(8, 1.2, 6, 0, 7.6, .3, red); tb(9, 16, 1.6, 0, 13, -3, dw); tb(7, 12, .5, 0, 13, -2.1, red);
    for (const x of [-4.2, 4.2]) { tb(1.2, 6, 6, x, 9, 0, dw); const k = mesh(new THREE.SphereGeometry(.7, 14, 10), gm); k.position.set(x, 21.4, -3); tg.add(k); }
    const carpet = mesh(new THREE.PlaneGeometry(10, 34), M('#7a161b', .9, { map: T.cloth('#d6c7a0').map }), false, true); carpet.rotation.x = -Math.PI / 2; carpet.position.set(0, FLOOR_Y + .02, -36); g.add(carpet);
    const ch = chandelier(true); ch.position.set(0, 27, 0); g.add(ch);
    key(2400, [0, 33, 6], .85);
    fill(.45, '#ffe2c0', [0, 18, 40]);
    for (const [x, z] of [[-11.5, 8.5], [11.8, 7.8]]) { const c = candle(3); c.position.set(x, 0, z); g.add(c); point(14, '#ffb35c', new THREE.Vector3(x, c.userData.flameY + .4, z), .35); }
    const gob = mesh(G('goblet', () => lathe([[0, 0], [1, 0], [.25, .3], [.2, 1.6], [.9, 2.2], [1.05, 3.4], [.95, 3.4], [.8, 2.4], [0, 2.3]], 24)), gm); gob.position.set(-8, 0, 11.6); g.add(gob);
    const gob2 = gob.clone(); gob2.position.set(8.5, 0, 11.6); g.add(gob2);
    L.motes = makeMotes({ count: 90, radius: 20, height: 30, size: .8, color: '#dfe6ff', gain: .6, drift: 1.2 }); g.add(L.motes);
    L.sound = 'hall';
  }
  if (id === 'camp') {
    L.fog = new THREE.FogExp2('#0a1222', .0065); L.bg = '#070c18';
    L.env = { top: '#0d1a33', mid: '#14223a', bot: '#06090f', patches: [['#ff8a3a', 4, [-40, 4, -10]], ['#c6d6ff', 2, [-60, 80, -80]]] };
    L.rim = '#9db8ff'; L.expo = 2.6;
    g.add(skyDome('#02040c', '#16264a', '#06080c'));
    // stars
    const sg = new THREE.BufferGeometry(); const sp = []; for (let i = 0; i < 900; i++) { const u = Math.random(), v = Math.random() * .9 + .1; const th = u * TAU, ph = Math.acos(v); sp.push(Math.sin(ph) * Math.cos(th) * 500, Math.cos(ph) * 500, Math.sin(ph) * Math.sin(th) * 500); }
    sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3));
    const stars = new THREE.Points(sg, new THREE.PointsMaterial({ color: new THREE.Color('#dfe8ff').multiplyScalar(1.6), size: 1.6, sizeAttenuation: false, fog: false, transparent: true, depthWrite: false })); g.add(stars);
    const moon = new THREE.Mesh(new THREE.CircleGeometry(14, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color('#eef2ff').multiplyScalar(2.2), fog: false })); moon.position.set(-160, 230, -360); moon.lookAt(0, 0, 0); g.add(moon);
    const halo = glowSprite('#9fb4ff', 170, .9); halo.position.copy(moon.position); g.add(halo);
    const moonL = new THREE.DirectionalLight('#9fb4ff', .9); moonL.position.set(-160, 230, -360).normalize().multiplyScalar(60); g.add(moonL, moonL.target); L.lights.push(moonL);
    const gr = T.ground('#26361d', '#3a2c1e');
    const ground = mesh(new THREE.CircleGeometry(400, 64), M('#ffffff', .95, { map: gr.map, bumpMap: gr.bump, bumpScale: .8, rimK: 0 }), false, true);
    ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR_Y; g.add(ground);
    // pine forest (instanced)
    const N = 70, trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(.9, 1.3, 14, 8), M('#3a2618', .9, { map: T.bark().map }), N);
    const cones = [0, 1, 2].map(k => new THREE.InstancedMesh(new THREE.ConeGeometry(9 - k * 2.4, 13 - k * 2, 9), M(['#1c3320', '#21402a', '#264a2e'][k], .85, { rimK: .6 }), N));
    const d = new THREE.Object3D();
    for (let i = 0; i < N; i++) {
      const a = rand(0, TAU), r = rand(52, 190), s = rand(.8, 1.8);
      d.position.set(Math.cos(a) * r, FLOOR_Y + 7 * s, Math.sin(a) * r); d.scale.setScalar(s); d.rotation.set(0, rand(0, TAU), 0); d.updateMatrix(); trunks.setMatrixAt(i, d.matrix);
      for (let k = 0; k < 3; k++) { d.position.set(Math.cos(a) * r, FLOOR_Y + (12 + k * 7.5) * s, Math.sin(a) * r); d.updateMatrix(); cones[k].setMatrixAt(i, d.matrix); }
    }
    for (const im of [trunks, ...cones]) { im.castShadow = false; im.receiveShadow = true; g.add(im); }
    // campfire
    const cf = new THREE.Vector3(-27, FLOOR_Y, -4);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; const s = mesh(G('rock', () => new THREE.DodecahedronGeometry(1.3, 1)), M('#5d5a55', .9)); s.position.set(cf.x + Math.cos(a) * 4.2, FLOOR_Y + .5, cf.z + Math.sin(a) * 4.2); s.scale.set(1, .7, 1); s.rotation.set(rand(0, 3), rand(0, 3), 0); g.add(s); }
    const logM = M('#3b2616', .9, { map: T.bark().map });
    for (let i = 0; i < 4; i++) { const lg = mesh(new THREE.CylinderGeometry(.6, .7, 7, 10), logM); lg.position.set(cf.x, FLOOR_Y + 1.2, cf.z); lg.rotation.set(1.1, i * Math.PI / 2, 0); g.add(lg); }
    addFire(cf.clone().add(new THREE.Vector3(0, 1.4, 0)), 1.7, 0);
    point(1300, '#ff8030', cf.clone().add(new THREE.Vector3(0, 5, 0)), .35);
    // lantern on a pole hanging over the table
    const pole = mesh(new THREE.CylinderGeometry(.5, .6, 34, 10), logM); pole.position.set(18, FLOOR_Y + 17, -16); g.add(pole);
    const arm = mesh(new THREE.CylinderGeometry(.4, .4, 25, 8), logM); arm.position.set(9, 26, -8); arm.rotation.set(0, Math.atan2(18, 16) + Math.PI / 2, Math.PI / 2); arm.lookAt(0, 26, 0); arm.rotateX(Math.PI / 2); g.add(arm);
    const lan = new THREE.Group(); lan.position.set(0, 21.5, 0); g.add(lan);
    lan.add(mesh(new THREE.BoxGeometry(1.8, .3, 1.8), M('#1e1a17', .5, { metalness: .7 })));
    const glass = mesh(new THREE.CylinderGeometry(.75, .75, 2, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc070').multiplyScalar(2.6) }), false, false); glass.position.y = -1.2; lan.add(glass);
    const rope = mesh(new THREE.CylinderGeometry(.06, .06, 4.5, 5), M('#6b5a3a', .9)); rope.position.y = 2.3; lan.add(rope);
    key(1800, [0, 20.2, 0], 1.0).color.set('#ffc27a');
    L.key.position.set(0, 20.2, 0); L.key.shadow.camera.near = 4;
    fill(.4, '#7f9cff', [0, 18, 40]);
    // tents
    const canvasM = M('#cdbf9c', .9, { map: T.cloth('#d8caa6').map, side: THREE.DoubleSide });
    for (const [x, z, r] of [[34, -38, .6], [-12, -48, -.3]]) { const t = mesh(new THREE.ConeGeometry(9, 11, 4, 1, true), canvasM); t.position.set(x, FLOOR_Y + 5.5, z); t.rotation.y = r + Math.PI / 4; g.add(t); }
    const ff = makeMotes({ count: 70, radius: 60, inner: 20, height: 18, y0: FLOOR_Y + 1, size: 1.8, color: '#d8ff7a', gain: 2.4, blink: 1, drift: 3 }); g.add(ff);
    L.sound = 'camp';
  }
  if (id === 'meadow') {
    L.fog = new THREE.Fog('#cfe2f0', 140, 520); L.bg = '#9cc8ec';
    L.env = { top: '#5d9be0', mid: '#cfe3f2', bot: '#5b7a3a', patches: [['#fff4d8', 8, [60, 90, 40]]] };
    L.rim = '#fff1d6'; L.expo = 3.4;
    g.add(skyDome('#3f86d8', '#d6e9f6', '#86a85a'));
    const sun = glowSprite('#fff3c8', 120, 1.4); sun.position.set(180, 260, 120).multiplyScalar(1.3); g.add(sun);
    for (let i = 0; i < 9; i++) { const c = cloudSprite(rand(90, 160)); const a = rand(0, TAU); c.position.set(Math.cos(a) * rand(260, 420), rand(90, 170), Math.sin(a) * rand(260, 420)); g.add(c); L.fx.push({ o: c, a, r: Math.hypot(c.position.x, c.position.z), sp: rand(.002, .006) }); }
    const sunL = new THREE.DirectionalLight('#fff1d8', 2.7); sunL.position.set(30, 50, 20); sunL.castShadow = true;
    sunL.shadow.mapSize.set(2048, 2048); const sc = sunL.shadow.camera; sc.left = -34; sc.right = 34; sc.top = 34; sc.bottom = -34; sc.near = 10; sc.far = 140; sc.updateProjectionMatrix(); sunL.shadow.bias = -.0005; sunL.shadow.normalBias = .03;
    g.add(sunL, sunL.target); L.lights.push(sunL); L.key = sunL;
    const hemi = new THREE.HemisphereLight('#bcdcff', '#5a7a34', .55); g.add(hemi); L.lights.push(hemi);
    const gr = T.ground('#5e8a33', '#7a6a40');
    const ground = mesh(new THREE.CircleGeometry(500, 64), M('#ffffff', .95, { map: gr.map, bumpMap: gr.bump, bumpScale: .8, rimK: 0 }), false, true);
    ground.rotation.x = -Math.PI / 2; ground.position.y = FLOOR_Y; g.add(ground);
    // hills
    for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + rand(0, .4); const h = mesh(new THREE.SphereGeometry(rand(80, 140), 24, 12), M(i % 2 ? '#6c9a3e' : '#7aa848', 1, { rimK: 0 }), false, false); h.position.set(Math.cos(a) * 330, FLOOR_Y - 40, Math.sin(a) * 330); h.scale.y = .45; g.add(h); }
    // grass with wind
    const blade = new THREE.PlaneGeometry(.35, 2.4, 1, 4); blade.translate(0, 1.2, 0);
    { const p = blade.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i) / 2.4; p.setX(i, p.getX(i) * (1 - y * .9)); } }
    const gm = M('#ffffff', .8, { side: THREE.DoubleSide, rimK: .3 });
    gm.onBeforeCompile = sh => { sh.uniforms.time = FX_TIME; sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n float hh = (position.y / 2.4) * (position.y / 2.4); vec4 wp = instanceMatrix * vec4(0.,0.,0.,1.); transformed.x += sin(time*1.6 + wp.x*.15 + wp.z*.1) * .55 * hh; transformed.z += cos(time*1.3 + wp.z*.12) * .3 * hh;'); };
    gm.customProgramCacheKey = () => 'grass';
    const NG = 6000, grass = new THREE.InstancedMesh(blade, gm, NG);
    const d = new THREE.Object3D(), col = new THREE.Color();
    for (let i = 0; i < NG; i++) {
      const a = rand(0, TAU), r = 20 + Math.pow(Math.random(), .7) * 75;
      d.position.set(Math.cos(a) * r, FLOOR_Y, Math.sin(a) * r); d.rotation.set(rand(-.2, .2), rand(0, TAU), rand(-.2, .2)); d.scale.set(rand(.8, 1.4), rand(.6, 1.6), 1); d.updateMatrix(); grass.setMatrixAt(i, d.matrix);
      col.setHSL(rand(.22, .3), rand(.45, .65), rand(.28, .42)); grass.setColorAt(i, col);
    }
    grass.receiveShadow = true; g.add(grass);
    const NF = 500, flowers = new THREE.InstancedMesh(new THREE.SphereGeometry(.4, 8, 6), M('#ffffff', .6, { rimK: .5 }), NF);
    const fc = ['#ffffff', '#fff27a', '#ff9ec2', '#b49cff', '#ff6a5a'];
    for (let i = 0; i < NF; i++) { const a = rand(0, TAU), r = 21 + Math.random() * 80; d.position.set(Math.cos(a) * r, FLOOR_Y + rand(1.2, 2.4), Math.sin(a) * r); d.rotation.set(0, 0, 0); d.scale.set(1, .55, 1); d.updateMatrix(); flowers.setMatrixAt(i, d.matrix); flowers.setColorAt(i, col.set(pick(fc))); }
    g.add(flowers);
    // trees
    const leafM = [M('#4f7f2c', .85), M('#5f9334', .85), M('#3f6e26', .85)], trunkM = M('#5a3d24', .9, { map: T.bark().map });
    for (let i = 0; i < 14; i++) {
      const a = rand(0, TAU), r = rand(70, 170), s = rand(.9, 1.6); const tg = new THREE.Group(); tg.position.set(Math.cos(a) * r, FLOOR_Y, Math.sin(a) * r); tg.scale.setScalar(s); g.add(tg);
      const tr = mesh(new THREE.CylinderGeometry(1.2, 1.8, 16, 8), trunkM); tr.position.y = 8; tg.add(tr);
      for (let k = 0; k < 7; k++) { const l = mesh(G('leaf', () => new THREE.IcosahedronGeometry(6, 1)), pick(leafM)); l.position.set(rand(-5, 5), 18 + rand(0, 7), rand(-5, 5)); l.scale.setScalar(rand(.7, 1.15)); tg.add(l); }
    }
    // fence
    const fw = M('#8a6844', .8, { map: T.planks('#9a7650', '#5e4428', 512, 3).map });
    for (let i = 0; i < 16; i++) { const a = Math.PI * .7 + i / 15 * Math.PI * .6; const p = wallPos(a, 44); const post = mesh(new THREE.BoxGeometry(.9, 8, .9), fw); post.position.set(p.x, FLOOR_Y + 4, p.z); g.add(post);
      if (i < 15) { const a2 = Math.PI * .7 + (i + .5) / 15 * Math.PI * .6; const p2 = wallPos(a2, 44 * Math.cos(Math.PI * .02)); for (const y of [2.5, 5.8]) { const rail = mesh(new THREE.BoxGeometry(.4, .7, 5.9), fw); rail.position.set(p2.x, FLOOR_Y + y, p2.z); rail.rotation.y = a2 + Math.PI / 2; g.add(rail); } } }
    // table dressing
    const basket = mesh(G('basket', () => lathe([[0, 0], [1.8, 0], [2.4, 1.5], [2.5, 1.6], [0, .2]], 24)), M('#b78a4a', .85, { map: T.straw().map, side: THREE.DoubleSide })); basket.position.set(-10, 0, 10.5); g.add(basket);
    for (let i = 0; i < 6; i++) { const ap = mesh(G('apple', () => new THREE.SphereGeometry(.75, 16, 12)), M(i % 3 ? '#c8282c' : '#7fbf3a', .35)); ap.position.set(-10 + rand(-1, 1), 1.4 + (i > 3 ? .6 : 0), 10.5 + rand(-1, 1)); g.add(ap); }
    const jug = mesh(G('jug', () => lathe([[0, 0], [1.3, 0], [1.6, 1.5], [1.2, 3.2], [.8, 3.8], [1.0, 4.3], [0, 4.2]], 24)), M('#a8643a', .55)); jug.position.set(10.5, 0, 9.6); g.add(jug);
    const vase = mesh(G('vase', () => lathe([[0, 0], [.7, 0], [.9, 1], [.45, 2.2], [.6, 2.6], [0, 2.5]], 20)), new THREE.MeshPhysicalMaterial({ color: '#cfe8ff', roughness: .05, transmission: .8, thickness: .5 })); vase.position.set(0, 0, 13.2); g.add(vase);
    for (let i = 0; i < 7; i++) { const st = mesh(G('stem', () => new THREE.CylinderGeometry(.05, .05, 3, 4)), M('#3f7a2a', .7)); const a = i / 7 * TAU; st.position.set(Math.cos(a) * .3, 3.6, 13.2 + Math.sin(a) * .3); st.rotation.set(Math.sin(a) * .3, 0, -Math.cos(a) * .3); g.add(st); const fl = mesh(sphere(.32, 8, 6), M(pick(fc), .5)); fl.position.set(Math.cos(a) * .7, 5.1, 13.2 + Math.sin(a) * .7); g.add(fl); }
    L.motes = makeMotes({ count: 60, radius: 30, height: 16, size: .9, color: '#fff7c0', gain: .7, drift: 2.5 }); g.add(L.motes);
    L.sound = 'meadow';
  }
  L.update = (dt, t) => {
    for (const f of L.flick) f.l.intensity = f.base * (1 + (Math.sin(t * 13 + f.s) * .5 + Math.sin(t * 7.3 + f.s * 2) * .3 + Math.sin(t * 23 + f.s) * .2) * f.k * .5);
    for (const c of L.fx) { c.a += c.sp * dt; c.o.position.x = Math.cos(c.a) * c.r; c.o.position.z = Math.sin(c.a) * c.r; }
  };
  return L;
}
// environment map that matches each place (warm interiors, night, daylight)
function envFor(renderer, E) {
  const s = new THREE.Scene();
  const sky = skyDome(E.top, E.mid, E.bot, 100); s.add(sky);
  for (const [c, k, p] of E.patches) { const b = new THREE.Mesh(new THREE.SphereGeometry(10, 12, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k) })); b.position.set(...p); s.add(b); }
  const pm = new THREE.PMREMGenerator(renderer);
  const rt = pm.fromScene(s, .04);
  pm.dispose();
  return rt;
}
