
/* ===================== UI HELPERS ===================== */
const UI = {
  cur: null,
  show(id, keep = []) {
    for (const s of $$('.screen')) { if (s.id === 'sheet' || keep.includes(s.id)) continue; s.classList.toggle('show', s.id === id); }
    UI.cur = id;
  },
  toast(msg) { const d = document.createElement('div'); d.textContent = msg; $('#toast').appendChild(d); setTimeout(() => d.remove(), 3500); },
  banner(big, small = '', bad = false) {
    const b = $('#banner'); b.className = ''; b.innerHTML = '';
    const a = document.createElement('div'); a.className = 'b1'; a.textContent = big; b.appendChild(a);
    if (small) { const c = document.createElement('div'); c.className = 'b2'; c.textContent = small; b.appendChild(c); }
    void b.offsetWidth; b.className = 'go' + (bad ? ' bad' : '');
  },
  sheet(title, html, onOpen) {
    const s = $('#sheet'); $('#shBody').innerHTML = `<h2>${esc(title)}</h2>` + html; s.classList.add('show');
    if (onOpen) onOpen($('#shBody'));
  },
  closeSheet() { $('#sheet').classList.remove('show'); },
};
$('#shX').onclick = () => UI.closeSheet();
$('#sheet').addEventListener('click', e => { if (e.target.id === 'sheet') UI.closeSheet(); });
addEventListener('keydown', e => { if (e.key === 'Escape') UI.closeSheet(); });

function guideHTML(rules, compact = false) {
  const rows = FK.guide(rules).map(r => `<div class="grow"><div class="gd">${r.d.map(v => dieSVG(v, 'std', 0, 0, compact ? 20 : 24)).join('')}</div><span>${esc(r.t)}</span><b>${typeof r.p === 'number' ? fmt(r.p) : esc(r.p)}</b></div>`).join('');
  const odds = [6, 5, 4, 3, 2, 1].map(n => `<span>${n} dice: <b>${Math.round(FK.farkleChance(n, rules) * 100)}%</b></span>`).join(' · ');
  return `<p class="muted" style="margin:0 0 8px;font-size:14px">${rules === 'kingdom' ? 'Kingdom rules: extra dice of a kind double the score, and runs of five count.' : 'Classic Farkle: fixed values for four, five and six of a kind, plus pairs and triplets.'}</p>${rows}<p class="muted" style="font-size:13px;margin:10px 0 0">Chance of a Farkle: ${odds}</p>`;
}
function howHTML() {
  return `<ol style="padding-left:20px;margin:0;display:grid;gap:8px">
<li><b>Roll all six dice.</b> Set aside at least one scoring die: 1s, 5s, three of a kind, runs.</li>
<li><b>Push your luck.</b> Roll the rest again to add more, or <b>bank</b> your turn total onto your score.</li>
<li><b>Farkle!</b> If a roll has nothing that scores, you lose everything from this turn.</li>
<li><b>Hot dice.</b> Score with all six and you get to roll all six again.</li>
<li><b>Win.</b> Reach the target first. With the final round on, everyone else gets one last turn to beat you.</li>
</ol>
<p class="muted" style="font-size:14px">Win games to earn gold and reward chests holding special dice. Some are loaded and land on 1s and 5s more often. Everyone starts with fair dice, and the host can turn loaded dice off.</p>`;
}
function musicHTML() {
  const tr = AU.TRACKS.map(t => `<button class="trk" data-trk="${t.id}" aria-pressed="${AU.track === t.id}">${t.id === 'off' ? '◼' : '♪'} ${esc(t.name)}</button>`).join('');
  const q = world ? world.quality : 'high';
  return `<div>${tr}</div>
<div class="opt" style="margin-top:10px"><span>Music volume</span><input type="range" min="0" max="1" step=".05" value="${AU.vol.music}" data-vol="music" aria-label="Music volume"></div>
<div class="opt"><span>Sound effects</span><input type="range" min="0" max="1" step=".05" value="${AU.vol.sfx}" data-vol="sfx" aria-label="Sound effects volume"></div>
<div class="opt"><span>Room ambience</span><input type="range" min="0" max="1" step=".05" value="${AU.vol.amb}" data-vol="amb" aria-label="Ambience volume"></div>
${world ? `<div class="opt" style="margin-top:8px"><span>Graphics</span><div class="chips">${['high', 'medium', 'low'].map(k => `<button class="chip" data-q="${k}" aria-pressed="${q === k}">${k[0].toUpperCase() + k.slice(1)}</button>`).join('')}</div></div>` : ''}`;
}
function openMusic() {
  AU.init();
  UI.sheet('Music & sound', musicHTML(), b => {
    b.addEventListener('click', e => {
      const t = e.target.closest('[data-trk]'); if (t) { AU.play(t.dataset.trk); $$('[data-trk]', b).forEach(x => x.setAttribute('aria-pressed', x === t)); }
      const q = e.target.closest('[data-q]'); if (q && world) { world.quality = q.dataset.q; world.applyQuality(); $$('[data-q]', b).forEach(x => x.setAttribute('aria-pressed', x === q)); }
    });
    b.addEventListener('input', e => { const v = e.target.dataset.vol; if (v) AU.setVol(v, +e.target.value); });
  });
}
function diceButtons(dice, o = {}) {
  // dice: [{s, v, type, sel, kept}]
  return dice.map(d => `<button class="die${d.kept ? ' kept' : ''}" data-slot="${d.s}" aria-pressed="${!!d.sel}" ${o.disabled || d.kept ? 'disabled' : ''} aria-label="Die showing ${d.v}${d.sel ? ', selected' : ''}">${dieSVG(d.v, d.type, o.dc, o.pc, o.size || 56)}</button>`).join('');
}
function avatarHTML(p, cls = 'av') {
  if (p.img) return `<img src="${esc(p.img)}" alt="">`;
  return `<div class="${cls}" style="background:${esc(p.col || '#6b4a2a')}">${esc((p.n || '?').slice(0, 1).toUpperCase())}</div>`;
}
function drawQR(el, text) {
  el.innerHTML = '';
  try {
    const q = window.QRGen(text), n = q.size, px = 6, quiet = 2, c = canvas((n + quiet * 2) * px);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.fillStyle = '#1b120b';
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (q.dark(r, k)) x.fillRect((k + quiet) * px, (r + quiet) * px, px, px);
    el.appendChild(c);
  } catch (e) { el.innerHTML = '<div style="color:#5a1412;font:700 14px Cinzel,serif;text-align:center;padding:10px">Use the code below</div>'; }
}

/* ===================== CHARACTER PREVIEW ===================== */
class Preview {
  constructor(cv) {
    this.cv = cv;
    this.r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true });
    this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 1.05; this.r.outputColorSpace = THREE.SRGBColorSpace;
    this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap;
    this.r.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    const s = this.s = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(30, 1, .5, 200);
    const pm = new THREE.PMREMGenerator(this.r);
    s.environment = pm.fromScene((() => { const e = new THREE.Scene(); e.add(skyDome('#4a2c14', '#2a1a0c', '#120a05', 50)); const b = new THREE.Mesh(new THREE.SphereGeometry(6, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffc890').multiplyScalar(6) })); b.position.set(20, 25, 20); e.add(b); return e; })(), .04).texture;
    const key = new THREE.SpotLight('#ffe0b8', 3200, 0, .7, .6, 2); key.position.set(10, 26, 18); key.target.position.set(0, 3, 0); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; s.add(key, key.target);
    const rim = new THREE.DirectionalLight('#ffae6a', 1.6); rim.position.set(-14, 10, -12); s.add(rim);
    const fill = new THREE.DirectionalLight('#ffe6cc', .9); fill.position.set(-10, 6, 16); s.add(fill);
    const tp = T.planks('#8a5a32', '#4a2c16', 512, 5);
    const disc = mesh(new THREE.CylinderGeometry(9, 9.4, 1, 48), [M('#4a2c16', .6), M('#ffffff', .6, { map: tp.map, bumpMap: tp.bump, bumpScale: 1 }), M('#4a2c16', .6)]);
    disc.position.y = -.5; s.add(disc);
    this.rig = new THREE.Group(); s.add(this.rig);
    this.rot = .35; this.vel = 0; this.alive = false; this.t = 0;
    let down = null;
    cv.addEventListener('pointerdown', e => { down = e.clientX; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (down == null) return; const dx = e.clientX - down; down = e.clientX; this.vel = dx * .012; this.rot += dx * .012; });
    cv.addEventListener('pointerup', () => { down = null; });
    cv.addEventListener('pointercancel', () => { down = null; });
    this.last = performance.now();
    const loop = () => { requestAnimationFrame(loop); if (this.alive) this.frame(); };
    requestAnimationFrame(loop);
  }
  set(prof, focus = 'look') {
    const key = JSON.stringify([prof.look, prof.dc, prof.pc, prof.cc, prof.cs, prof.lo]);
    this.focus = focus;
    if (key === this.key) return; this.key = key;
    if (this.char) { this.rig.remove(this.char.root); this.char.dispose(); }
    this.rig.clear();
    this.char = makeChar(prof.look); this.char.root.position.set(0, 0, -1.5); this.rig.add(this.char.root);
    // seat the figure behind a little table edge
    const edge = mesh(G('pvEdge', () => new RoundedBoxGeometry(12, 1, 3.2, 2, .4)), M('#5a361b', .5)); edge.position.set(0, -.5, 3.2); this.rig.add(edge);
    const cup = makeCup(prof.cs, prof.cc); cup.position.set(3.4, 0, 3.4); this.rig.add(cup);
    this.dice = [];
    (prof.lo || ['std', 'std', 'std']).slice(0, 3).forEach((t, i) => { const d = makeDie(t, prof.dc, prof.pc); d.position.set(-3.6 + i * 1.3, .5, 3.6 + (i % 2) * .4); d.quaternion.copy(YUP_REMAP[[1, 5, 6][i]]).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), i * .5 - .3)); this.rig.add(d); this.dice.push(d); });
    this.char.setMood('happy', 1.2);
  }
  start() { this.alive = true; this.resize(); }
  stop() { this.alive = false; }
  resize() { const w = this.cv.clientWidth || 300, h = this.cv.clientHeight || 300; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  frame() {
    const nowT = performance.now(), dt = Math.min(.05, Math.max(0, (nowT - this.last) / 1000)); this.last = nowT; this.t += dt;
    if (this.cv.width !== Math.round(this.cv.clientWidth * this.r.getPixelRatio())) this.resize();
    this.vel *= .92; this.rot += this.vel * .1 + dt * .05;
    this.rig.rotation.y = Math.sin(this.rot) * .9;
    const f = this.focus === 'gear' ? { p: [0, 7, 17], l: [0, 1.5, 3] } : { p: [0, 9.5, 27], l: [0, 5.5, 0] };
    this.cam.position.lerp(_v1.set(...f.p), 1 - Math.exp(-4 * dt)); this.lk = this.lk || new THREE.Vector3(0, 5, 0); this.lk.lerp(new THREE.Vector3(...f.l), 1 - Math.exp(-4 * dt)); this.cam.lookAt(this.lk);
    if (this.char) { this.char.lookAt(this.cam.position); this.char.update(dt, this.t); }
    FX_TIME.value = this.t;
    stepTweensIfNoWorld(dt);
    this.r.render(this.s, this.cam);
  }
  snapshot() {
    if (!this.char) return null;
    const cam = new THREE.PerspectiveCamera(26, 1, .5, 100); this.char.root.updateMatrixWorld();
    const h = this.char.root.localToWorld(new THREE.Vector3(0, 7.1, 0)); cam.position.copy(this.char.root.localToWorld(new THREE.Vector3(0, 7.7, 13))); cam.lookAt(h);
    const w0 = this.r.getSize(new THREE.Vector2());
    this.r.setSize(128, 128, false); this.r.render(this.s, cam);
    let url = null; try { url = this.cv.toDataURL('image/jpeg', .85); } catch (e) { }
    this.r.setSize(w0.x, w0.y, false);
    return url;
  }
}
function stepTweensIfNoWorld(dt) { if (!world) stepTweens(dt); }

/* ===================== CUSTOMIZER ===================== */
const CZ = {
  prof: null, mode: 'phone', tab: 'look', slot: 0, onDone: null, onChange: null, preview: null,
  open(prof, mode, onDone, onChange) {
    this.prof = prof; this.mode = mode; this.onDone = onDone; this.onChange = onChange; this.tab = 'look'; this.slot = 0;
    if (!this.preview) this.preview = new Preview($('#czCanvas'));
    $('#czName').value = prof.n || '';
    $('#czDone').textContent = mode === 'phone' ? "I'm ready" : mode === 'edit' ? 'Save' : 'Sit at the table';
    $('#czCancel').textContent = mode === 'phone' ? 'Leave' : 'Cancel';
    $('#tabBag').classList.toggle('hid', mode === 'local-new');
    this.renderPresets(); this.render();
    $('#custom').classList.add('show');
    this.preview.set(prof, 'look'); this.preview.start();
    if (!IS_TOUCH) setTimeout(() => $('#czName').focus(), 100);
  },
  close() { $('#custom').classList.remove('show'); if (this.preview) this.preview.stop(); },
  changed() { this.preview.set(this.prof, this.tab); if (this.onChange) this.onChange(this.prof); },
  renderPresets() {
    $('#czPresets').innerHTML = PRESETS.map(p => `<button class="chip" data-pre="${p.id}">${esc(p.label)}</button>`).join('') + '<button class="chip" data-pre="rand">🎲 Surprise me</button>';
  },
  render() {
    const p = this.prof, L = p.look;
    $$('.tabs button').forEach(b => b.setAttribute('aria-selected', b.dataset.t === this.tab));
    const sw = (key, list, val, isLook = true) => `<div class="sws">${list.map((c, i) => `<button class="sw" style="background:${c}" data-k="${key}" data-v="${i}" data-l="${isLook ? 1 : 0}" aria-pressed="${val === i}" aria-label="${key} ${i + 1}"></button>`).join('')}</div>`;
    const ch = (key, list, val, isLook = true) => `<div class="chips">${list.map((c, i) => `<button class="chip" data-k="${key}" data-v="${i}" data-l="${isLook ? 1 : 0}" aria-pressed="${val === i}">${esc(c)}</button>`).join('')}</div>`;
    const sec = (label, body) => `<div class="opt"><span>${label}</span>${body}</div>`;
    let h = '';
    if (this.tab === 'look') {
      h = sec('Skin', sw('sk', PAL.skin, L.sk)) + sec('Hair', ch('hs', NAMES.hair, L.hs)) + sec('Hair colour', sw('hc', PAL.hair, L.hc)) + sec('Beard', ch('fh', NAMES.beard, L.fh)) + sec('Headwear', ch('hat', NAMES.hat, L.hat)) + sec('Outfit', ch('out', NAMES.outfit, L.out)) + sec('Main colour', sw('c1', PAL.cloth, L.c1)) + sec('Trim colour', sw('c2', PAL.cloth, L.c2)) + sec('Eyes', sw('ey', PAL.eyes, L.ey));
    } else if (this.tab === 'gear') {
      h = sec('Dice colour', `<div class="sws">${PAL.dice.map((c, i) => `<button class="sw die" data-k="dc" data-v="${i}" data-l="0" aria-pressed="${p.dc === i}" aria-label="${esc(FK.NAMES.dice[i])} dice">${dieSVG(5, 'std', i, p.pc, 40)}</button>`).join('')}</div>`)
        + sec('Pips', ch('pc', FK.NAMES.pip, p.pc, false)) + sec('Cup', ch('cs', FK.NAMES.cupStyle, p.cs, false)) + sec('Cup colour', sw('cc', PAL.cup, p.cc, false));
    } else {
      const inv = p.inv || {}, gold = p.gold || 0;
      const owned = Object.keys(CATALOG).filter(k => k !== 'std' && inv[k] > 0);
      const slotHTML = p.lo.map((t, i) => `<button class="slot" data-slot="${i}" aria-pressed="${this.slot === i}" aria-label="Dice slot ${i + 1}: ${esc(CATALOG[t].name)}">${dieSVG(i + 1, t, p.dc, p.pc, 40)}</button>`).join('');
      const item = (k, buy) => { const c = CATALOG[k], r = RARITY[c.rarity]; const have = k === 'std' ? '∞' : inv[k] || 0; const used = p.lo.filter(x => x === k).length;
        return `<div class="ditem">${dieSVG(c.w ? 1 : 5, k, p.dc, p.pc, 46)}<div><b>${esc(c.name)}</b> <span class="rar" style="color:${r.col}">${c.rarity}${c.w ? ' · loaded' : ''}</span><small>${esc(c.desc)}</small>${buy ? '' : `<small>Owned ${have}${used ? ` · ${used} in bag` : ''}</small>`}</div>${buy ? `<button class="btn sm gold" data-buy="${k}" ${gold < r.price ? 'disabled' : ''}>${r.price} g</button>` : `<button class="btn sm" data-eq="${k}">Use</button>`}</div>`; };
      h = sec('Your bag of six', `<div class="bag-slots">${slotHTML}</div><small class="muted">Tap a slot, then pick a die for it.</small>`)
        + sec('Your dice', `<div class="cat">${['std', ...owned].map(k => item(k, false)).join('')}</div>`)
        + sec(`The dice merchant · you have ${gold} gold`, `<div class="cat">${Object.keys(CATALOG).filter(k => k !== 'std').sort((a, b) => RARITY[CATALOG[a].rarity].price - RARITY[CATALOG[b].rarity].price).map(k => item(k, true)).join('')}</div><small class="muted">Earn gold by playing. Winners also open a reward chest.</small>`);
    }
    $('#czPane').innerHTML = h;
    const g = $('#czGold'); g.classList.toggle('hid', this.mode === 'local-new'); g.textContent = `${p.gold || 0} gold`;
  },
};
$('#czPresets').addEventListener('click', e => {
  const b = e.target.closest('[data-pre]'); if (!b) return; AU.sfx('ui');
  const id = b.dataset.pre;
  CZ.prof.look = id === 'rand' ? FK.randomLook() : Object.assign({}, PRESETS.find(p => p.id === id).look);
  if (id === 'rand') { CZ.prof.dc = Math.floor(Math.random() * PAL.dice.length); CZ.prof.cc = Math.floor(Math.random() * PAL.cup.length); CZ.prof.cs = Math.floor(Math.random() * 4); }
  CZ.render(); CZ.changed();
});
$$('.tabs button').forEach(b => b.onclick = () => { CZ.tab = b.dataset.t; CZ.render(); CZ.preview.set(CZ.prof, CZ.tab); AU.sfx('ui'); });
$('#czPane').addEventListener('click', e => {
  const p = CZ.prof;
  const o = e.target.closest('[data-k]');
  if (o) { const v = +o.dataset.v; if (o.dataset.l === '1') p.look[o.dataset.k] = v; else p[o.dataset.k] = v; AU.sfx('tick'); CZ.render(); CZ.changed(); return; }
  const sl = e.target.closest('.slot'); if (sl) { CZ.slot = +sl.dataset.slot; CZ.render(); return; }
  const eq = e.target.closest('[data-eq]');
  if (eq) {
    const k = eq.dataset.eq, lo = p.lo.slice(); lo[CZ.slot] = k;
    if (!FK.loadoutOk(lo, p.inv || {})) { UI.toast('You need more of that die. Buy another from the merchant.'); return; }
    p.lo = lo; CZ.slot = (CZ.slot + 1) % 6; AU.sfx('keep'); CZ.render(); CZ.changed(); return;
  }
  const by = e.target.closest('[data-buy]');
  if (by) {
    const k = by.dataset.buy, price = RARITY[CATALOG[k].rarity].price;
    if ((p.gold || 0) < price) return;
    p.gold -= price; p.inv = p.inv || {}; p.inv[k] = (p.inv[k] || 0) + 1; AU.sfx('coins', 6);
    UI.toast(`Bought a ${CATALOG[k].name}. Tap a slot, then Use.`); CZ.render(); CZ.changed();
  }
});
$('#czName').addEventListener('input', () => { CZ.prof.n = FK.cleanName($('#czName').value); if (CZ.onChange) CZ.onChange(CZ.prof); });
$('#czDone').onclick = () => {
  const n = FK.cleanName($('#czName').value);
  if (!n) { UI.toast('Give your character a name first'); $('#czName').focus(); return; }
  CZ.prof.n = n; AU.init(); AU.sfx('join');
  const img = CZ.preview.snapshot();
  CZ.close(); CZ.onDone && CZ.onDone(CZ.prof, img);
};
$('#czCancel').onclick = () => { CZ.close(); CZ.onDone && CZ.onDone(null); };
