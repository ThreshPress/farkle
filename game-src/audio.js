/* ===== Procedural audio: dice, coins, crowd, ambience and four medieval music tracks ===== */
(function (root) {
'use strict';
const AU = { ctx: null, vol: { music: .5, sfx: .85, amb: .4 }, track: 'jig', want: null, phone: false };
try { const v = JSON.parse(localStorage.getItem('farkle.audio') || 'null'); if (v) { Object.assign(AU.vol, v.vol || {}); if (v.track) AU.track = v.track; } } catch (e) { }
const save = () => { try { localStorage.setItem('farkle.audio', JSON.stringify({ vol: AU.vol, track: AU.track })); } catch (e) { } };
let ctx, master, musicG, sfxG, ambG, verb, verbIn, noiseBuf;
const now = () => ctx.currentTime;
const R = (a, b) => a + Math.random() * (b - a);

AU.init = function () {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
  const C = root.AudioContext || root.webkitAudioContext; if (!C) return false;
  try { ctx = AU.ctx = new C(); } catch (e) { return false; }
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 3; comp.attack.value = .004; comp.release.value = .2; comp.connect(ctx.destination);
  master = ctx.createGain(); master.gain.value = .9; master.connect(comp);
  musicG = g(AU.vol.music, master); sfxG = g(AU.vol.sfx, master); ambG = g(AU.vol.amb, master);
  // reverb
  verb = ctx.createConvolver(); verb.buffer = impulse(2.6, 2.4); const wet = g(.28, master); verb.connect(wet);
  verbIn = g(1, verb);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  if (ctx.state === 'suspended') ctx.resume();
  if (!AU.phone) { if (AU.want) AU.ambience(AU.want); AU.play(AU.track); }
  return true;
};
function g(v, to) { const n = ctx.createGain(); n.gain.value = v; if (to) n.connect(to); return n; }
function impulse(sec, decay) {
  const len = ctx.sampleRate * sec, b = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay); }
  return b;
}
function noise(t, dur, filt, f, q, vol, out, env = 'perc', f2) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const fl = ctx.createBiquadFilter(); fl.type = filt; fl.frequency.setValueAtTime(f, t); fl.Q.value = q;
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const a = ctx.createGain(); a.gain.setValueAtTime(0, t);
  if (env === 'perc') { a.gain.linearRampToValueAtTime(vol, t + .002); a.gain.exponentialRampToValueAtTime(.0005, t + dur); }
  else { a.gain.linearRampToValueAtTime(vol, t + dur * .3); a.gain.linearRampToValueAtTime(0, t + dur); }
  s.connect(fl); fl.connect(a); a.connect(out || sfxG);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
  return a;
}
function tone(t, freq, dur, vol, type = 'sine', out, f2, attack = .003) {
  const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + attack); a.gain.exponentialRampToValueAtTime(.0005, t + dur);
  o.connect(a); a.connect(out || sfxG); o.start(t); o.stop(t + dur + .05);
  return a;
}
const ok = () => ctx && ctx.state !== 'closed';

/* ---------- sound effects ---------- */
AU.dice = function (s, k, style) {
  if (!ok()) return; const t = now(), v = Math.min(1, Math.max(.06, (s - 2.5) / 22));
  if (k === 'f') { noise(t, .05, 'lowpass', 900, .7, v * .5); tone(t, 150, .07, v * .35, 'sine', null, 80); return; }
  if (k === 'w') { noise(t, .045, 'bandpass', 1500, 2.5, v * .6); tone(t, 480, .09, v * .3, 'triangle', null, 380); return; }
  const metal = style === 'metal', glass = style === 'glass' || style === 'jade', soft = style === 'bone' || style === 'wood';
  noise(t, .014, 'bandpass', soft ? 2200 : 3600, 1.6, v * .55);
  const base = soft ? 1700 : glass ? 4200 : metal ? 2900 : 2500, ring = metal ? .32 : glass ? .28 : .05;
  for (const m of metal ? [1, 1.42, 2.17] : glass ? [1, 1.53] : [1, 1.49]) tone(t, base * m * R(.97, 1.03), ring + .02, v * (metal || glass ? .09 : .12));
};
const FX = {
  rattle() { const t = now(); for (let i = 0; i < 4; i++) { const tt = t + i * R(.012, .025); noise(tt, .02, 'bandpass', R(1800, 3200), 2, .1); } noise(t, .08, 'lowpass', 500, .7, .06); },
  lift() { noise(now(), .18, 'bandpass', 500, 1.2, .1, null, 'swell', 1400); },
  throw() { const t = now(); noise(t, .3, 'bandpass', 400, 1, .22, null, 'swell', 2400); tone(t + .05, 120, .12, .2, 'sine', null, 70); },
  tick() { const t = now(); tone(t, 1300, .05, .12, 'triangle'); noise(t, .015, 'highpass', 3000, .7, .05); },
  keep() { const t = now(); for (let i = 0; i < 3; i++) { noise(t + i * .07, .02, 'bandpass', 2600, 2, .12); tone(t + i * .07, 2200, .04, .05); } },
  ui() { tone(now(), 880, .06, .06, 'triangle'); },
  join() { const t = now(); pluck(t, 67, .35); pluck(t + .12, 74, .35); pluck(t + .24, 79, .3); },
  turn() { const t = now(); bell(t, 79, .18); bell(t + .16, 86, .14); },
  coins(n = 8) { const t = now(); for (let i = 0; i < n; i++) { const tt = t + i * R(.035, .07); for (const f of [2100, 3150, 4620]) tone(tt, f * R(.95, 1.06), R(.18, .32), .045, 'sine'); noise(tt, .02, 'highpass', 5000, .7, .05); } },
  bank() { FX.coins(10); const t = now(); [60, 64, 67, 72].forEach((m, i) => pluck(t + .05 + i * .06, m + 7, .3)); },
  farkle() {
    const t = now();
    [55, 54, 53].forEach((m, i) => brass(t + i * .28, m, .26, .2));
    brass(t + .84, 50, .9, .22, true);
    crowd(t + .1, 1.4, .18, 'aww');
  },
  hot() { const t = now(); [72, 76, 79, 84, 88].forEach((m, i) => bell(t + i * .07, m, .2)); crowd(t + .2, 1.6, .2, 'cheer'); FX.coins(6); },
  final() { const t = now(); brass(t, 62, .3, .22); brass(t + .3, 69, .3, .22); brass(t + .6, 74, .9, .25, true); },
  win() { const t = now(); [60, 64, 67].forEach((m, i) => brass(t + i * .16, m, .2, .2)); [60, 64, 67, 72].forEach(m => brass(t + .55, m, 1.6, .14, true)); crowd(t + .3, 3.2, .26, 'cheer'); setTimeout(() => FX.coins(16), 600); },
  cheer() { crowd(now(), 1.8, .2, 'cheer'); },
  chest() { const t = now(); tone(t, 90, .5, .12, 'sawtooth', null, 140); for (let i = 0; i < 14; i++) tone(t + .4 + i * .05, R(3000, 7000), .3, .04); [72, 79, 84, 88].forEach((m, i) => bell(t + .45 + i * .09, m, .16)); },
  boo() { crowd(now(), 1.2, .14, 'aww'); },
};
AU.sfx = function (name, a) { if (!ok() || !FX[name]) return; try { FX[name](a); } catch (e) { } };
function mtof(m) { return 440 * Math.pow(2, (m - 69) / 12); }
function bell(t, m, vol) { const f = mtof(m); tone(t, f, 1.2, vol * .5, 'sine', sfxG); tone(t, f * 2.76, .6, vol * .15, 'sine', sfxG); tone(t, f * 5.4, .3, vol * .06, 'sine', sfxG); const s = tone(t, f, 1.2, vol * .2, 'sine', verbIn); }
function brass(t, m, dur, vol, vib) {
  const f = mtof(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = 'sawtooth'; o2.type = 'sawtooth';
  o.frequency.value = f; o2.frequency.value = f * 1.004;
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 2; fl.frequency.setValueAtTime(300, t); fl.frequency.linearRampToValueAtTime(2200, t + .06); fl.frequency.exponentialRampToValueAtTime(900, t + dur);
  const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .04); a.gain.setValueAtTime(vol * .8, t + dur * .7); a.gain.linearRampToValueAtTime(0, t + dur + .08);
  if (vib) { const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.5; lg.gain.value = f * .012; l.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency); l.start(t); l.stop(t + dur + .1); }
  o.connect(fl); o2.connect(fl); fl.connect(a); a.connect(sfxG); a.connect(verbIn);
  o.start(t); o2.start(t); o.stop(t + dur + .1); o2.stop(t + dur + .1);
}
function crowd(t, dur, vol, kind) {
  const forms = kind === 'cheer' ? [700, 1200, 2400, 3100] : [500, 900, 1500];
  for (const f of forms) {
    const a = noise(t, dur, 'bandpass', f * (kind === 'aww' ? 1.25 : 1), 4, vol * .5, sfxG, 'swell', kind === 'aww' ? f * .7 : f * 1.1);
  }
  // many voices: amplitude flutter
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = kind === 'cheer' ? 1600 : 700; bp.Q.value = 1;
  const a = ctx.createGain(); a.gain.setValueAtTime(0, t);
  const steps = Math.floor(dur / .06);
  for (let i = 1; i <= steps; i++) { const k = i / steps, env = Math.sin(Math.PI * Math.min(1, k * 1.3)) * (kind === 'aww' ? 1 - k * .5 : 1); a.gain.linearRampToValueAtTime(vol * env * R(.4, 1), t + i * .06); }
  a.gain.linearRampToValueAtTime(0, t + dur + .1);
  s.connect(bp); bp.connect(a); a.connect(sfxG); a.connect(verbIn); s.start(t); s.stop(t + dur + .2);
}

/* ---------- instruments ---------- */
const KS = {};
function ksBuf(m) {
  if (KS[m]) return KS[m];
  const sr = ctx.sampleRate, f = mtof(m), len = Math.floor(sr * 2.2), b = ctx.createBuffer(1, len, sr), d = b.getChannelData(0);
  const N = Math.max(2, Math.round(sr / f)), ring = new Float32Array(N);
  let p = 0; for (let i = 0; i < N; i++) { p = p * .55 + (Math.random() * 2 - 1) * .45; ring[i] = p; }
  const dec = .9965 - Math.min(.006, f / 200000);
  let idx = 0;
  for (let i = 0; i < len; i++) { const a = ring[idx], c = ring[(idx + 1) % N]; d[i] = a; ring[idx] = (a + c) * .5 * dec; idx = (idx + 1) % N; }
  for (let i = 0; i < 48; i++) d[i] *= i / 48;
  return (KS[m] = b);
}
function pluck(t, m, vol, out) {
  if (!ok()) return;
  const s = ctx.createBufferSource(); s.buffer = ksBuf(Math.round(m));
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 3200;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 220; pk.gain.value = 5;
  const a = ctx.createGain(); a.gain.value = vol;
  s.connect(fl); fl.connect(pk); pk.connect(a); a.connect(out || sfxG); a.connect(verbIn);
  s.start(t); s.stop(t + 2.2);
}
function recorder(t, m, dur, vol) {
  const f = mtof(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(); o.type = 'triangle'; o2.type = 'sine'; o.frequency.value = f; o2.frequency.value = f * 2;
  const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.2; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .006, t + Math.min(dur, .35)); l.connect(lg); lg.connect(o.frequency);
  const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .04); a.gain.setValueAtTime(vol * .85, t + Math.max(.05, dur - .06)); a.gain.linearRampToValueAtTime(0, t + dur + .05);
  const h = ctx.createGain(); h.gain.value = .12;
  o.connect(a); o2.connect(h); h.connect(a); a.connect(musicG); a.connect(verbIn);
  noise(t, Math.min(.12, dur), 'bandpass', f * 2, 1.5, vol * .12, musicG);
  for (const x of [o, o2, l]) { x.start(t); x.stop(t + dur + .1); }
}
function fiddle(t, m, dur, vol) {
  const f = mtof(m), o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f;
  const l = ctx.createOscillator(), lg = ctx.createGain(); l.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * .009, t + Math.min(dur, .4)); l.connect(lg); lg.connect(o.frequency);
  const fl = ctx.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 2200; fl.Q.value = .7;
  const pk = ctx.createBiquadFilter(); pk.type = 'peaking'; pk.frequency.value = 1100; pk.gain.value = 6; pk.Q.value = 1.2;
  const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol, t + .09); a.gain.setValueAtTime(vol * .9, t + Math.max(.1, dur - .08)); a.gain.linearRampToValueAtTime(0, t + dur + .08);
  o.connect(fl); fl.connect(pk); pk.connect(a); a.connect(musicG); a.connect(verbIn);
  o.start(t); o.stop(t + dur + .12); l.start(t); l.stop(t + dur + .12);
}
function drum(t, vol) { tone(t, 120, .32, vol, 'sine', musicG, 52); noise(t, .08, 'lowpass', 380, .8, vol * .4, musicG); }
function tamb(t, vol) { noise(t, .12, 'highpass', 6500, .7, vol, musicG); tone(t, 7200 * R(.95, 1.05), .1, vol * .15, 'sine', musicG); }

/* ---------- songs ---------- */
const SCALES = { dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10], ionian: [0, 2, 4, 5, 7, 9, 11] };
const TRACKS = {
  jig: { name: 'The Merry Tankard', tonic: 62, scale: 'dorian', beats: 2, sub: 3, bpm: 104, prog: [0, 0, 6, 6, 0, 3, 6, 0], lead: 'rec', seed: 11, acc: 'jig', drums: 'jig', rh: [[1, 1, 1, 1, 1, 1], [2, 1, 2, 1], [3, 1, 1, 1], [1, 1, 1, 3], [2, 1, 1, 1, 1]], cad: [3, 3] },
  ballad: { name: 'Hearthside Ballad', tonic: 57, scale: 'aeolian', beats: 3, sub: 2, bpm: 84, prog: [0, 6, 5, 4, 0, 2, 6, 0], lead: 'fid', seed: 23, acc: 'arp', drums: null, rh: [[2, 2, 2], [3, 1, 2], [2, 1, 1, 2], [4, 2]], cad: [6] },
  court: { name: 'Court of the Silver Lion', tonic: 55, scale: 'ionian', beats: 4, sub: 2, bpm: 96, prog: [0, 3, 0, 4, 5, 3, 4, 0], lead: 'fid', seed: 37, acc: 'strum', drums: 'march', rh: [[2, 2, 2, 2], [3, 1, 2, 2], [2, 2, 4], [1, 1, 2, 2, 2], [4, 2, 2]], cad: [4, 4] },
  camp: { name: 'Moonlit Camp', tonic: 52, scale: 'aeolian', beats: 2, sub: 3, bpm: 56, prog: [0, 0, 5, 6, 0, 3, 4, 0], lead: 'rec', seed: 53, acc: 'arp', drums: null, rh: [[3, 3], [2, 1, 3], [6], [1, 1, 1, 3]], cad: [6], sparse: .35 },
};
AU.TRACKS = Object.entries(TRACKS).map(([id, t]) => ({ id, name: t.name })).concat([{ id: 'off', name: 'No music' }]);
function seeded(s) { return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
function makeSong(T) {
  const rnd = seeded(T.seed * 997 + 1), sc = SCALES[T.scale], spb = T.beats * T.sub, bars = 16;
  const ev = Array.from({ length: bars * spb }, () => []);
  const deg2m = (d, base) => base + sc[((d % 7) + 7) % 7] + 12 * Math.floor(d / 7);
  // accompaniment
  for (let b = 0; b < bars; b++) {
    const r = T.prog[b % 8], tri = [r, r + 2, r + 4].map(d => deg2m(d, T.tonic - 12));
    const bass = deg2m(r, T.tonic - 12) - (T.tonic >= 60 ? 12 : 0);
    const at = (s, m, v) => ev[b * spb + s].push({ i: 'lute', m, v });
    if (T.acc === 'jig') { at(0, bass, .3); at(1, tri[1], .14); at(2, tri[2], .13); at(3, bass + 7, .22); at(4, tri[1], .13); at(5, tri[2], .12); }
    else if (T.acc === 'arp') { const seq = [bass, tri[2], tri[0] + 12, tri[1] + 12, tri[0] + 12, tri[2]]; seq.forEach((m, s) => s < spb && at(s, m, s ? .13 : .24)); }
    else if (T.acc === 'strum') { for (const s of [0, 2, 4, 6]) tri.forEach((m, k) => ev[b * spb + s].push({ i: 'lute', m: m + (k === 0 ? 12 : 0), v: s % 4 ? .07 : .12, d: k * .018 })); at(0, bass, .3); at(4, bass + 7, .22); }
    if (T.drums === 'jig') { ev[b * spb].push({ i: 'drum', v: .32 }); ev[b * spb + 3].push({ i: 'drum', v: .18 }); ev[b * spb + 2].push({ i: 'tamb', v: .05 }); ev[b * spb + 5].push({ i: 'tamb', v: .06 }); }
    if (T.drums === 'march') { ev[b * spb].push({ i: 'drum', v: .34 }); ev[b * spb + 4].push({ i: 'drum', v: .22 }); if (b % 4 === 3) { ev[b * spb + 6].push({ i: 'drum', v: .14 }); ev[b * spb + 7].push({ i: 'drum', v: .16 }); } }
  }
  // melody: A A' B A'
  let cur = 7;
  const phrase = (b0, hi) => {
    const out = [];
    for (let k = 0; k < 4; k++) {
      const b = b0 + k, r = T.prog[b % 8], chord = [r, r + 2, r + 4, r + 7];
      const rh = k === 3 ? T.cad : T.rh[Math.floor(rnd() * T.rh.length)];
      let pos = 0;
      for (const len of rh) {
        const strong = pos % T.sub === 0;
        if (strong || k === 3) {
          let bestD = 99, best = cur;
          for (const c of chord) for (const o of [0, 7, 14]) { const d = c + o; if (d < 3 || d > 15) continue; const dist = Math.abs(d - cur) + (rnd() < .3 ? rnd() * 3 : 0); if (dist < bestD) { bestD = dist; best = d; } }
          cur = best;
        } else cur += (rnd() < (hi ? .6 : .45) ? 1 : -1) * (rnd() < .8 ? 1 : 2);
        cur = Math.max(3, Math.min(15, cur));
        const rest = !strong && rnd() < (T.sparse || .07);
        out.push({ b, s: pos, len, d: k === 3 && pos === 0 ? 7 : cur, rest });
        pos += len;
      }
    }
    return out;
  };
  const A = phrase(0, false), B = phrase(8, true);
  const A2 = A.map(n => Object.assign({}, n, { b: n.b + 4 }));
  // end A' on the tonic
  const lastBar = A2.filter(n => n.b === 7); if (lastBar.length) { lastBar[lastBar.length - 1].d = 7; lastBar[0].d = 7; }
  const put = (notes, shift) => notes.forEach(n => { if (n.rest) return; const st = (n.b + shift) * spb + n.s; if (st < ev.length) ev[st].push({ i: T.lead, m: deg2m(n.d, T.tonic >= 60 ? T.tonic - 12 : T.tonic), len: n.len }); });
  put(A, 0); put(A2, 0); put(B, 0); put(A2, 8);
  return { ev, step: 60 / T.bpm / T.sub };
}
let song = null, songT = 0, songI = 0, timer = null, drone = null;
AU.play = function (id) {
  AU.track = id; save();
  if (!ok()) return;
  if (timer) { clearInterval(timer); timer = null; }
  if (drone) { try { drone.forEach(o => o.stop()); } catch (e) { } drone = null; }
  if (AU.phone || id === 'off' || !TRACKS[id]) return;
  const T = TRACKS[id]; song = makeSong(T); songI = 0; songT = now() + .15;
  // soft drone on the tonic
  const dg = g(0, musicG); dg.gain.linearRampToValueAtTime(id === 'court' || id === 'camp' ? .035 : .022, now() + 3);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.connect(dg);
  drone = [T.tonic - 24, T.tonic - 17].map(m => { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = mtof(m); o.connect(lp); o.start(); return o; });
  timer = setInterval(() => {
    if (!ok()) return;
    while (songT < now() + .2) {
      const evs = song.ev[songI % song.ev.length], t = songT + (Math.random() - .5) * .008;
      for (const e of evs) {
        if (e.i === 'lute') pluck(t + (e.d || 0), e.m, e.v * 1.2, musicG);
        else if (e.i === 'rec') recorder(t, e.m, e.len * song.step * .92, .085);
        else if (e.i === 'fid') fiddle(t, e.m, e.len * song.step * .95, .06);
        else if (e.i === 'drum') drum(t, e.v);
        else if (e.i === 'tamb') tamb(t, e.v);
      }
      songI++; songT += song.step;
    }
  }, 40);
};
AU.setVol = function (k, v) { AU.vol[k] = v; save(); if (!ok()) return; const n = { music: musicG, sfx: sfxG, amb: ambG }[k]; if (n) n.gain.setTargetAtTime(v, now(), .05); };

/* ---------- ambience ---------- */
let amb = [];
function ambStop() { for (const a of amb) { try { a.stop ? a.stop() : clearInterval(a); } catch (e) { } } amb = []; }
function loopNoise(filt, f, q, vol) { const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; const fl = ctx.createBiquadFilter(); fl.type = filt; fl.frequency.value = f; fl.Q.value = q; const a = g(vol, ambG); s.connect(fl); fl.connect(a); s.start(0, Math.random()); amb.push(s); return { a, fl }; }
function every(ms, fn) { const id = setInterval(() => { if (ok()) try { fn(); } catch (e) { } }, ms); amb.push(id); }
AU.ambience = function (name) {
  AU.want = name; if (!ok() || AU.phone) return; ambStop();
  if (name === 'tavern' || name === 'hall') {
    const voices = []; for (let i = 0; i < 5; i++) voices.push(loopNoise('bandpass', R(380, 1600), R(2, 4), 0));
    loopNoise('lowpass', 220, .7, name === 'hall' ? .05 : .08);
    every(140, () => { const v = voices[Math.floor(Math.random() * voices.length)]; v.a.gain.setTargetAtTime(Math.random() < .5 ? R(.0, .05) : R(.05, name === 'hall' ? .08 : .14), now(), .08); v.fl.frequency.setTargetAtTime(R(380, 1700), now(), .2); });
    every(4200, () => { if (Math.random() < .5) { const t = now(); for (const f of [2600, 3900]) tone(t, f * R(.9, 1.1), .4, .03, 'sine', ambG); } });
  }
  if (name === 'tavern' || name === 'camp' || name === 'hall') {
    const big = name === 'camp';
    loopNoise('lowpass', 160, .8, big ? .14 : .06);
    every(70, () => { if (Math.random() < (big ? .55 : .3)) { const t = now(); noise(t, R(.005, .02), 'highpass', R(1500, 4000), .7, R(.02, big ? .14 : .06), ambG); } });
  }
  if (name === 'camp') {
    every(900, () => { if (Math.random() < .7) { const t = now(), f = R(4100, 4700); for (let i = 0; i < 3; i++) tone(t + i * .045, f, .03, .012, 'sine', ambG); } });
    every(16000, () => { if (Math.random() < .5) { const t = now(); tone(t, 390, .35, .05, 'sine', ambG, 370, .08); tone(t + .5, 390, .6, .05, 'sine', ambG, 360, .08); } });
    const w = loopNoise('lowpass', 300, .5, .05); every(2000, () => w.a.gain.setTargetAtTime(R(.02, .08), now(), 1));
  }
  if (name === 'meadow') {
    const w = loopNoise('lowpass', 380, .5, .06); every(2200, () => { w.a.gain.setTargetAtTime(R(.03, .1), now(), 1); w.fl.frequency.setTargetAtTime(R(250, 600), now(), 1); });
    every(1300, () => { if (Math.random() < .55) { const t = now(), n = 2 + Math.floor(Math.random() * 4), b = R(2400, 4200); for (let i = 0; i < n; i++) tone(t + i * R(.07, .12), b * R(.9, 1.15), .07, .022, 'sine', ambG, b * R(1.2, 1.5), .005); } });
  }
};
AU.setPhone = function (v) { AU.phone = v; if (v) { ambStop(); if (timer) { clearInterval(timer); timer = null; } if (drone) { try { drone.forEach(o => o.stop()); } catch (e) { } drone = null; } } };
root.AU = AU;
})(window);
