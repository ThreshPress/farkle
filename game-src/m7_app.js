
/* ===================== NETWORK (room capability) ===================== */
let world = null;
const ARTIFACT_URL = (u => u === 'SELF' ? location.origin + location.pathname : u)('__ARTIFACT_URL__');
const NET = {
  p: null, r: null, lobbyMode: false,
  get() { if (!this.p) this.p = (async () => { try { return window.claude && window.claude.use ? (await window.claude.use('room')) : null; } catch (e) { return null; } })(); return this.p; },
  async join(code) {
    const room = await this.get(); if (!room) return null;
    try { this.r = await room.join('farkle-' + code.toLowerCase()); this.lobbyMode = false; }
    catch (e) { if (window.claude.standalone) return null; this.r = room; this.lobbyMode = true; }
    return this.r;
  },
};
const CODE_CH = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const newCode = () => Array.from({ length: 4 }, () => CODE_CH[Math.floor(Math.random() * CODE_CH.length)]).join('');
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const diceCol = p => PAL.dice[(p.prof || p).dc] || PAL.dice[0];

/* ===================== HOST ===================== */
const HOST = {
  code: null, r: null, players: [], remote: {}, seen: {}, phase: 'lobby', game: null, busy: false, sel: [], ver: 0, token: 0, rewards: null, gid: null,
  set: Object.assign({ loc: 'tavern', mode: 'quick', target: 3000, rules: 'kingdom', minOpen: false, finalRound: true, threeFarkle: false, allowLoaded: true }, store.get('settings', {})),
  async open() {
    this.code = newCode(); this.phase = 'lobby';
    world.setSeats([]); world.camMode('lobby'); world.setLocation(this.set.loc);
    UI.show('lobby'); this.renderLobby(); this.renderSettings();
    $('#lbCode').textContent = this.code;
    $('#qr').innerHTML = '<div style="color:#6b5332;font-size:14px;text-align:center">Opening the doors…</div>';
    const r = await NET.join(this.code);
    if (!r) {
      $('#qr').innerHTML = '<div style="color:#5a1412;font:600 14px Alegreya Sans,sans-serif;text-align:center;padding:8px">Phones can\'t connect from here.<br>Add players on this screen instead.</div>';
      $('#qrNote').textContent = 'Phone play needs a connection to the game server.'; return;
    }
    this.r = r;
    if (ARTIFACT_URL.startsWith('https://')) { drawQR($('#qr'), ARTIFACT_URL + '#join-' + this.code.toLowerCase()); $('#qrNote').textContent = 'Scan with a phone camera, make your character, then tap ready.'; }
    else { $('#qr').innerHTML = '<div style="color:#5a1412;font:600 14px Alegreya Sans,sans-serif;text-align:center">Open this page on a phone and tap Join</div>'; }
    r.onPeers(ch => this.onPeers(ch), () => UI.toast('Lost the connection to phones'));
    setInterval(() => this.tick(), 1500);
    this.publish();
  },
  onPeers(ch) {
    const now = Date.now(), live = new Set();
    for (const p of ch.peers) {
      const pr = p.presence; if (!pr || pr.app !== 'farkle' || pr.role !== 'player' || pr.code !== this.code) continue;
      const cid = String(pr.cid || '').slice(0, 40); if (!cid) continue;
      live.add(cid);
      const was = this.remote[cid];
      this.remote[cid] = { pr, at: now, gone: 0 };
      if (!was && this.phase === 'lobby') { this.seen[cid] = (pr.act && pr.act.n) || 0; }
      if (!was || was.gone) { const nm = FK.cleanName(pr.prof && pr.prof.n) || 'A player'; if (this.phase !== 'lobby' && was) UI.toast(`${nm} is back`); }
    }
    for (const cid in this.remote) if (!live.has(cid) && !this.remote[cid].gone) this.remote[cid].gone = now;
    if (this.phase === 'lobby') this.syncLobby();
    else if (this.phase === 'play') this.syncPlay();
  },
  tick() {
    const now = Date.now();
    if (this.phase === 'lobby') { let ch = false; for (const cid in this.remote) if (this.remote[cid].gone && now - this.remote[cid].gone > 4000) { delete this.remote[cid]; ch = true; } if (ch) this.syncLobby(); }
    if (this.phase === 'play' && this.game) { const P = this.game.player; if (this.isAway(P) && !this.busy && !this.botRunning) this.botStep(); this.renderSB(); }
  },
  isAway(P) { if (!P || P.kind !== 'p') return false; const r = this.remote[P.id]; return !r || (r.gone && Date.now() - r.gone > 9000); },
  syncLobby() {
    let changed = false;
    for (const cid in this.remote) {
      const R = this.remote[cid]; if (R.gone) continue;
      const prof = FK.sanitizeProf(R.pr.prof); const ready = !!R.pr.rdy;
      let p = this.players.find(x => x.id === cid);
      if (!p) { if (this.players.length >= 8) continue; p = { id: cid, kind: 'p', prof, ready }; this.players.push(p); AU.sfx('join'); changed = true; }
      else if (JSON.stringify(p.prof) !== JSON.stringify(prof) || p.ready !== ready) { p.prof = prof; p.ready = ready; changed = true; }
      this.seen[cid] = (R.pr.act && R.pr.act.n) || 0;
    }
    const before = this.players.length;
    this.players = this.players.filter(p => p.kind !== 'p' || (this.remote[p.id] && !this.remote[p.id].gone));
    if (changed || before !== this.players.length) { this.seats(); this.renderLobby(); this.publish(); }
    else this.renderLobby();
  },
  seats() { world.setSeats(this.players.map(p => ({ key: p.id, look: p.prof.look, cs: p.prof.cs, cc: p.prof.cc, dc: p.prof.dc, pc: p.prof.pc, lo: p.prof.lo }))); this.tags(); },
  tags() {
    world.setTags((s, i) => {
      const b = s.tag.firstChild, sp = s.tag.lastChild;
      if (this.phase === 'lobby') { const p = this.players[i]; if (!p) return; b.textContent = p.prof.n || '…'; sp.textContent = p.kind === 'b' ? 'Rival' : p.kind === 'l' ? 'Ready' : p.ready ? 'Ready' : 'Getting ready…'; s.tag.classList.toggle('ready', p.ready || p.kind !== 'p'); }
      else if (this.game) { const p = this.game.p[i]; if (!p) return; b.textContent = p.name; sp.textContent = fmt(p.score); s.tag.classList.remove('ready'); }
    });
  },
  renderLobby() {
    const el = $('#lbPlayers');
    if (!this.players.length) el.innerHTML = '<div class="empty">No one at the table yet. Scan the code, or add players and rivals here.</div>';
    else el.innerHTML = this.players.map(p => `<div class="pl"><div class="dot" style="background:${diceCol(p)}">${esc((p.prof.n || '?')[0].toUpperCase())}</div><div>${esc(p.prof.n || 'New player')}<small class="${p.ready || p.kind !== 'p' ? 'ok' : ''}">${p.kind === 'b' ? 'Computer rival' : p.kind === 'l' ? 'On this screen' : p.ready ? 'Phone · ready' : 'Phone · getting ready'}</small></div>${p.kind !== 'p' ? `<button data-rm="${esc(p.id)}" aria-label="Remove ${esc(p.prof.n)}">×</button>` : ''}</div>`).join('');
    const waiting = this.players.filter(p => p.kind === 'p' && !p.ready).length;
    const b = $('#bStart'); b.disabled = !this.players.length || waiting > 0;
    b.textContent = waiting ? `Waiting for ${waiting}…` : 'Start game';
    $('#bAddLocal').disabled = $('#bAddBot').disabled = this.players.length >= 8;
    this.tags();
  },
  renderSettings() {
    const S = this.set;
    $('#locs').innerHTML = Object.entries(LOCS).map(([k, l]) => `<button class="loc" data-loc="${k}" aria-pressed="${S.loc === k}"><div class="sw3">${l.sw.map(c => `<i style="background:${c}"></i>`).join('')}</div><b>${esc(l.name)}</b><small>${esc(l.blurb)}</small></button>`).join('');
    $('#modes').innerHTML = Object.entries(FK.MODES).map(([k, m]) => `<button class="chip" data-mode="${k}" aria-pressed="${S.mode === k}">${esc(m.name)}<small>${esc(k === 'custom' ? 'First to ' + fmt(S.target) : m.blurb)}</small></button>`).join('');
    $('#customT').classList.toggle('hid', S.mode !== 'custom'); $('#tgtIn').value = S.target;
    $('#rules').innerHTML = Object.entries(FK.RULESETS).map(([k, r]) => `<button class="chip" data-rules="${k}" aria-pressed="${S.rules === k}">${esc(r.name)}</button>`).join('');
    const tg = [['finalRound', 'Final round', 'Others get one last turn after someone reaches the target'], ['minOpen', 'Opening 500', 'Need 500 in one turn to get on the board'], ['threeFarkle', 'Three Farkles', 'Three Farkles in a row costs 1,000'], ['allowLoaded', 'Loaded dice allowed', 'Won and bought loaded dice keep their edge']];
    $('#toggles').innerHTML = tg.map(([k, a, b]) => `<div class="tog" role="switch" tabindex="0" data-tog="${k}" aria-checked="${!!S[k]}"><div>${a}<small>${b}</small></div><span class="sw-t"></span></div>`).join('');
    store.set('settings', S);
    this.publish();
  },
  cfg() { const S = this.set, m = FK.MODES[S.mode] || FK.MODES.quick; return { rules: S.rules, target: S.mode === 'custom' ? clamp(+S.target || 3000, 500, 50000) : m.target, rounds: m.rounds, minOpen: S.minOpen, finalRound: S.finalRound, threeFarkle: S.threeFarkle, allowLoaded: S.allowLoaded }; },
  addLocal() {
    const saved = store.get('locals', {});
    const names = Object.keys(saved).filter(k => !this.players.some(p => p.kind === 'l' && p.prof.n.toLowerCase() === k));
    const go = prof => CZ.open(prof, 'local', (pr, img) => {
      if (!pr) return;
      const key = pr.n.toLowerCase(), all = store.get('locals', {});
      const old = all[key]; if (old && prof !== old) { pr.gold = old.gold || 0; pr.inv = old.inv || {}; if (!FK.loadoutOk(pr.lo, pr.inv)) pr.lo = ['std', 'std', 'std', 'std', 'std', 'std']; }
      all[key] = pr; store.set('locals', all);
      this.players.push({ id: 'L' + uid(), kind: 'l', prof: FK.sanitizeProf(pr), ready: true, img }); this.seats(); this.renderLobby(); this.publish();
    });
    if (!names.length) return go(FK.newProfile(''));
    UI.sheet('Who is joining?', `<p class="muted">Pick a returning player or make someone new.</p><div class="chips">${names.map(n => `<button class="chip" data-ret="${esc(n)}">${esc(saved[n].n)} · ${saved[n].gold || 0} gold</button>`).join('')}<button class="chip" data-ret="">New player</button></div>`, b => {
      b.onclick = e => { const c = e.target.closest('[data-ret]'); if (!c) return; UI.closeSheet(); const k = c.dataset.ret; go(k ? Object.assign(FK.newProfile(''), saved[k]) : FK.newProfile('')); };
    });
  },
  addBot() {
    const used = new Set(this.players.map(p => p.prof.n));
    const name = FK.BOT_NAMES.find(n => !used.has(n)) || 'Stranger';
    const pr = FK.newProfile(name); pr.look = FK.PRESETS[Math.floor(Math.random() * FK.PRESETS.length)].look; pr.look = Object.assign({}, pr.look, { sk: Math.floor(Math.random() * 6), hc: Math.floor(Math.random() * PAL.hair.length), c1: Math.floor(Math.random() * PAL.cloth.length) });
    this.players.push({ id: 'B' + uid(), kind: 'b', prof: FK.sanitizeProf(pr), ready: true, aggr: rand(.8, 1.3) });
    AU.sfx('join'); this.seats(); this.renderLobby(); this.publish();
  },
  /* ----- game flow ----- */
  async start() {
    if (!this.players.length || this.busy) return;
    AU.init();
    const cfg = this.cfg();
    this.game = new FK.Game(cfg, this.players.map(p => ({ id: p.id, name: p.prof.n, kind: p.kind, loadout: p.prof.lo, aggr: p.aggr || 1 })));
    for (const p of this.players) if (p.kind === 'p' && this.remote[p.id]) this.seen[p.id] = (this.remote[p.id].pr.act && this.remote[p.id].pr.act.n) || 0;
    this.phase = 'play'; this.rewards = null; this.sel = []; this.busy = true;
    for (let i = 0; i < world.seats.length; i++) { await world.clearTurn(i); world.setCoins(i, 0); }
    UI.show('hud'); $('#guideDrop').classList.add('hid');
    this.renderAll(); this.publish();
    world.camMode('table', 0);
    const m = FK.MODES[this.set.mode];
    UI.banner('Let the dice fall!', `${cfg.rounds ? m.name : 'First to ' + fmt(cfg.target)} · ${FK.RULESETS[cfg.rules].name}`); AU.sfx('cheer');
    await wait(700);
    world.seats.forEach((s, i) => { const p = this.players[i]; p.img = world.portrait(i) || p.img; });
    this.renderSB();
    await wait(1300);
    this.busy = false;
    this.beginTurn();
  },
  beginTurn() {
    const g = this.game; this.sel = []; this.busy = false; this.token++;
    world.setActive(g.cur); world.camMode('table', g.cur);
    const P = g.player;
    const sub = g.final ? `Beat ${fmt(Math.max(...g.p.map(p => p.score)))} to win` : this.cfg().rounds ? `Round ${g.round} of ${this.cfg().rounds}` : `${fmt(P.score)} of ${fmt(g.cfg.target)}`;
    UI.banner(P.name, sub); AU.sfx('turn');
    this.renderAll(); this.publish();
    if (P.kind === 'b' || this.isAway(P)) this.botStep();
  },
  async botStep() {
    if (this.phase !== 'play' || this.busy || this.botRunning) return;
    const g = this.game, P = g.player, tok = this.token;
    if (!(P.kind === 'b' || this.isAway(P))) return;
    this.botRunning = true;
    try {
      await wait(rand(700, 1300));
      if (tok !== this.token || this.busy || this.phase !== 'play') return;
      const d = FK.botDecide(g, P.aggr || 1);
      if (d.sel.length) { for (let k = 1; k <= d.sel.length; k++) { this.sel = d.sel.slice(0, k); world.highlight(g.cur, this.sel); this.renderTray(); await wait(260); } this.publish(); await wait(450); }
      if (tok !== this.token) return;
      if (d.act === 'roll' && g.t.ph === 'roll') { world.startShake(g.cur); await wait(rand(500, 900)); }
      this.botRunning = false;
      await this.act(d.act, d.sel, d.act === 'roll' ? rand(.15, .9) : null);
      if (tok === this.token && this.phase === 'play' && !this.busy) this.botStep();
    } finally { this.botRunning = false; }
  },
  local() { return this.phase === 'play' && this.game && this.game.player.kind === 'l' && !this.busy; },
  async act(type, sel, power) {
    if (this.busy || this.phase !== 'play') return;
    const g = this.game, ci = g.cur, P = g.player;
    sel = (sel || []).filter((s, i, a) => Number.isInteger(s) && s >= 0 && s < 6 && a.indexOf(s) === i);
    if (type === 'roll') {
      if (!g.canRoll(sel)) { if (g.t.ph === 'choose') this.say(g.selPoints(sel) < 0 ? 'Every die you keep has to score' : 'Pick at least one scoring die first'); return; }
      this.busy = true;
      const pw = power == null || !Number.isFinite(+power) ? null : clamp(+power, 0, 1);
      const keep = g.t.ph === 'choose' ? sel.slice() : [];
      const res = g.roll(sel); this.sel = [];
      this.renderAll(); this.publish();
      if (keep.length) await world.keepDice(ci, keep);
      await world.discardLive(ci);
      if (res.hot) {
        UI.banner('Hot dice!', `${fmt(g.t.tp)} so far · all six again`); AU.sfx('hot');
        world.react(ci, 'cheer', 2.2); world.everyone('shock', ci, 1.4);
        await world.hotDice(ci); await wait(400);
      }
      if (pw != null && pw >= .85) { UI.toast(`${P.name} throws like thunder!`); world.everyone('shock', ci, .9); }
      await world.throwDice(ci, res.slots, res.values, pw);
      const out = g.settle();
      world.camMode('read');
      if (out === 'farkle') {
        world.farkleFlash(ci); AU.sfx('farkle');
        UI.banner('Farkle!', g.t.lost ? `${fmt(g.t.lost)} points lost` : 'Nothing scores', true);
        world.react(ci, 'sad', 3.4); world.everyone('happy', ci, 1.8);
        if (g.t.penalty) setTimeout(() => UI.toast(`${P.name}: three Farkles in a row, minus 1,000`), 900);
        this.renderAll(); this.publish();
        await wait(2700);
        await this.next();
      } else {
        const best = FK.options(g.live().map(d => d.v), g.cfg.rules)[0];
        if (best && best.pts >= 1000) { world.react(ci, 'cheer', 2); world.everyone('shock', ci, 1.4); AU.sfx('cheer'); }
        else if (best && best.pts >= 500) world.react(ci, 'happy', 1.8);
        this.busy = false; this.renderAll(); this.publish();
      }
      return;
    }
    if (type === 'bank') {
      const block = g.bankBlock(sel); if (block) { this.say(block); return; }
      this.busy = true;
      const ph = g.t.ph, b = g.bank(sel);
      if (ph === 'choose') await world.keepDice(ci, sel);
      world.bankGlow(ci); AU.sfx('bank');
      UI.banner('+' + fmt(b.total), `${P.name} banks`);
      world.react(ci, 'happy', 2.4); world.setCoins(ci, P.score, true); world.camMode('face', ci);
      this.renderAll(); this.publish();
      await wait(1800);
      if (b.event === 'final') { UI.banner('Final round!', `${P.name} reached ${fmt(g.cfg.target)}. One last turn each`); AU.sfx('final'); world.everyone('shock', ci, 2); await wait(2400); }
      if (g.over) { await world.clearTurn(ci); this.finish(); return; }
      await this.next();
    }
  },
  async next() {
    const g = this.game, prev = g.cur;
    await world.clearTurn(prev);
    const r = g.endTurn();
    if (r === 'over') return this.finish();
    this.beginTurn();
  },
  say(msg) { UI.toast(msg); this.hint = msg; this.renderTray(); setTimeout(() => { if (this.hint === msg) { this.hint = null; this.renderTray(); } }, 2600); },
  finish() {
    const g = this.game; this.phase = 'over'; this.busy = false; this.gid = uid();
    this.rewards = FK.rewards(g);
    const all = store.get('locals', {});
    g.p.forEach(p => { if (p.kind !== 'l') return; const pl = this.players.find(x => x.id === p.id); const key = pl.prof.n.toLowerCase(); const pr = all[key] || Object.assign(FK.newProfile(pl.prof.n), pl.prof); const rw = this.rewards[p.id]; pr.gold = (pr.gold || 0) + rw.gold; if (rw.item) { pr.inv = pr.inv || {}; pr.inv[rw.item] = (pr.inv[rw.item] || 0) + 1; } pr.games = (pr.games || 0) + 1; if (rw.win) pr.wins = (pr.wins || 0) + 1; all[key] = pr; });
    store.set('locals', all);
    world.setActive(-1); world.celebrate(g.winners); AU.sfx('win');
    const names = g.winners.map(i => g.p[i].name);
    UI.banner(names.length > 1 ? 'A tie!' : `${names[0]} wins!`, names.length > 1 ? names.join(' & ') : `${fmt(g.p[g.winners[0]].score)} points`);
    this.renderAll(); this.publish();
    setTimeout(() => { if (this.phase === 'over') this.showResults(); }, 2600);
  },
  showResults() {
    const g = this.game;
    const order = g.p.map((p, i) => ({ p, i })).sort((a, b) => b.p.score - a.p.score);
    $('#rsTitle').textContent = g.winners.length > 1 ? 'Shared victory' : `${g.p[g.winners[0]].name} wins`;
    $('#rsList').innerHTML = order.map(({ p, i }, k) => { const rw = this.rewards[p.id] || {}; const pl = this.players[i];
      return `<div class="rsr${g.winners.includes(i) ? ' w' : ''}"><span class="pos">${k + 1}</span>${avatarHTML({ img: pl && pl.img, n: p.name, col: diceCol(pl || {}) })}<div><b>${esc(p.name)}</b><small>${p.kind === 'b' ? 'Rival' : `+${rw.gold || 0} gold${rw.item ? ' · ' + esc(CATALOG[rw.item].name) : ''}`}${p.fk ? ` · ${p.fk} Farkle${p.fk > 1 ? 's' : ''}` : ''}</small></div><span class="sc">${fmt(p.score)}</span></div>`; }).join('');
    UI.show('results', ['hud']); $('#tray').classList.add('hid');
  },
  async again() {
    $('#tray').classList.remove('hid');
    this.start();
  },
  toLobby() {
    this.phase = 'lobby'; this.game = null; this.busy = false; this.token++;
    $('#tray').classList.remove('hid');
    world.setActive(-1); world.camMode('lobby');
    world.seats.forEach((s, i) => { world.clearTurn(i); world.setCoins(i, 0); });
    UI.show('lobby'); this.syncLobby(); this.renderLobby(); this.publish();
  },
  /* ----- HUD ----- */
  renderAll() { this.renderSB(); this.renderTray(); this.tags(); this.renderGoal(); },
  renderGoal() {
    const g = this.game; if (!g) return; const c = g.cfg, el = $('#goal');
    el.classList.toggle('final', !!g.final);
    el.textContent = g.final ? `Final round · beat ${fmt(Math.max(...g.p.map(p => p.score)))}` : c.rounds ? `Round ${Math.min(g.round, c.rounds)} of ${c.rounds} · ${FK.RULESETS[c.rules].short} rules` : `First to ${fmt(c.target)} · ${FK.RULESETS[c.rules].short} rules`;
  },
  renderSB() {
    const g = this.game; if (!g) return; const c = g.cfg;
    const lead = Math.max(...g.p.map(p => p.score));
    $('#sb').innerHTML = `<h4><span>Score sheet</span><span>${c.rounds ? 'Round ' + Math.min(g.round, c.rounds) : fmt(c.target)}</span></h4>` + g.p.map((p, i) => {
      const pl = this.players[i] || {}; const away = this.isAway(p);
      const meta = [p.kind === 'b' ? 'Rival' : p.kind === 'l' ? 'This screen' : away ? 'Away · auto-playing' : 'Phone', p.farkles && c.threeFarkle ? '✗'.repeat(p.farkles) : '', g.final && !g.final.left.includes(i) && g.final.by !== i ? 'done' : ''].filter(Boolean).join(' · ');
      const pct = c.rounds ? (lead ? p.score / lead : 0) : clamp(p.score / c.target, 0, 1);
      return `<div class="sbr${i === g.cur && !g.over ? ' on' : ''}">${avatarHTML({ img: pl.img, n: p.name, col: diceCol(pl) })}<div><div class="nm">${esc(p.name)}</div><div class="meta">${esc(meta)}</div></div><div class="sc">${fmt(p.score)}</div><div class="pb"><i style="width:${(Math.max(0, pct) * 100).toFixed(1)}%"></i></div></div>`;
    }).join('');
  },
  renderTray() {
    const g = this.game; if (!g || this.phase !== 'play') { $('#trAct').innerHTML = ''; return; }
    const P = g.player, t = g.t, pl = this.players[g.cur] || { prof: {} }, local = P.kind === 'l';
    $('#trName').textContent = P.name + (P.kind === 'b' ? ' (rival)' : this.isAway(P) ? ' (away)' : '');
    const selPts = t.ph === 'choose' ? g.selPoints(this.sel) : 0;
    const showSel = t.ph === 'choose' && this.sel.length;
    $('#trStats').innerHTML = `Turn <b>${fmt(t.tp)}</b>${showSel ? ` · Picked <b>${selPts < 0 ? '—' : fmt(selPts)}</b>` : ''} · Score <b>${fmt(P.score)}</b>`;
    const dice = t.dice.filter(d => d.live || d.kept).map(d => ({ s: d.s, v: t.ph === 'rolling' && d.live ? 0 : d.v, type: P.loadout ? P.loadout[d.s] : 'std', sel: this.sel.includes(d.s), kept: d.kept }));
    $('#trDice').innerHTML = t.ph === 'rolling' ? '' : diceButtons(dice, { dc: pl.prof.dc, pc: pl.prof.pc, disabled: !local || t.ph !== 'choose', size: SMALL() ? 44 : 56 });
    const n = t.dice.filter(d => !d.kept).length - (t.ph === 'choose' ? this.sel.length : 0);
    const nextN = n === 0 ? 6 : n;
    let hint = '';
    if (this.hint) hint = this.hint;
    else if (t.ph === 'rolling') hint = 'Rolling…';
    else if (t.ph === 'farkle') hint = 'Farkle! The turn is lost.';
    else if (t.ph === 'banked') hint = `Banked ${fmt(t.banked || 0)}.`;
    else if (!local) hint = P.kind === 'b' ? `${P.name} is thinking…` : this.isAway(P) ? `${P.name} stepped away, the house plays for them` : t.ph === 'roll' ? `${P.name}: shake the cup on your phone` : `${P.name} is choosing on their phone`;
    else if (t.ph === 'roll') hint = t.tp ? 'Hot dice! Roll all six again, or bank what you have.' : 'Click Roll, or press Space.';
    else if (t.ph === 'choose') hint = selPts < 0 ? 'That pick has a die that does not score.' : `Pick scoring dice, then roll ${nextN} or bank. Farkle risk with ${nextN}: ${Math.round(FK.farkleChance(nextN, g.cfg.rules) * 100)}%.`;
    $('#trHint').textContent = hint;
    let act = '';
    if (local && t.ph === 'roll') act = `<button class="btn primary" data-a="roll">Roll ${t.dice.filter(d => !d.kept).length} dice</button>` + (t.tp > 0 ? `<button class="btn gold" data-a="bank">Bank ${fmt(t.tp)}</button>` : '');
    if (local && t.ph === 'choose') { const ok = selPts > 0; const blk = g.bankBlock(this.sel); act = `<button class="btn primary" data-a="roll" ${ok ? '' : 'disabled'}>Roll ${nextN}${n === 0 ? ' (hot!)' : ''}</button><button class="btn gold" data-a="bank" ${!blk ? '' : 'disabled'}>Bank ${ok ? fmt(t.tp + selPts) : ''}</button><button class="btn ghost sm" data-a="best">Best pick</button>`; }
    $('#trAct').innerHTML = act;
  },
  toggleSel(slot) {
    const g = this.game; if (!this.local() || g.t.ph !== 'choose' || !g.t.dice[slot] || !g.t.dice[slot].live) return;
    this.sel = this.sel.includes(slot) ? this.sel.filter(s => s !== slot) : this.sel.concat(slot);
    world.highlight(g.cur, this.sel); this.renderTray(); this.publishSoon();
  },
  bestPick() {
    const g = this.game; const live = g.live(); const o = FK.options(live.map(d => d.v), g.cfg.rules)[0]; if (!o) return;
    this.sel = o.idx.map(i => live[i].s); world.highlight(g.cur, this.sel); this.renderTray(); this.publishSoon();
  },
  syncPlay() {
    const g = this.game; if (!g) return;
    for (const cid in this.remote) {
      const R = this.remote[cid]; if (R.gone) continue;
      const pr = R.pr, gi = g.p.findIndex(x => x.id === cid); if (gi < 0) continue;
      const a = pr.act;
      if (a && typeof a.n === 'number' && a.n > (this.seen[cid] || 0)) {
        this.seen[cid] = a.n; this.publishSoon();
        if (gi === g.cur && (a.t === 'roll' || a.t === 'bank')) { this.act(a.t, Array.isArray(a.s) ? a.s.slice(0, 6) : [], a.p); continue; }
      }
      if (gi === g.cur && !this.busy) {
        if (g.t.ph === 'choose') { const sel = (Array.isArray(pr.sel) ? pr.sel : []).filter((s, i, ar) => Number.isInteger(s) && g.t.dice[s] && g.t.dice[s].live && ar.indexOf(s) === i); if (!same(sel, this.sel)) { this.sel = sel; world.highlight(g.cur, sel); this.renderTray(); this.publishSoon(); } }
        if (g.t.ph === 'roll') { if (pr.shk) world.startShake(g.cur, Number.isFinite(+pr.pw) && pr.pw != null ? clamp(+pr.pw, 0, 1) : undefined); else world.stopShake(g.cur); }
      }
    }
    this.renderSB();
  },
  /* ----- publish state to phones ----- */
  state() {
    const S = { ph: this.phase, v: ++this.ver, ack: {} };
    for (const cid in this.seen) if (this.remote[cid]) S.ack[cid] = this.seen[cid];
    const c = this.cfg(); S.set = { loc: this.set.loc, ru: c.rules, tg: c.target, rd: c.rounds, ld: c.allowLoaded ? 1 : 0, mo: this.set.mode };
    if (this.phase === 'lobby' || !this.game) { S.pl = this.players.map(p => ({ c: p.id, n: p.prof.n, k: p.kind, r: p.ready ? 1 : 0, dc: p.prof.dc })); return S; }
    const g = this.game, t = g.t;
    S.pl = g.p.map((p, i) => ({ c: p.id, n: p.name, k: p.kind, s: p.score, f: p.farkles, dc: (this.players[i] || { prof: {} }).prof.dc, pc: (this.players[i] || { prof: {} }).prof.pc, a: this.isAway(p) ? 1 : 0 }));
    S.tu = { i: g.cur, ph: t.ph, d: t.dice.map(d => d.live ? (t.ph === 'rolling' ? 9 : d.v) : d.kept ? -d.v : 0), tp: t.tp, sel: this.sel, b: this.busy ? 1 : 0, lo: g.player.loadout, bk: t.banked || 0, ls: t.lost || 0 };
    S.rnd = g.round; S.fin = g.final ? 1 : 0;
    if (this.phase === 'over' && this.rewards) { S.res = { gid: this.gid, w: g.winners, rw: {} }; for (const id in this.rewards) { const r = this.rewards[id]; S.res.rw[id] = { g: r.gold, i: r.item || '' }; } }
    return S;
  },
  publish() { if (!this.r) return; clearTimeout(this._pt); this._pt = null; this.r.presence({ app: 'farkle', role: 'host', code: this.code, s: this.state() }).catch(e => console.warn('presence', e && e.code)); },
  publishSoon() { if (this._pt) return; this._pt = setTimeout(() => this.publish(), 90); },
};

/* ===================== PHONE ===================== */
const PH = {
  code: null, r: null, st: null, sel: [], ready: false, shk: false, act: null, pending: 0, cid: null, prof: null, img: null, hostSeen: 0, pw: 0, holdBtn: false, holdT0: 0, asked: false,
  mot: { on: false, seen: false, e: 0, act: false, t0: 0, q: 0, peak: 0, sum: 0, cnt: 0, last: null, h: null, push: 0, off: !!store.get('noshake', false) },
  load() {
    this.cid = store.get('cid', null); if (!this.cid) { this.cid = 'P' + uid(); store.set('cid', this.cid); }
    const p = store.get('profile', null); this.prof = p ? Object.assign(FK.newProfile(''), p) : FK.newProfile('');
    if (!FK.loadoutOk(this.prof.lo, this.prof.inv || {})) this.prof.lo = ['std', 'std', 'std', 'std', 'std', 'std'];
  },
  save() { store.set('profile', this.prof); },
  async join(code) {
    this.load(); AU.setPhone(true); this.enableMotion();
    $('#jMsg').textContent = 'Knocking on the tavern door…';
    const r = await NET.join(code);
    if (!r) { $('#jMsg').textContent = 'Cannot reach the table right now. Check the connection and the code, or play on the host screen.'; return false; }
    this.r = r; this.code = code; $('#joinscr').classList.remove('show');
    r.onPeers(ch => this.onPeers(ch), () => this.status('Connection lost', 'Reload the page to rejoin'));
    this.push();
    if (world) world.paused = true;
    this.editing = true;
    CZ.open(this.prof, 'phone', (pr, img) => this.doneEdit(pr, img), () => { this.save(); this.pushSoon(); });
    setTimeout(() => { if (!this.host) UI.toast(`Can't see table ${code} yet. Check the code on the big screen.`); }, 9000);
    return true;
  },
  doneEdit(pr, img) {
    this.editing = false;
    if (!pr) { if (this.st && this.st.ph !== 'lobby') { this.render(); UI.show('pad'); return; } location.hash = ''; location.reload(); return; }
    this.prof = pr; this.save(); this.ready = true; if (img) this.img = img;
    this.push(); UI.show('pad'); this.render();
  },
  presence() {
    const p = this.prof;
    return { app: 'farkle', role: 'player', code: this.code, cid: this.cid, prof: { n: p.n, look: p.look, dc: p.dc, pc: p.pc, cc: p.cc, cs: p.cs, lo: p.lo }, rdy: this.ready, sel: this.sel, shk: this.shk, pw: this.shk ? +(this.pw || 0).toFixed(2) : 0, act: this.act };
  },
  push() { if (this.r) this.r.presence(this.presence()).catch(() => { }); },
  pushSoon() { clearTimeout(this._t); this._t = setTimeout(() => this.push(), 120); },
  onPeers(ch) {
    const h = ch.peers.find(p => p.presence && p.presence.app === 'farkle' && p.presence.role === 'host' && p.presence.code === this.code);
    this.host = h || null;
    if (!h) { if (!this.editing) this.status('Waiting for the table', 'The host screen seems to be closed.'); return; }
    const st = h.presence.s; if (!st || st.v === this.hostSeen) return;
    const prev = this.st; this.st = st; this.hostSeen = st.v;
    if (this.pending && st.ack && st.ack[this.cid] >= this.pending) this.pending = 0;
    const tu = st.tu, ptu = prev && prev.tu;
    if (tu && (!ptu || ptu.i !== tu.i || ptu.ph !== tu.ph) && this.sel.length) { this.sel = []; this.pushSoon(); }
    if (tu && ptu && tu.i === this.me() && ptu.i !== tu.i) { AU.sfx('turn'); try { navigator.vibrate && navigator.vibrate([60, 40, 60]); } catch (e) { } }
    if (tu && ptu && tu.ph === 'farkle' && ptu.ph !== 'farkle' && tu.i === this.me()) AU.sfx('boo');
    if (st.ph === 'over') this.reward();
    if (!this.editing) this.render();
  },
  me() { return this.st && this.st.pl ? this.st.pl.findIndex(p => p.c === this.cid) : -1; },
  status(big, sub) { $('#pdStatus').innerHTML = `<div class="big">${esc(big)}</div>${sub ? `<div class="sub">${esc(sub)}</div>` : ''}`; },
  send(t, s, p) { this.act = { n: Date.now(), t, s: s || [], p }; this.pending = this.act.n; this.shk = false; this.sel = []; this.push(); this.render(); setTimeout(() => { if (this.pending === this.act.n) { this.pending = 0; this.render(); } }, 4000); },
  reward() {
    const res = this.st.res; if (!res || !res.gid || res.gid === this.prof.lastGid) return;
    const rw = res.rw && res.rw[this.cid]; if (!rw) return;
    this.prof.lastGid = res.gid; this.prof.gold = (this.prof.gold || 0) + (+rw.g || 0); this.prof.games = (this.prof.games || 0) + 1;
    if (rw.i && CATALOG[rw.i]) { this.prof.inv = this.prof.inv || {}; this.prof.inv[rw.i] = (this.prof.inv[rw.i] || 0) + 1; this.prof.wins = (this.prof.wins || 0) + 1; this.chest = { item: rw.i, open: false }; }
    this.gained = +rw.g || 0; this.save();
  },
  render() {
    if (this.shk && $('#cupBtn')) return; // don't rebuild the cup while it is being held
    UI.show('pad');
    const p = this.prof, st = this.st;
    $('#pdName').textContent = p.n || 'You';
    $('#pdGold').textContent = `${p.gold || 0} gold`;
    const av = $('#pdAv'); if (this.img) { av.style.backgroundImage = `url("${this.img}")`; av.textContent = ''; } else { av.style.background = PAL.dice[p.dc]; av.textContent = (p.n || '?')[0]; }
    const main = $('#pdMain'), act = $('#pdAct');
    $('#pdEdit').disabled = !!(st && st.ph === 'play');
    if (!st) { this.status('Finding the table…', `Code ${this.code}`); main.innerHTML = ''; act.innerHTML = ''; $('#pdSub').textContent = ''; return; }
    const me = this.me(), set = st.set || {};
    $('#pdSub').textContent = `${LOCS[set.loc] ? LOCS[set.loc].name : 'Tavern'} · ${set.rd ? set.rd + ' rounds' : 'first to ' + fmt(set.tg || 0)}`;
    if (st.ph === 'lobby') {
      this.status(me >= 0 ? "You're at the table!" : 'Almost there…', me >= 0 ? 'Waiting for the host to start the game.' : 'The host will see you in a moment.');
      main.innerHTML = `<div class="parch mini-sb">${(st.pl || []).map(x => `<div class="grow" style="grid-template-columns:1fr auto;color:var(--ink)"><span>${esc(x.n)}${x.c === this.cid ? ' (you)' : ''}</span><b style="color:#5a1412">${x.k === 'b' ? 'Rival' : x.r ? 'Ready' : '…'}</b></div>`).join('')}</div>`;
      act.innerHTML = `<button class="btn wide" data-p="edit">Change character or dice</button>`;
      return;
    }
    const tu = st.tu, cur = st.pl[tu.i] || {}, mine = tu.i === me;
    if (st.ph === 'over') {
      const w = (st.res && st.res.w) || []; const iw = w.includes(me);
      this.status(iw ? 'You won!' : `${w.map(i => st.pl[i] && st.pl[i].n).join(' & ')} won`, `You scored ${fmt((st.pl[me] || {}).s || 0)}${this.gained ? ` · +${this.gained} gold` : ''}`);
      if (this.chest) {
        const c = this.chest, it = CATALOG[c.item];
        main.innerHTML = c.open ? `<div class="reward">${dieSVG(it.w ? 1 : 5, c.item, p.dc, p.pc, 120)}<h2 style="margin-top:10px">${esc(it.name)}</h2><p class="rar" style="color:${RARITY[it.rarity].col}">${it.rarity}${it.w ? ' · loaded' : ''}</p><p class="muted">${esc(it.desc)}</p></div>`
          : `<button class="chest" data-p="chest" aria-label="Open your reward chest"><svg viewBox="0 0 180 150" width="180" height="150"><rect x="20" y="62" width="140" height="78" rx="8" fill="#6b3f1d" stroke="#2a160a" stroke-width="4"/><rect x="20" y="92" width="140" height="10" fill="#d6a63f"/><rect x="80" y="84" width="20" height="26" rx="4" fill="#f2cf74" stroke="#7a5414" stroke-width="3"/><g class="lid"><path d="M20 66 Q90 10 160 66 Z" fill="#7d4a22" stroke="#2a160a" stroke-width="4"/><path d="M30 62 Q90 22 150 62" fill="none" stroke="#d6a63f" stroke-width="6"/></g></svg><div class="muted">Tap to open your reward</div></button>`;
      } else main.innerHTML = `<div class="parch mini-sb">${[...st.pl].sort((a, b) => b.s - a.s).map(x => `<div class="grow" style="grid-template-columns:1fr auto;color:var(--ink)"><span>${esc(x.n)}</span><b style="color:#5a1412">${fmt(x.s)}</b></div>`).join('')}</div>`;
      act.innerHTML = `<button class="btn wide" data-p="edit">Visit the dice merchant</button>`;
      return;
    }
    const n = tu.d.filter(v => v > 0 && v < 9).length, keptN = tu.d.filter(v => v < 0).length;
    const dice = tu.d.map((v, s) => ({ s, v: Math.abs(v), type: tu.lo ? tu.lo[s] : 'std', kept: v < 0, sel: (mine ? this.sel : tu.sel || []).includes(s) })).filter(d => d.v && d.v < 9);
    const live = dice.filter(d => !d.kept), kept = dice.filter(d => d.kept);
    const dc = mine ? p.dc : cur.dc || 0, pc = mine ? p.pc : cur.pc || 0;
    const selVals = this.sel.map(s => tu.d[s]).filter(v => v > 0 && v < 9);
    const selPts = selVals.length === this.sel.length ? FK.score(selVals, set.ru || 'kingdom') : -1;
    const busy = this.pending || tu.b;
    if (mine) {
      if (tu.ph === 'roll') {
        this.status(tu.tp ? 'Hot dice!' : 'Your turn!', tu.tp ? `${fmt(tu.tp)} so far. Roll all six or bank it.` : this.needsPerm() ? 'Tap the cup once to allow shaking. Hold it to shake.' : this.hasMotion() ? 'Shake your phone! Stop to throw.' : 'Hold the cup to shake. Let go to throw.');
        main.innerHTML = `<div class="cupbtn${this.shk ? ' shaking' : ''}" id="cupBtn" role="button" aria-label="Hold to shake, release to roll"><svg viewBox="0 0 120 140" width="58%"><defs><linearGradient id="cg" x1="0" x2="1"><stop offset="0" stop-color="#3a2212"/><stop offset=".45" stop-color="${PAL.cup[p.cc]}"/><stop offset="1" stop-color="#24150a"/></linearGradient></defs><path d="M22 20 L98 20 L90 128 Q60 136 30 128 Z" fill="url(#cg)" stroke="#d6a63f" stroke-width="4"/><ellipse cx="60" cy="20" rx="38" ry="9" fill="#120a05" stroke="#d6a63f" stroke-width="4"/><path d="M27 52 L93 52" stroke="#d6a63f" stroke-width="3" opacity=".6"/></svg></div><div class="pwbar"><i id="pwFill"></i></div><div class="pwtier" id="pwTier"></div><div class="muted">${6 - keptN} dice in the cup${window.DeviceMotionEvent ? ` · <a href="#" id="motBtn" style="color:inherit">${this.mot.off ? 'Turn shake sensor on' : 'Hold the cup instead'}</a>` : ''}</div>`;
        act.innerHTML = tu.tp ? `<button class="btn gold wide" data-p="bank" ${busy ? 'disabled' : ''}>Bank ${fmt(tu.tp)}</button>` : '';
        this.bindCup(busy);
      } else if (tu.ph === 'rolling') {
        this.status('Rolling…', 'Watch the big screen!');
        main.innerHTML = `<div class="pd-kept">${diceButtons(kept, { dc, pc, disabled: true, size: 40 })}</div>`; act.innerHTML = '';
      } else if (tu.ph === 'choose') {
        const remain = 6 - keptN - this.sel.length, nextN = remain === 0 ? 6 : remain;
        this.status('Pick your scorers', selPts < 0 ? 'One of those dice does not score.' : `Farkle risk with ${nextN} dice: ${Math.round(FK.farkleChance(nextN, set.ru || 'kingdom') * 100)}%`);
        main.innerHTML = `<div class="pd-dice">${diceButtons(live, { dc, pc, disabled: busy, size: 96 })}</div>${kept.length ? `<div class="pd-kept">${diceButtons(kept, { dc, pc, disabled: true, size: 36 })}</div>` : ''}
<div class="pd-nums"><div><small>Turn</small><b>${fmt(tu.tp)}</b></div><div><small>Picked</small><b>${selPts > 0 ? fmt(selPts) : '—'}</b></div><div><small>If banked</small><b>${selPts > 0 ? fmt(tu.tp + selPts) : '—'}</b></div></div>
<button class="btn ghost sm" data-p="best" ${busy ? 'disabled' : ''}>Best pick</button>`;
        act.innerHTML = `<button class="btn primary" data-p="roll" ${busy || selPts <= 0 ? 'disabled' : ''}>Roll ${nextN}${remain === 0 ? ' (hot!)' : ''}</button><button class="btn gold" data-p="bank" ${busy || selPts <= 0 ? 'disabled' : ''}>Bank ${selPts > 0 ? fmt(tu.tp + selPts) : ''}</button>`;
      } else if (tu.ph === 'farkle') { this.status('Farkle!', tu.ls ? `${fmt(tu.ls)} points slipped away` : 'Nothing scored this time'); main.innerHTML = `<div class="pd-dice">${diceButtons(live, { dc, pc, disabled: true, size: 80 })}</div>`; act.innerHTML = ''; }
      else if (tu.ph === 'banked') { this.status(`+${fmt(tu.bk)}`, 'Banked! Nicely done.'); main.innerHTML = ''; act.innerHTML = ''; AU.sfx('coins', 5); }
      return;
    }
    const who = cur.n || 'Someone';
    const what = { roll: cur.k === 'p' ? 'is shaking the cup' : 'is about to roll', rolling: 'is rolling', choose: 'is picking dice', farkle: 'Farkled!', banked: `banked ${fmt(tu.bk)}` }[tu.ph] || '';
    this.status(`${who}'s turn`, `${who} ${what}`);
    main.innerHTML = `${live.length ? `<div class="pd-dice" style="width:min(300px,100%)">${diceButtons(live, { dc, pc, disabled: true, size: 72 })}</div>` : ''}<div class="parch mini-sb">${st.pl.map((x, i) => `<div class="grow" style="grid-template-columns:1fr auto;color:var(--ink)${i === tu.i ? ';font-weight:700' : ''}"><span>${i === tu.i ? '▶ ' : ''}${esc(x.n)}${x.c === this.cid ? ' (you)' : ''}</span><b style="color:#5a1412">${fmt(x.s)}</b></div>`).join('')}</div>`;
    act.innerHTML = '';
  },
  needsPerm() { const D = window.DeviceMotionEvent; return !!D && typeof D.requestPermission === 'function' && !this.mot.on && !this.mot.off; },
  hasMotion() { return !!window.DeviceMotionEvent && !this.mot.off; },
  async enableMotion() {
    const D = window.DeviceMotionEvent, m = this.mot; if (!D || m.off || m.on) return m.on;
    if (typeof D.requestPermission === 'function') { if (this.asked) return false; this.asked = true; try { if ((await D.requestPermission()) !== 'granted') return false; } catch (e) { this.asked = false; return false; } }
    if (!m.h) { m.h = e => this.onMotion(e); addEventListener('devicemotion', m.h); }
    m.on = true; return true;
  },
  tier(p) { return p < .3 ? 'Gentle' : p < .6 ? 'Rowdy' : p < .85 ? 'Fierce' : 'THUNDEROUS'; },
  meter(p) { const f = $('#pwFill'); if (f) f.style.width = Math.round(p * 100) + '%'; const t = $('#pwTier'); if (t) t.textContent = p > .02 ? this.tier(p) : ''; },
  onMotion(e) {
    const m = this.mot, a = e.accelerationIncludingGravity; if (!a || a.x == null || m.off) return;
    m.seen = true; const t = performance.now(), L = m.last; m.last = [a.x, a.y, a.z]; if (!L) return;
    m.e = m.e * .88 + Math.hypot(a.x - L[0], a.y - L[1], a.z - L[2]) * .12;
    const armed = !!$('#cupBtn') && !this.pending && !this.holdBtn && this.st && this.st.tu && this.st.tu.i === this.me();
    if (!armed) { if (m.act) this.cancelShake(); return; }
    const pw = clamp(m.e / 9, 0, 1);
    if (m.e > 1.7) {
      m.q = t;
      if (!m.act) { m.act = true; m.t0 = t; m.peak = 0; m.sum = 0; m.cnt = 0; this.shk = true; $('#cupBtn').classList.add('shaking'); this.rt = setInterval(() => AU.sfx('rattle'), 110); }
      m.peak = Math.max(m.peak, pw); m.sum += pw; m.cnt++; this.pw = pw; this.meter(pw);
      if (t - m.push > 130) { m.push = t; this.push(); try { navigator.vibrate && navigator.vibrate(12); } catch (x) { } }
    } else if (m.act && t - m.q > 650) { if (m.q - m.t0 > 450) this.endShake(); else this.cancelShake(); }
  },
  cancelShake() { clearInterval(this.rt); this.mot.act = false; this.holdBtn = false; this.shk = false; const b = $('#cupBtn'); if (b) b.classList.remove('shaking'); this.meter(0); this.push(); },
  endShake() {
    if (!this.shk) return; clearInterval(this.rt); const m = this.mot;
    const p = m.act ? clamp(m.peak * .6 + (m.cnt ? m.sum / m.cnt : 0) * .4, 0, 1) : clamp(.15 + (performance.now() - this.holdT0) / 2600, .15, .95);
    m.act = false; this.holdBtn = false;
    const b = $('#cupBtn'); if (b) b.classList.remove('shaking');
    this.send('roll', [], +p.toFixed(2)); AU.sfx('throw'); this.meter(0);
  },
  bindCup(busy) {
    const b = $('#cupBtn'); if (!b) return;
    const startShake = e => {
      if (busy || this.pending) return; e.preventDefault(); AU.init(); if (this.needsPerm()) this.enableMotion();
      if (this.mot.act) return;
      this.shk = true; this.holdBtn = true; this.holdT0 = performance.now(); b.classList.add('shaking'); this.push();
      this.rt = setInterval(() => { AU.sfx('rattle'); this.pw = clamp(.15 + (performance.now() - this.holdT0) / 2600, .15, .95); this.meter(this.pw); this.push(); }, 110);
      try { navigator.vibrate && navigator.vibrate(30); } catch (x) { }
    };
    const end = () => { if (PH.holdBtn) PH.endShake(); };
    b.addEventListener('pointerdown', startShake); b.addEventListener('pointerup', end); b.addEventListener('pointercancel', end);
    b.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (!this.shk) startShake(e); setTimeout(() => end(e), 500); } });
    b.tabIndex = 0;
    const mb = $('#motBtn'); if (mb) mb.onclick = e => { e.preventDefault(); this.mot.off = !this.mot.off; store.set('noshake', this.mot.off); if (!this.mot.off) this.enableMotion(); this.render(); };
  },
};
addEventListener('pointerup', () => { if (PH.shk && PH.holdBtn) PH.endShake(); });
addEventListener('pointercancel', () => { if (PH.shk && PH.holdBtn) PH.endShake(); });
$('#pdMain').addEventListener('click', e => {
  const st = PH.st; if (!st) return;
  const d = e.target.closest('.die');
  if (d && !d.disabled && st.tu && st.tu.ph === 'choose' && st.tu.i === PH.me()) { const s = +d.dataset.slot; PH.sel = PH.sel.includes(s) ? PH.sel.filter(x => x !== s) : PH.sel.concat(s); AU.sfx('tick'); PH.push(); PH.render(); return; }
  const b = e.target.closest('[data-p]'); if (!b) return;
  if (b.dataset.p === 'best') { const live = st.tu.d.map((v, s) => ({ v, s })).filter(x => x.v > 0 && x.v < 9); const o = FK.options(live.map(x => x.v), st.set.ru || 'kingdom')[0]; if (o) { PH.sel = o.idx.map(i => live[i].s); PH.push(); PH.render(); } }
  if (b.dataset.p === 'chest') { PH.chest.open = true; AU.init(); AU.sfx('chest'); PH.render(); }
});
$('#pdAct').addEventListener('click', e => {
  const b = e.target.closest('[data-p]'); if (!b || b.disabled) return; AU.init();
  if (b.dataset.p === 'roll') { PH.send('roll', PH.sel.slice()); AU.sfx('throw'); }
  if (b.dataset.p === 'bank') { PH.send('bank', PH.sel.slice()); AU.sfx('coins', 4); }
  if (b.dataset.p === 'edit') $('#pdEdit').click();
});
$('#pdEdit').onclick = () => { if (PH.st && PH.st.ph === 'play') return; PH.ready = false; PH.push(); PH.editing = true; CZ.open(PH.prof, 'edit', (pr, img) => PH.doneEdit(pr || PH.prof, img), () => { PH.save(); PH.pushSoon(); }); };
$('#pdGuide').onclick = () => UI.sheet('What scores', guideHTML((PH.st && PH.st.set && PH.st.set.ru) || 'kingdom'));

/* ===================== HOST UI WIRING ===================== */
$('#locs').addEventListener('click', e => { const b = e.target.closest('[data-loc]'); if (!b) return; HOST.set.loc = b.dataset.loc; AU.sfx('ui'); HOST.renderSettings(); if (!world.locs[HOST.set.loc]) UI.toast(`Travelling to ${LOCS[HOST.set.loc].name}…`); loadingPlace(() => world.setLocation(HOST.set.loc)); });
$('#modes').addEventListener('click', e => { const b = e.target.closest('[data-mode]'); if (!b) return; HOST.set.mode = b.dataset.mode; AU.sfx('ui'); HOST.renderSettings(); });
$('#rules').addEventListener('click', e => { const b = e.target.closest('[data-rules]'); if (!b) return; HOST.set.rules = b.dataset.rules; AU.sfx('ui'); HOST.renderSettings(); });
$('#toggles').addEventListener('click', e => { const b = e.target.closest('[data-tog]'); if (!b) return; HOST.set[b.dataset.tog] = !HOST.set[b.dataset.tog]; AU.sfx('tick'); HOST.renderSettings(); });
$('#toggles').addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && e.target.dataset.tog) { e.preventDefault(); e.target.click(); } });
$('#tgtIn').addEventListener('change', () => { HOST.set.target = clamp(Math.round((parseInt($('#tgtIn').value, 10) || 3000) / 50) * 50, 500, 50000); HOST.renderSettings(); });
$('#lbPlayers').addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; HOST.players = HOST.players.filter(p => p.id !== b.dataset.rm); HOST.seats(); HOST.renderLobby(); HOST.publish(); });
$('#bAddLocal').onclick = () => { AU.init(); HOST.addLocal(); };
$('#bAddBot').onclick = () => { AU.init(); HOST.addBot(); };
$('#bStart').onclick = () => HOST.start();
$('#lbGuide').onclick = () => UI.sheet('What scores', guideHTML(HOST.set.rules));
$('#hGuide').onclick = () => { const d = $('#guideDrop'), open = d.classList.contains('hid'); d.innerHTML = guideHTML(HOST.game ? HOST.game.cfg.rules : HOST.set.rules, true); d.classList.toggle('hid', !open); $('#hGuide').setAttribute('aria-expanded', open); };
$('#hSound').onclick = () => openMusic();
$('#hMenu').onclick = () => UI.sheet('Menu', `<div style="display:grid;gap:10px"><button class="btn" data-m="resume">Keep playing</button><button class="btn" data-m="how">How to play</button><button class="btn" data-m="sound">Music &amp; graphics</button><button class="btn primary" data-m="lobby">End game, back to lobby</button></div>`, b => b.onclick = e => {
  const m = e.target.closest('[data-m]'); if (!m) return; const k = m.dataset.m; UI.closeSheet();
  if (k === 'how') UI.sheet('How to play', howHTML()); if (k === 'sound') openMusic(); if (k === 'lobby') HOST.toLobby();
});
$('#trAct').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled || !HOST.local()) return; AU.init(); const a = b.dataset.a; if (a === 'best') HOST.bestPick(); else HOST.act(a, HOST.sel.slice()); });
$('#trDice').addEventListener('click', e => { const d = e.target.closest('.die'); if (d && !d.disabled) HOST.toggleSel(+d.dataset.slot); });
const fullscreen = () => { try { const d = document; if (d.fullscreenElement) d.exitFullscreen(); else { const p = d.documentElement.requestFullscreen && d.documentElement.requestFullscreen(); if (p && p.catch) p.catch(() => UI.toast('Full screen is not allowed here. Use the viewer\'s own full-screen button.')); } } catch (e) { UI.toast('Full screen is not allowed here.'); } };
$('#hFull').onclick = fullscreen; $('#bFull').onclick = fullscreen;
$('#rsAgain').onclick = () => HOST.again();
$('#rsLobby').onclick = () => HOST.toLobby();
addEventListener('keydown', e => {
  if (!HOST.local() || $('#sheet').classList.contains('show') || e.target.tagName === 'INPUT') return;
  const g = HOST.game;
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); HOST.act('roll', HOST.sel.slice()); }
  else if (e.key === 'b' || e.key === 'B') HOST.act('bank', HOST.sel.slice());
  else if (/^[1-6]$/.test(e.key)) { const live = g.t.dice.filter(d => d.live); const d = live[+e.key - 1]; if (d) HOST.toggleSel(d.s); }
});

/* ===================== BOOT ===================== */
function progress(p, txt) { $('#lbar').style.width = (p * 100).toFixed(0) + '%'; if (txt) $('#ltxt').textContent = txt; }
async function loadingPlace(fn) { await wait(60); fn(); }
function decor() {
  const n = 4, picks = [...PRESETS].sort(() => Math.random() - .5).slice(0, n);
  world.setSeats(picks.map((p, i) => ({ key: 'npc' + i, look: p.look, cs: i % 4, cc: i, dc: i * 2 % 8, pc: 0, lo: ['std', 'std', 'std', 'std', 'std', 'std'] })));
  world.setTags(s => { s.tag.style.display = 'none'; });
  world.seats.forEach((s, i) => setTimeout(() => s.char.setMood(pick(['happy', 'idle', 'cheer']), 2), 1200 + i * 900));
}
function bindTitle() {
  $('#bHost').onclick = async () => { if (!world) return UI.toast('This device cannot show the 3D table. Try a laptop or TV browser.'); AU.init(); world.setTags(s => { s.tag.style.display = ''; }); HOST.open(); };
  $('#bJoin').onclick = () => { AU.init(); UI.show('joinscr'); setTimeout(() => $('#jCode').focus(), 50); };
  $('#bHow').onclick = () => UI.sheet('How to play', howHTML());
  $('#jBack').onclick = () => UI.show('title');
  const go = async () => { const c = $('#jCode').value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length !== 4) { $('#jMsg').textContent = 'The code has four letters.'; return; } $('#jGo').disabled = true; const ok = await PH.join(c); $('#jGo').disabled = false; if (ok) location.hash = 'join-' + c.toLowerCase(); };
  $('#jGo').onclick = go; $('#jCode').addEventListener('keydown', e => { if (e.key === 'Enter') go(); });
}
async function boot() {
  window.__booted = true;
  bindTitle();
  NET.get();
  const jm = /^#join-([a-z]{4})$/i.exec(location.hash || '');
  if (jm) { $('#loading').classList.remove('show'); UI.show('joinscr'); $('#jCode').value = jm[1].toUpperCase(); $('#jMsg').textContent = 'Tap Join table to sit down.'; return; }
  progress(.15, 'Lighting the candles…'); await wait(30);
  try { world = new World($('#gl')); } catch (e) { console.error(e); world = null; }
  if (!world) { progress(1); $('#loading').classList.remove('show'); UI.show('title'); UI.toast('3D is not available on this device, but you can join a table.'); return; }
  progress(.35, 'Carving the table…'); await wait(30);
  world.setLocation(store.get('settings', {}).loc || 'tavern');
  progress(.75, 'Seating the regulars…'); await wait(30);
  decor();
  world.camMode('title');
  $('#gl').addEventListener('pointerdown', e => { if (!HOST.local() || HOST.game.t.ph !== 'choose') return; const s = world.pick(e.clientX, e.clientY, HOST.game.cur); if (s >= 0) HOST.toggleSel(s); });
  progress(1, 'Welcome!'); await wait(250);
  $('#loading').classList.remove('show');
  UI.show('title');
}
boot().catch(e => { console.error(e); $('#loadErr').textContent = 'Something went wrong while setting up: ' + (e && e.message ? e.message : e); $('#loadErr').classList.remove('hid'); });
window.HOSTREF = HOST; window.PHREF = PH; Object.defineProperty(window, "WORLDREF", { get: () => world });
