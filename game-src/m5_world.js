
/* ===================== WORLD ===================== */
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, vig: { value: .9 }, lift: { value: new THREE.Color(1, 1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
  fragmentShader: 'uniform sampler2D tDiffuse; uniform float vig; uniform vec3 lift; varying vec2 vUv; void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = vUv - .5; d.x *= 1.25; float v = clamp(1. - dot(d,d) * vig, 0., 1.); c.rgb *= lift * mix(.55, 1., v); gl_FragColor = c; }',
};
const CUP_REST = new THREE.Vector3(2.9, 0, 3.4), CUP_HOLD = new THREE.Vector3(1.4, 3.4, 3.6), CUP_THROW = new THREE.Vector3(.25, 4.6, 6.0);
const THROW_T = .34, REL_K = .6;
const KEPT_Z = 6.6, DIE_Y = .5;
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _qc = new THREE.Quaternion();
const YUP_REMAP = {}; for (let v = 1; v <= 6; v++) YUP_REMAP[v] = new THREE.Quaternion(...DP.remap(v, [0, 1, 0]));

class World {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas: canvasEl, antialias: false, powerPreference: 'high-performance', stencil: false });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.outputColorSpace = THREE.SRGBColorSpace;
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(40, 1, .5, 1400);
    this.camera.position.set(0, 24, 44);
    this.quality = store.get('quality2', (SMALL() || (navigator.hardwareConcurrency || 8) <= 4) ? 'low' : 'medium');
    this.locs = {}; this.envs = {}; this.loc = null;
    this.seats = []; this.play = null; this.active = -1; this.t = 0;
    this.cam = { mode: 'title', pos: new THREE.Vector3(0, 24, 44), look: new THREE.Vector3(0, 2, 0), tpos: new THREE.Vector3(), tlook: new THREE.Vector3(), focus: -1, orbit: 0 };
    this.bursts = new Bursts(this.scene);
    this.billboards = [];
    this.tagsEl = $('#tags');
    this.raycaster = new THREE.Raycaster();
    this.fps = { acc: 0, n: 0, low: 0 };
    this.applyQuality();
    addEventListener('resize', () => this.resize());
    this.resize();
    this.last = performance.now();
    const loop = () => { requestAnimationFrame(loop); if (!this.paused) this.frame(); };
    requestAnimationFrame(loop);
    // keep the game moving (without drawing) if the host tab is hidden
    setInterval(() => { if (document.hidden && !this.paused) this.frame(); }, 100);
  }
  applyQuality() {
    const q = this.quality, r = this.renderer;
    const pr = this.pixr(); r.setPixelRatio(pr); PIXR.value = pr;
    r.shadowMap.type = q === 'low' ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    if (this.composer) { this.composer.dispose && this.composer.dispose(); this.composer = null; }
    if (q !== 'low') {
      const caps = r.capabilities;
      const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: caps.isWebGL2 && q === 'high' ? 2 : 0 });
      const c = this.composer = new EffectComposer(r, rt);
      c.addPass(new RenderPass(this.scene, this.camera));
      this.bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), .5, .55, this.bloomTh || .92);
      c.addPass(this.bloom);
      this.grade = new ShaderPass(GradeShader); c.addPass(this.grade);
      c.addPass(new OutputPass());
    }
    if (this.loc && this.loc.key) { const ms = q === 'high' ? 1024 : 512; if (this.loc.key.shadow.mapSize.x !== ms) { this.loc.key.shadow.mapSize.set(ms, ms); if (this.loc.key.shadow.map) { this.loc.key.shadow.map.dispose(); this.loc.key.shadow.map = null; } } }
    this.resize();
    store.set('quality2', q);
  }
  // pixel ratio chosen from a pixel budget so big TVs and 4K screens don't render millions of pixels per frame
  pixr() { const q = this.quality, w = innerWidth, h = innerHeight, budget = q === 'high' ? 2.2e6 : q === 'medium' ? 1.1e6 : .65e6; return Math.max(.5, Math.min(devicePixelRatio || 1, q === 'high' ? 2 : 1.25, Math.sqrt(budget / (w * h)))); }
  resize() {
    const w = innerWidth, h = innerHeight;
    this.renderer.setPixelRatio(this.pixr()); PIXR.value = this.renderer.getPixelRatio();
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w / h < .9 ? 55 : 40; this.camera.updateProjectionMatrix();
    if (this.composer) { this.composer.setPixelRatio(this.renderer.getPixelRatio()); this.composer.setSize(w, h); }
  }
  /* ---------- places ---------- */
  setLocation(id) {
    if (!LOCS[id]) id = 'tavern';
    if (this.loc && this.loc.id === id) return;
    if (this.loc) this.scene.remove(this.loc.group);
    let L = this.locs[id];
    if (!L) { L = this.locs[id] = buildLocation(id); L.group.traverse(o => { if (o.userData.billboard) L.bills = (L.bills || []).concat(o); }); }
    this.loc = L; this.scene.add(L.group);
    this.billboards = L.bills || [];
    this.scene.fog = L.fog; this.scene.background = new THREE.Color(L.bg);
    if (!this.envs[id]) { try { this.envs[id] = envFor(this.renderer, L.env); } catch (e) { console.warn('env', e); this.envs[id] = { texture: null }; } }
    this.scene.environment = this.envs[id].texture;
    RIM.color.value.set(L.rim);
    if (L.key && L.key.shadow) { const ms = this.quality === 'high' ? 2048 : 1024; L.key.shadow.mapSize.set(ms, ms); }
    // normalise exposure from the light rig so every place reads well
    let E = 0;
    for (const l of L.lights) {
      if (l.isDirectionalLight) { const d = l.position.clone().sub(l.target.position).normalize(); E += l.intensity * Math.max(0, d.y); }
      else if (l.isSpotLight || l.isPointLight) { const d2 = l.position.lengthSq(); E += l.intensity * Math.max(0, l.position.y / Math.sqrt(d2)) / d2; }
      else if (l.isHemisphereLight) E += l.intensity;
    }
    const lum = c => { const k = new THREE.Color(c); return .2126 * k.r + .7152 * k.g + .0722 * k.b; };
    E += Math.PI * (lum(L.env.top) * .5 + lum(L.env.mid) * .5);
    this.renderer.toneMappingExposure = clamp(L.expo / Math.max(.2, E), .3, 2.6);
    this.bloomTh = clamp(1 / this.renderer.toneMappingExposure, .85, 1.8);
    if (this.bloom) this.bloom.threshold = this.bloomTh;
    this.lastE = E;
    AU.ambience(L.sound);
  }
  /* ---------- seats ---------- */
  sig(d) { return JSON.stringify([d.look, d.cs, d.cc, d.dc, d.pc, d.lo]); }
  setSeats(list) {
    const old = new Map(this.seats.map(s => [s.key, s]));
    const next = [];
    for (const d of list) {
      let s = old.get(d.key);
      if (s) { old.delete(d.key); if (s.sig !== this.sig(d)) this.dressSeat(s, d); s.data = d; }
      else s = this.newSeat(d);
      next.push(s);
    }
    for (const s of old.values()) this.dropSeat(s);
    this.seats = next;
    this.layout();
  }
  newSeat(d) {
    const group = new THREE.Group(); this.scene.add(group);
    const tag = document.createElement('div'); tag.className = 'tag'; tag.innerHTML = '<b></b><span></span>'; this.tagsEl.appendChild(tag);
    const s = { key: d.key, group, data: d, tag, dice: [], kept: 0, cupAnim: { mode: 'rest', t: 0 }, ang: 0, coins: coinStack(), coinN: 0, coinT: 0, fresh: true };
    s.coins.position.copy(new THREE.Vector3(-3.6, 0, 3.0)); group.add(s.coins);
    this.dressSeat(s, d);
    group.scale.setScalar(.01);
    tween(.7, k => group.scale.setScalar(Math.max(.01, k)), ease.back);
    return s;
  }
  dressSeat(s, d) {
    s.sig = this.sig(d);
    if (s.char) { s.group.remove(s.char.root); s.char.dispose(); }
    s.char = makeChar(d.look); s.group.add(s.char.root);
    if (s.cup) s.group.remove(s.cup);
    s.cup = makeCup(d.cs || 0, d.cc || 0); s.cup.position.copy(CUP_REST); s.group.add(s.cup);
    for (const x of s.dice) this.scene.remove(x.obj);
    const lo = d.lo || ['std', 'std', 'std', 'std', 'std', 'std'];
    s.dice = lo.map((type, i) => { const o = makeDie(type, d.dc || 0, d.pc || 0); o.visible = false; this.scene.add(o); return { obj: o, state: 'cup', v: 0, type, lift: 0, base: new THREE.Vector3(), slot: i }; });
    s.kept = 0;
    const hat = d.look ? d.look.hat : 0;
    s.tagY = 11.6 + (hat === 4 ? 6.5 : hat === 5 || hat === 6 || hat === 3 ? 2.2 : hat === 1 || hat === 2 ? 1.2 : 0);
    s.portrait = null;
  }
  dropSeat(s) {
    this.scene.remove(s.group); s.char && s.char.dispose(); s.tag.remove();
    for (const x of s.dice) this.scene.remove(x.obj);
  }
  layout() {
    const n = this.seats.length; if (!n) return;
    const step = (n <= 4 ? 44 : n <= 6 ? 36 : 30) * Math.PI / 180;
    const span = step * (n - 1);
    this.seats.forEach((s, i) => {
      const a = n === 1 ? 0 : -span / 2 + step * i;
      const from = s.fresh ? a : s.ang; s.fresh = false;
      const tight = n >= 7;
      s.cupRest = new THREE.Vector3(tight ? 2.4 : 2.9, 0, 3.4);
      s.coins.position.set(tight ? -2.9 : -3.6, 0, tight ? 2.6 : 3.0);
      if (s.cupAnim.mode === 'rest') s.cup.position.copy(s.cupRest);
      const tok = s.layTok = (s.layTok || 0) + 1;
      tween(.8, k => { if (s.layTok !== tok) return; s.ang = lerp(from, a, k); this.placeSeat(s); }, ease.inOut);
      s.ang = from; this.placeSeat(s);
    });
  }
  placeSeat(s) { s.group.position.set(Math.sin(s.ang) * SEAT_R, 0, -Math.cos(s.ang) * SEAT_R); s.group.rotation.y = -s.ang; }
  seatIndex(key) { return this.seats.findIndex(s => s.key === key); }
  headPos(i, y = 6.8) { const s = this.seats[i]; if (!s) return new THREE.Vector3(0, 6, 0); s.group.updateMatrixWorld(); return s.group.localToWorld(new THREE.Vector3(0, y, 0)); }
  setTags(fn) { this.seats.forEach((s, i) => fn(s, i)); }
  setActive(i) {
    this.active = i;
    this.seats.forEach((s, k) => { s.char.setActive(k === i); s.tag.classList.toggle('on', k === i); });
  }
  react(i, mood, hold = 2.6) { const s = this.seats[i]; if (s) s.char.setMood(mood, hold); }
  everyone(mood, except = -1, hold = 2.2) { this.seats.forEach((s, k) => { if (k !== except) s.char.setMood(mood, hold * rand(.8, 1.2)); }); }
  setCoins(i, score, burst = false) {
    const s = this.seats[i]; if (!s) return;
    const n = clamp(Math.floor(Math.max(0, score) / 250), 0, 40);
    const from = s.coinN; s.coinN = n;
    if (n === from) return;
    tween(Math.min(1.4, Math.abs(n - from) * .06 + .2), k => s.coins.userData.set(Math.round(lerp(from, n, k))), ease.lin);
    if (burst) { s.group.updateMatrixWorld(); this.bursts.emit(s.coins.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 1, 0)), 40, { upMin: 4, upMax: 10, speed: 4 }); }
  }
  /* ---------- cup + throw ---------- */
  startShake(i, amp) { const s = this.seats[i]; if (!s) return; s.amp = amp == null ? 1 : .5 + 1.1 * amp; if (s.cupAnim.mode === 'rest' || s.cupAnim.mode === 'return') { s.cupAnim = { mode: 'lift', t: 0 }; AU.sfx('lift'); } }
  stopShake(i) { const s = this.seats[i]; if (!s) return; if (s.cupAnim.mode === 'shake' || s.cupAnim.mode === 'lift') s.cupAnim = { mode: 'return', t: 0, from: s.cup.position.clone(), fromR: s.cup.rotation.x }; }
  cupPose(s, dt, t) {
    const a = s.cupAnim; a.t += dt;
    const p = new THREE.Vector3(); let rx = 0, rz = 0;
    const rest = s.cupRest || CUP_REST;
    if (a.mode === 'rest') p.copy(rest);
    else if (a.mode === 'lift') { const k = ease.inOut(Math.min(1, a.t / .38)); p.lerpVectors(rest, CUP_HOLD, k); p.y += Math.sin(k * Math.PI) * .6; if (k >= 1) { a.mode = 'shake'; a.t = 0; } }
    else if (a.mode === 'shake') {
      const A = s.amp || 1;
      p.copy(CUP_HOLD); p.x += Math.sin(a.t * 31) * .32 * A; p.y += Math.abs(Math.sin(a.t * 26)) * .5 * A; p.z += Math.cos(a.t * 22) * .22 * A;
      rx = Math.sin(a.t * 29) * .2 * A; rz = Math.cos(a.t * 24) * .16 * A;
      a.r = (a.r || 0) - dt; if (a.r <= 0) { a.r = rand(.07, .12) / Math.sqrt(A); AU.sfx('rattle'); }
    }
    else if (a.mode === 'throw') { const k = Math.min(1, a.t / THROW_T); p.lerpVectors(CUP_HOLD, CUP_THROW, ease.out(k)); rx = ease.inOut(k) * 2.15; if (a.t > THROW_T + .35) { a.mode = 'return'; a.t = 0; a.from = p.clone(); a.fromR = rx; } }
    else if (a.mode === 'return') { const k = ease.inOut(Math.min(1, a.t / .6)); p.lerpVectors(a.from || CUP_THROW, rest, k); p.y += Math.sin(k * Math.PI) * .5; rx = (a.fromR == null ? 2.15 : a.fromR) * (1 - k); if (k >= 1) a.mode = 'rest'; }
    s.cup.position.copy(p); s.cup.rotation.set(rx, 0, rz);
    if (a.mode === 'rest' || (a.mode === 'return' && a.t > .45)) s.char.st.hold = null;
    else {
      const e = s.cup.rotation;
      const right = new THREE.Vector3(.35, 1.5, -1.8).applyEuler(e).add(p);
      const left = a.mode === 'shake' || a.mode === 'lift' ? new THREE.Vector3(-.1, 3.55, 0).applyEuler(e).add(p) : null;
      s.char.st.hold = { right, left };
    }
  }
  async throwDice(i, slots, values, power) {
    const s = this.seats[i];
    if (s.cupAnim.mode === 'rest' || s.cupAnim.mode === 'return') { this.startShake(i); await wait(820); }
    else if (s.cupAnim.mode === 'lift') await wait(450);
    const pr = new THREE.Vector3().lerpVectors(CUP_HOLD, CUP_THROW, ease.out(REL_K));
    const rx = ease.inOut(REL_K) * 2.15;
    const mouth = new THREE.Vector3(0, 2.42 * CUP_SCALE, 0).applyEuler(new THREE.Euler(rx, 0, 0)).add(pr);
    s.group.updateMatrixWorld();
    const o = s.group.localToWorld(mouth);
    const plan = DP.planRoll(values, [o.x, o.y, o.z], Math.random, { R: BOARD_R, g: 260, maxT: 6, power });
    s.cupAnim = { mode: 'throw', t: 0 }; AU.sfx('throw');
    this.camMode('roll', i);
    await wait(THROW_T * REL_K * 1000);
    const remaps = plan.remaps.map(q => new THREE.Quaternion(...q));
    slots.forEach((slot, j) => { const d = s.dice[slot]; d.state = 'live'; d.v = values[j]; d.lift = 0; d.obj.visible = true; d.obj.scale.setScalar(.6); d.obj.userData.glow.visible = false; d.obj.userData.glow.material = GLOW_MAT; });
    return new Promise(res => { this.play = { s, slots, plan, remaps, t: 0, imp: 0, res, style: s.dice[slots[0]] ? (dieLook(s.dice[slots[0]].type).style) : 'resin' }; });
  }
  updatePlay(dt) {
    const P = this.play; if (!P) return;
    P.t += dt;
    const sim = P.plan.sim, n = sim.frames.length, f = P.t * sim.fps;
    const i0 = Math.min(n - 1, Math.floor(f)), i1 = Math.min(n - 1, i0 + 1), k = clamp(f - i0, 0, 1);
    const A = sim.frames[i0], B = sim.frames[i1];
    P.slots.forEach((slot, j) => {
      const d = P.s.dice[slot], o = j * 7, ob = d.obj;
      ob.position.set(lerp(A[o], B[o], k), lerp(A[o + 1], B[o + 1], k), lerp(A[o + 2], B[o + 2], k));
      _qa.set(A[o + 3], A[o + 4], A[o + 5], A[o + 6]); _qb.set(B[o + 3], B[o + 4], B[o + 5], B[o + 6]); _qa.slerp(_qb, k);
      const fx = P.plan.fix.find(x => x.i === j);
      if (fx) { const bk = clamp((P.t - (sim.time - .4)) / .4, 0, 1); if (bk > 0) { ob.position.lerp(new THREE.Vector3(...fx.p), bk); _qa.slerp(_qc.set(...fx.q), bk); } }
      ob.quaternion.copy(_qa).multiply(P.remaps[j]);
      ob.scale.setScalar(Math.min(1, .6 + P.t * 4));
    });
    while (P.imp < sim.impacts.length && sim.impacts[P.imp].t <= P.t) { const im = sim.impacts[P.imp++]; AU.dice(im.s, im.k, P.style); }
    if (P.t >= sim.time + .05) {
      P.slots.forEach(slot => { const d = P.s.dice[slot]; d.base.copy(d.obj.position); d.base.y = DIE_Y; d.obj.position.y = DIE_Y; d.obj.scale.setScalar(1); });
      this.play = null; P.res();
    }
  }
  liveDice(i) { const s = this.seats[i]; return s ? s.dice.filter(d => d.state === 'live') : []; }
  highlight(i, sel) {
    const s = this.seats[i]; if (!s) return;
    const set = new Set(sel || []);
    s.dice.forEach((d, slot) => { if (d.state !== 'live') return; const on = set.has(slot); if (on !== !!d.sel) { d.sel = on; if (on) AU.sfx('tick'); } d.obj.userData.glow.visible = on; d.obj.userData.glow.material = GLOW_MAT; });
  }
  keptPose(s, idx, v) {
    s.group.updateMatrixWorld();
    const x = (idx - 2.5) * 1.18;
    const pos = s.group.localToWorld(new THREE.Vector3(x, DIE_Y, KEPT_Z));
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -s.ang + Math.PI).multiply(YUP_REMAP[v]);
    return { pos, q };
  }
  async keepDice(i, slots) {
    const s = this.seats[i]; if (!s) return;
    const jobs = [];
    for (const slot of slots) {
      const d = s.dice[slot]; if (d.state !== 'live') continue;
      const tg = this.keptPose(s, s.kept++, d.v);
      d.state = 'kept'; d.sel = false; d.obj.userData.glow.visible = false;
      const p0 = d.obj.position.clone(), q0 = d.obj.quaternion.clone();
      jobs.push(tween(.5 + Math.random() * .1, k => { d.obj.position.lerpVectors(p0, tg.pos, k); d.obj.position.y += Math.sin(k * Math.PI) * 2.2; d.obj.quaternion.slerpQuaternions(q0, tg.q, k); }, ease.inOut));
    }
    if (jobs.length) AU.sfx('keep');
    await Promise.all(jobs);
  }
  async toCup(i, which) {
    const s = this.seats[i]; if (!s) return;
    s.group.updateMatrixWorld();
    const cupW = s.cup.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 2.6, 0));
    const jobs = [];
    s.dice.forEach(d => {
      if (!which(d) || d.state === 'cup') return;
      d.state = 'cup'; d.sel = false; d.obj.userData.glow.visible = false;
      const p0 = d.obj.position.clone();
      jobs.push(tween(.42 + Math.random() * .12, k => { d.obj.position.lerpVectors(p0, cupW, k); d.obj.position.y += Math.sin(k * Math.PI) * 2.5; d.obj.scale.setScalar(1 - k * .75); }, ease.inOut).then(() => { d.obj.visible = false; d.obj.scale.setScalar(1); }));
    });
    await Promise.all(jobs);
  }
  discardLive(i) { return this.toCup(i, d => d.state === 'live'); }
  async hotDice(i) {
    const s = this.seats[i]; if (!s) return;
    const at = this.keptPose(s, 2.5, 1).pos;
    this.bursts.emit(at.clone().add(new THREE.Vector3(0, 1, 0)), 120, { colors: ['#ffb02e', '#ff5a1a', '#ffe08a'], upMin: 8, upMax: 18, speed: 8, gain: 3 });
    await this.toCup(i, d => d.state === 'kept'); s.kept = 0;
  }
  async clearTurn(i) { const s = this.seats[i]; if (!s) return; await this.toCup(i, () => true); s.kept = 0; }
  farkleFlash(i) {
    const s = this.seats[i]; if (!s) return;
    for (const d of s.dice) if (d.state === 'live') { d.obj.userData.glow.material = RED_GLOW; d.obj.userData.glow.visible = true; }
  }
  bankGlow(i) {
    const s = this.seats[i]; if (!s) return;
    for (const d of s.dice) if (d.state === 'kept') { d.obj.userData.glow.material = GLOW_MAT; d.obj.userData.glow.visible = true; }
  }
  pick(clientX, clientY, i) {
    const s = this.seats[i]; if (!s) return -1;
    const rect = this.canvas.getBoundingClientRect();
    const v = new THREE.Vector2((clientX - rect.left) / rect.width * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(v, this.camera);
    const objs = s.dice.filter(d => d.state === 'live').map(d => d.obj.userData.body);
    const hit = this.raycaster.intersectObjects(objs, false)[0];
    if (!hit) return -1;
    return s.dice.findIndex(d => d.obj.userData.body === hit.object);
  }
  celebrate(winners) {
    this.camMode('win', winners[0]);
    this.seats.forEach((s, k) => s.char.setMood(winners.includes(k) ? 'cheer' : 'happy', winners.includes(k) ? 9 : 3));
    let n = 0;
    const go = () => {
      if (n++ > 14 || this.cam.mode !== 'win') return;
      for (const w of winners) { const h = this.headPos(w, 9); this.bursts.emit(h.add(new THREE.Vector3(rand(-3, 3), 4, rand(-3, 3))), 50, { colors: ['#ffd36a', '#ff6b6b', '#6bc6ff', '#9cff7a', '#ffffff', '#ff9de2'], upMin: 6, upMax: 14, speed: 9, gravity: 9, lMin: 1.6, lMax: 2.8, gain: 2.4 }); }
      setTimeout(go, 520);
    };
    go();
  }
  /* ---------- camera ---------- */
  camMode(mode, focus = -1) { this.cam.mode = mode; if (focus >= 0) this.cam.focus = focus; }
  updateCamera(dt) {
    const c = this.cam, asp = this.camera.aspect;
    const far = asp < .9 ? 1.55 : asp < 1.3 ? 1.18 : 1;
    const tp = c.tpos, tl = c.tlook;
    let rate = 2.2;
    const seatP = c.focus >= 0 && this.seats[c.focus] ? this.seats[c.focus].group.position : null;
    const live = this.play ? this.play.slots.map(sl => this.play.s.dice[sl].obj.position) : (this.active >= 0 ? this.liveDice(this.active).map(d => d.obj.position) : []);
    const centroid = () => { const v = new THREE.Vector3(); if (!live.length) return v; for (const p of live) v.add(p); v.multiplyScalar(1 / live.length); v.y = .5; v.clampLength(0, 3.5); return v; };
    switch (c.mode) {
      case 'title': c.orbit += dt * .045; tl.set(0, 3, 0); tp.set(Math.sin(c.orbit) * 44 * far, 21, Math.cos(c.orbit) * 44 * far); rate = 1.2; break;
      case 'lobby': c.orbit += dt * .03; tl.set(0, 4.5, -3); tp.set(Math.sin(Math.sin(c.orbit) * .45) * 40 * far, 22 * far, Math.cos(Math.sin(c.orbit) * .45) * 40 * far); rate = 1.4; break;
      case 'table': {
        const sx = seatP ? seatP.x : 0;
        tl.set(sx * .12, 1.5, -2.2); tp.set(sx * .3, 25 * far, 28 * far); break;
      }
      case 'roll': { const ce = centroid(); tl.copy(ce); tl.z -= 1; tp.set(ce.x * .7, 17.5 * far, ce.z + 14 * far); rate = 2.4; break; }
      case 'read': { const ce = centroid(); tl.copy(ce); tp.set(ce.x * .8, 16 * far, ce.z + 8.5 * far); rate = 2.6; break; }
      case 'face': {
        if (!seatP) break;
        const h = this.headPos(c.focus, 6.5), d = seatP.clone().setY(0).normalize();
        tl.copy(h); tp.copy(h).sub(d.multiplyScalar(13 * far)).add(new THREE.Vector3(0, 3.5, 0)); rate = 2.6; break;
      }
      case 'win': {
        if (!seatP) break;
        c.orbit += dt * .25;
        const h = this.headPos(c.focus, 6), d = seatP.clone().setY(0).normalize();
        const side = new THREE.Vector3(-d.z, 0, d.x);
        tl.copy(h); tp.copy(h).sub(d.multiplyScalar(15 * far)).add(side.multiplyScalar(Math.sin(c.orbit) * 7)).add(new THREE.Vector3(0, 5, 0)); rate = 1.8; break;
      }
    }
    c.pos.x = damp(c.pos.x, tp.x, rate, dt); c.pos.y = damp(c.pos.y, tp.y, rate, dt); c.pos.z = damp(c.pos.z, tp.z, rate, dt);
    c.look.x = damp(c.look.x, tl.x, rate * 1.3, dt); c.look.y = damp(c.look.y, tl.y, rate * 1.3, dt); c.look.z = damp(c.look.z, tl.z, rate * 1.3, dt);
    this.camera.position.copy(c.pos); this.camera.lookAt(c.look);
  }
  /* ---------- per frame ---------- */
  frame() {
    const nowT = performance.now(), dt = Math.min(.05, Math.max(0, (nowT - this.last) / 1000)); this.last = nowT; this.t += dt; const t = this.t;
    FX_TIME.value = t;
    stepTweens(dt);
    if (this.loc) this.loc.update(dt, t);
    this.updatePlay(dt);
    const act = this.active >= 0 && this.seats[this.active];
    const diceLook = this.play ? this.play.s.dice[this.play.slots[0]].obj.position : act && this.liveDice(this.active).length ? this.liveDice(this.active)[0].obj.position : null;
    this.seats.forEach((s, i) => {
      this.cupPose(s, dt, t);
      s.char.lookAt(diceLook ? diceLook : act && i !== this.active ? this.headPos(this.active, 6.5) : new THREE.Vector3(0, 2, 0));
      s.char.update(dt, t);
      for (const d of s.dice) if (d.state === 'live' && !this.play) { d.lift = damp(d.lift, d.sel ? .35 : 0, 12, dt); d.obj.position.y = DIE_Y + d.lift; }
    });
    GLOW_MAT.opacity = .38 + Math.sin(t * 5) * .18; RED_GLOW.opacity = .45 + Math.sin(t * 9) * .25;
    this.bursts.update(dt);
    for (const b of this.billboards) { b.getWorldPosition(_v1); b.rotation.y = Math.atan2(this.camera.position.x - _v1.x, this.camera.position.z - _v1.z); }
    this.updateCamera(dt);
    this.updateTags();
    if (document.hidden) return;
    try { if (this.composer) this.composer.render(dt); else this.renderer.render(this.scene, this.camera); }
    catch (err) { console.error(err); if (this.quality !== 'low') { this.quality = 'low'; this.applyQuality(); } }
    // adaptive quality
    const F = this.fps; F.acc += dt; F.n++;
    if (F.acc > 1.5) { const fps = F.n / F.acc; F.acc = 0; F.n = 0; if (fps < 40 && !document.hidden) F.low++; else F.low = 0; if (F.low >= 2 && this.quality !== 'low') { this.quality = this.quality === 'high' ? 'medium' : 'low'; this.applyQuality(); F.low = 0; UI.toast('Graphics lowered for smoother play'); } }
  }
  updateTags() {
    const w = innerWidth, h = innerHeight;
    for (const s of this.seats) {
      s.group.updateMatrixWorld();
      const p = s.group.localToWorld(_v1.set(0, s.tagY || 11.6, 0)).project(this.camera);
      const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 && !this.tagsHidden;
      s.tag.style.opacity = vis ? 1 : 0;
      if (vis) s.tag.style.transform = `translate(${((p.x + 1) / 2 * w).toFixed(1)}px, ${((1 - p.y) / 2 * h).toFixed(1)}px) translate(-50%,-100%)`;
    }
  }
  // face portrait for the scoreboard, rendered from the live scene
  portrait(i) {
    const s = this.seats[i]; if (!s) return null;
    const cam = new THREE.PerspectiveCamera(28, 1, .5, 200);
    s.group.updateMatrixWorld();
    const head = s.group.localToWorld(new THREE.Vector3(0, 7.2, 0)), eye = s.group.localToWorld(new THREE.Vector3(0, 7.8, 14));
    cam.position.copy(eye); cam.lookAt(head);
    const r = this.renderer, size = 96, pr = r.getPixelRatio();
    const tagsH = this.tagsHidden; this.tagsHidden = true;
    r.setRenderTarget(null);
    r.setScissorTest(true); r.setViewport(0, 0, size, size); r.setScissor(0, 0, size, size);
    r.render(this.scene, cam);
    const c = canvas(size), x = c.getContext('2d');
    x.drawImage(this.canvas, 0, this.canvas.height - size * pr, size * pr, size * pr, 0, 0, size, size);
    r.setScissorTest(false); r.setViewport(0, 0, this.canvas.width / pr, this.canvas.height / pr);
    this.tagsHidden = tagsH;
    try { return (s.portrait = c.toDataURL('image/jpeg', .85)); } catch (e) { return null; }
  }
}
const RED_GLOW = new THREE.MeshBasicMaterial({ color: '#ff3020', transparent: true, opacity: .6, blending: THREE.AdditiveBlending, side: THREE.BackSide, depthWrite: false });
