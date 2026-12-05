/* ===== Farkle rules, catalog, bots, game state (pure, testable) ===== */
(function (root) {
'use strict';

/* ---------- palettes & catalog ---------- */
const PAL = {
  skin: ['#f7dcc8', '#efc3a1', '#dca47c', '#bd7d56', '#8f5a3a', '#5f3a25'],
  hair: ['#2a1a12', '#5a3720', '#8b5a2b', '#caa25c', '#ecdcae', '#a8401f', '#7e7e80', '#efefef', '#203a5a'],
  cloth: ['#8a1f22', '#1f4378', '#2f5c2b', '#6b4a2a', '#4d2c63', '#c48b2a', '#2b2b2e', '#dccfb2', '#1f6d6b', '#a13e72'],
  eyes: ['#4a2e1a', '#2f6fa8', '#3d7a3a', '#6b6b6b'],
  dice: ['#f3ede0', '#b02a2f', '#1f4f8c', '#246b3a', '#1c1c21', '#6b3c90', '#d98c1c', '#2b8a8a'],
  pip: ['#191919', '#f6f1e6', '#d6a63f', '#b02a2f'],
  cup: ['#6a4126', '#2c1e15', '#7d2b20', '#2f4b2c', '#23344f', '#8a6a42'],
};
const NAMES = {
  dice: ['Ivory', 'Crimson', 'Royal blue', 'Forest', 'Onyx', 'Violet', 'Amber', 'Teal'],
  pip: ['Black', 'White', 'Gold', 'Red'],
  cupStyle: ['Leather', 'Oak', 'Pewter', 'Gilded'],
  hair: ['Cropped', 'Long', 'Bun', 'Braids', 'Curly', 'Tonsure'],
  beard: ['None', 'Moustache', 'Full beard', 'Goatee', 'Long beard'],
  hat: ['None', 'Hood', 'Feather cap', 'Crown', 'Wizard hat', 'Kettle helm', 'Straw hat', 'Flower wreath'],
  outfit: ['Tunic', 'Robe & mantle', 'Armour', 'Noble doublet', 'Huntsman vest'],
};

// die types. w = face weights (loaded dice). look drives the renderer.
const CATALOG = {
  std:      { name: 'House Die', rarity: 'basic', w: null, desc: 'Your own dice, in your colours. Perfectly fair.' },
  bone:     { name: 'Bone Die', rarity: 'common', w: null, desc: 'Carved from old bone. Fair, but it feels lucky.', look: { base: '#e9dcc0', pip: '#3a2a1c', style: 'bone', rough: .62 } },
  oak:      { name: 'Oaken Die', rarity: 'common', w: null, desc: 'Turned from a fallen oak, pips burnt in. Fair.', look: { base: '#9a6a3c', pip: '#22140b', style: 'wood', rough: .7 } },
  pewter:   { name: 'Pewter Die', rarity: 'rare', w: null, desc: 'Heavy, cold and honest. Fair.', look: { base: '#9aa0a6', pip: '#1b1d20', style: 'metal', rough: .38, metal: .9 } },
  obsidian: { name: 'Obsidian Die', rarity: 'rare', w: null, desc: 'Volcanic glass with gilded pips. Fair.', look: { base: '#141317', pip: '#e0b54a', style: 'gloss', rough: .12 } },
  jade:     { name: 'Jade Die', rarity: 'epic', w: null, desc: 'From a merchant of the far east. Fair.', look: { base: '#3f9a6a', pip: '#f4f1e4', style: 'jade', rough: .22 } },
  gilded:   { name: 'Gilded Die', rarity: 'epic', w: null, desc: 'Gold leaf over ash wood, ruby pips. Fair.', look: { base: '#d8a93c', pip: '#8c1220', style: 'metal', rough: .28, metal: 1 } },
  crystal:  { name: 'Crystal Die', rarity: 'legendary', w: null, desc: 'Clear as a mountain spring. Fair.', look: { base: '#dff3ff', pip: '#ffffff', style: 'glass', rough: .05 } },
  lucky:    { name: 'Lucky Die', rarity: 'rare', w: [2.2, 1, 1, 1, 1, 1], desc: 'Loaded: lands on 1 about 31% of the time.', look: { base: '#2f7d4a', pip: '#f2e9c9', style: 'gloss', rough: .3 } },
  fives:    { name: "Fiver's Charm", rarity: 'rare', w: [1, 1, 1, 1, 2.2, 1], desc: 'Loaded: lands on 5 about 31% of the time.', look: { base: '#25427a', pip: '#dfe6f0', style: 'gloss', rough: .3 } },
  saint:    { name: "Saint's Die", rarity: 'epic', w: [1.8, 1, 1, 1, 1.8, 1], desc: 'Loaded: 1s and 5s each about 24%.', look: { base: '#f1ece2', pip: '#c9962e', style: 'marble', rough: .25, glow: '#ffd98a' } },
  devil:    { name: "Devil's Die", rarity: 'legendary', w: [3, .8, .8, .8, 1.3, .8], desc: 'Loaded: 1s 40%, 5s 17%. Sinfully good.', look: { base: '#6e0d10', pip: '#0b0606', style: 'gloss', rough: .2, glow: '#ff3a12' } },
};
const RARITY = { basic: { col: '#b8b0a0', price: 0 }, common: { col: '#c9c2b2', price: 60 }, rare: { col: '#4f8fe0', price: 160 }, epic: { col: '#b061e6', price: 380 }, legendary: { col: '#f0a72e', price: 900 } };

const PRESETS = [
  { id: 'knight', label: 'Knight', look: { sk: 1, hs: 0, hc: 1, fh: 0, hat: 5, out: 2, c1: 1, c2: 5, ey: 1 } },
  { id: 'miller', label: 'Miller', look: { sk: 2, hs: 0, hc: 2, fh: 1, hat: 6, out: 0, c1: 3, c2: 7, ey: 0 } },
  { id: 'monk', label: 'Monk', look: { sk: 0, hs: 5, hc: 1, fh: 0, hat: 0, out: 1, c1: 3, c2: 6, ey: 2 } },
  { id: 'lady', label: 'Lady', look: { sk: 0, hs: 3, hc: 3, fh: 0, hat: 7, out: 3, c1: 9, c2: 5, ey: 1 } },
  { id: 'bard', label: 'Bard', look: { sk: 3, hs: 1, hc: 5, fh: 3, hat: 2, out: 0, c1: 2, c2: 0, ey: 2 } },
  { id: 'huntress', label: 'Huntress', look: { sk: 4, hs: 3, hc: 0, fh: 0, hat: 1, out: 4, c1: 2, c2: 3, ey: 0 } },
  { id: 'merchant', label: 'Merchant', look: { sk: 2, hs: 4, hc: 0, fh: 2, hat: 0, out: 3, c1: 4, c2: 5, ey: 0 } },
  { id: 'wizard', label: 'Wizard', look: { sk: 1, hs: 1, hc: 7, fh: 4, hat: 4, out: 1, c1: 1, c2: 5, ey: 1 } },
  { id: 'queen', label: 'Royal', look: { sk: 5, hs: 2, hc: 0, fh: 0, hat: 3, out: 3, c1: 0, c2: 5, ey: 0 } },
];

const BOT_NAMES = ['Old Bertram', 'Agnes the Miller', 'Brother Lukas', 'Wenzel', 'Dorota', 'Fat Jakub', 'Mistress Hedwig', 'Ondrej the Fox', 'Marketa', 'Sir Radek'];

/* ---------- scoring ---------- */
const RULESETS = {
  kingdom: { name: 'Kingdom rules', short: 'Kingdom' },
  classic: { name: 'Classic Farkle', short: 'Classic' },
};

function counts(vals) { const c = [0, 0, 0, 0, 0, 0, 0]; for (const v of vals) c[v]++; return c; }
function kindPts(f, n, rs) {
  const base = f === 1 ? 1000 : f * 100;
  if (rs === 'kingdom') return base * Math.pow(2, n - 3);
  return n === 3 ? base : n === 4 ? 1000 : n === 5 ? 2000 : 3000;
}
function best(c, rs, memo) {
  const key = c.join('');
  if (key in memo) return memo[key];
  let total = 0; for (let f = 1; f <= 6; f++) total += c[f];
  if (total === 0) return (memo[key] = 0);
  let top = -1;
  const take = (pts, used) => {
    const d = c.slice();
    for (const f of used) if (--d[f] < 0) return;
    const r = best(d, rs, memo);
    if (r >= 0 && pts + r > top) top = pts + r;
  };
  const has = fs => fs.every(f => c[f] >= 1);
  if (has([1, 2, 3, 4, 5, 6])) take(1500, [1, 2, 3, 4, 5, 6]);
  if (rs === 'kingdom') {
    if (has([1, 2, 3, 4, 5])) take(500, [1, 2, 3, 4, 5]);
    if (has([2, 3, 4, 5, 6])) take(750, [2, 3, 4, 5, 6]);
  } else if (total === 6) {
    const nz = [1, 2, 3, 4, 5, 6].filter(f => c[f] > 0).map(f => c[f]).sort();
    const all = []; for (let f = 1; f <= 6; f++) for (let k = 0; k < c[f]; k++) all.push(f);
    if (nz.length === 3 && nz.every(x => x === 2)) take(1500, all);
    if (nz.length === 2 && nz[0] === 3 && nz[1] === 3) take(2500, all);
    if (nz.length === 2 && nz[0] === 2 && nz[1] === 4) take(1500, all);
  }
  for (let f = 1; f <= 6; f++) for (let n = 3; n <= c[f]; n++) take(kindPts(f, n, rs), new Array(n).fill(f));
  if (c[1] > 0) take(100, [1]);
  if (c[5] > 0) take(50, [5]);
  return (memo[key] = top);
}
const _memo = { kingdom: {}, classic: {} };
// points for a selection that must use every die; -1 = contains a non-scoring die; 0 = empty
function score(vals, rs) { if (!vals.length) return 0; return best(counts(vals), rs, _memo[rs] || (_memo[rs] = {})); }
function hasScore(vals, rs) {
  const c = counts(vals);
  if (c[1] || c[5]) return true;
  for (let f = 2; f <= 6; f++) if (c[f] >= 3) return true;
  if (rs === 'classic' && vals.length === 6) { const nz = [2, 3, 4, 6].filter(f => c[f] === 2); if (nz.length === 3) return true; }
  return false;
}
// every scoring subset of a roll: [{idx:[positions], pts, n}]
function options(vals, rs) {
  const out = [], n = vals.length;
  for (let m = 1; m < (1 << n); m++) {
    const idx = [], sub = [];
    for (let i = 0; i < n; i++) if (m & (1 << i)) { idx.push(i); sub.push(vals[i]); }
    const p = score(sub, rs);
    if (p > 0) out.push({ idx, pts: p, n: idx.length });
  }
  out.sort((a, b) => b.pts - a.pts || a.n - b.n);
  return out;
}
const _fc = {};
function farkleChance(n, rs) {
  const k = rs + n; if (k in _fc) return _fc[k];
  let bad = 0, tot = Math.pow(6, n); const v = new Array(n);
  for (let i = 0; i < tot; i++) { let x = i; for (let j = 0; j < n; j++) { v[j] = 1 + (x % 6); x = Math.floor(x / 6); } if (!hasScore(v, rs)) bad++; }
  return (_fc[k] = bad / tot);
}
// the combos shown in the scoring guide
function guide(rs) {
  const K = rs === 'kingdom';
  const rows = [
    { d: [1], p: 100, t: 'Single 1' }, { d: [5], p: 50, t: 'Single 5' },
    { d: [1, 1, 1], p: 1000, t: 'Three 1s' }, { d: [2, 2, 2], p: 200, t: 'Three 2s' }, { d: [3, 3, 3], p: 300, t: 'Three 3s' },
    { d: [4, 4, 4], p: 400, t: 'Three 4s' }, { d: [5, 5, 5], p: 500, t: 'Three 5s' }, { d: [6, 6, 6], p: 600, t: 'Three 6s' },
  ];
  if (K) {
    rows.push({ d: [4, 4, 4, 4], p: '×2', t: 'Four of a kind doubles the three' });
    rows.push({ d: [4, 4, 4, 4, 4], p: '×4', t: 'Five of a kind: four times' });
    rows.push({ d: [4, 4, 4, 4, 4, 4], p: '×8', t: 'Six of a kind: eight times' });
    rows.push({ d: [1, 2, 3, 4, 5], p: 500, t: 'Low run 1 to 5' });
    rows.push({ d: [2, 3, 4, 5, 6], p: 750, t: 'High run 2 to 6' });
    rows.push({ d: [1, 2, 3, 4, 5, 6], p: 1500, t: 'Full run 1 to 6' });
  } else {
    rows.push({ d: [4, 4, 4, 4], p: 1000, t: 'Four of a kind' });
    rows.push({ d: [4, 4, 4, 4, 4], p: 2000, t: 'Five of a kind' });
    rows.push({ d: [4, 4, 4, 4, 4, 4], p: 3000, t: 'Six of a kind' });
    rows.push({ d: [1, 2, 3, 4, 5, 6], p: 1500, t: 'Straight 1 to 6' });
    rows.push({ d: [2, 2, 3, 3, 6, 6], p: 1500, t: 'Three pairs' });
    rows.push({ d: [3, 3, 3, 3, 2, 2], p: 1500, t: 'Four of a kind and a pair' });
    rows.push({ d: [2, 2, 2, 6, 6, 6], p: 2500, t: 'Two triplets' });
  }
  return rows;
}

/* ---------- RNG ---------- */
function cryptoRng() {
  const buf = new Uint32Array(64); let i = 64;
  return () => { if (i >= 64) { try { crypto.getRandomValues(buf); } catch (e) { for (let k = 0; k < 64; k++) buf[k] = Math.floor(Math.random() * 4294967296); } i = 0; } return buf[i++] / 4294967296; };
}
function seeded(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
function rollDie(type, allowLoaded, rng) {
  const w = allowLoaded && CATALOG[type] && CATALOG[type].w;
  if (!w) return 1 + Math.floor(rng() * 6);
  const sum = w.reduce((a, b) => a + b, 0); let r = rng() * sum;
  for (let f = 0; f < 6; f++) { r -= w[f]; if (r < 0) return f + 1; }
  return 6;
}

/* ---------- game modes ---------- */
const MODES = {
  quick: { name: 'Quick game', target: 2000, rounds: 0, blurb: 'First to 2,000' },
  tavern: { name: 'Tavern game', target: 5000, rounds: 0, blurb: 'First to 5,000' },
  classic: { name: 'Full game', target: 10000, rounds: 0, blurb: 'First to 10,000' },
  rounds: { name: 'Five rounds', target: 0, rounds: 5, blurb: 'Best score after 5 turns each' },
  custom: { name: 'Custom', target: 3000, rounds: 0, blurb: 'Pick your own target' },
};

/* ---------- game state machine ---------- */
class Game {
  constructor(cfg, players, rng) {
    this.cfg = Object.assign({ rules: 'kingdom', target: 2000, rounds: 0, minOpen: false, finalRound: true, threeFarkle: false, allowLoaded: true }, cfg);
    this.rng = rng || cryptoRng();
    this.p = players.map(p => Object.assign({ score: 0, farkles: 0, onBoard: false, turns: 0, banked: 0, best: 0, fk: 0 }, p));
    this.cur = 0; this.round = 1; this.final = null; this.over = false; this.winners = []; this.log = [];
    this.newTurn();
  }
  get player() { return this.p[this.cur]; }
  newTurn() { this.t = { dice: [0, 1, 2, 3, 4, 5].map(s => ({ s, v: 0, kept: false, live: false })), tp: 0, ph: 'roll', rolls: 0, hot: 0, last: null }; }
  live() { return this.t.dice.filter(d => d.live); }
  vals(slots) { return slots.map(s => this.t.dice[s].v); }
  validSel(sel) {
    if (!Array.isArray(sel)) return false;
    const seen = new Set();
    for (const s of sel) { if (!(s >= 0 && s < 6) || seen.has(s) || !this.t.dice[s].live) return false; seen.add(s); }
    return true;
  }
  selScore(sel) { if (!this.validSel(sel) || !sel.length) return 0; return Math.max(0, score(this.vals(sel), this.cfg.rules)); }
  selPoints(sel) { if (!this.validSel(sel)) return -1; return score(this.vals(sel), this.cfg.rules); }
  canRoll(sel) {
    if (this.over) return false;
    if (this.t.ph === 'roll') return true;
    return this.t.ph === 'choose' && this.selScore(sel) > 0;
  }
  // returns {slots, values, hot} or null
  roll(sel) {
    if (!this.canRoll(sel)) return null;
    let hot = false;
    if (this.t.ph === 'choose') {
      this.t.tp += this.selScore(sel);
      for (const s of sel) this.t.dice[s].kept = true;
      if (this.t.dice.every(d => d.kept)) { hot = true; this.t.hot++; for (const d of this.t.dice) d.kept = false; }
    }
    for (const d of this.t.dice) d.live = false;
    const slots = [];
    for (const d of this.t.dice) if (!d.kept) {
      d.v = rollDie(this.player.loadout ? this.player.loadout[d.s] : 'std', this.cfg.allowLoaded, this.rng);
      d.live = true; slots.push(d.s);
    }
    this.t.rolls++; this.t.ph = 'rolling';
    return { slots, values: slots.map(s => this.t.dice[s].v), hot };
  }
  // after the roll animation: 'farkle' or 'choose'
  settle() {
    if (this.t.ph !== 'rolling') return this.t.ph;
    const v = this.live().map(d => d.v);
    if (!hasScore(v, this.cfg.rules)) {
      this.t.ph = 'farkle'; this.t.lost = this.t.tp; this.t.tp = 0;
      const P = this.player; P.farkles++; P.fk++; this.t.penalty = 0;
      if (this.cfg.threeFarkle && P.farkles >= 3) { P.score -= 1000; P.farkles = 0; this.t.penalty = 1000; }
      return 'farkle';
    }
    this.t.ph = 'choose';
    return 'choose';
  }
  bankBlock(sel) {
    if (this.over) return 'over';
    let total;
    if (this.t.ph === 'choose') { const p = this.selScore(sel); if (p <= 0) return 'Pick scoring dice first'; total = this.t.tp + p; }
    else if (this.t.ph === 'roll' && this.t.tp > 0) total = this.t.tp;
    else return 'Nothing to bank yet';
    if (this.cfg.minOpen && !this.player.onBoard && total < 500) return 'You need 500 in one turn to get on the board';
    return null;
  }
  canBank(sel) { return !this.bankBlock(sel); }
  bank(sel) {
    if (!this.canBank(sel)) return null;
    const total = this.t.tp + (this.t.ph === 'choose' ? this.selScore(sel) : 0);
    if (this.t.ph === 'choose') for (const s of sel) this.t.dice[s].kept = true;
    const P = this.player; P.score += total; P.onBoard = true; P.farkles = 0; P.banked += total; P.best = Math.max(P.best, total);
    this.t.ph = 'banked'; this.t.banked = total;
    let event = null;
    const tgt = this.cfg.rounds ? 0 : this.cfg.target;
    if (tgt && P.score >= tgt) {
      if (!this.cfg.finalRound) { this.finish(); event = 'win'; }
      else if (!this.final) { this.final = { by: this.cur, left: this.p.map((_, i) => i).filter(i => i !== this.cur) }; event = 'final'; if (!this.final.left.length) { this.finish(); event = 'win'; } }
    }
    return { total, event };
  }
  // move to the next player's turn; returns 'over' or 'next'
  endTurn() {
    if (this.over) return 'over';
    this.player.turns++;
    if (this.final) {
      this.final.left = this.final.left.filter(i => i !== this.cur);
      if (!this.final.left.length) { this.finish(); return 'over'; }
      let n = this.cur;
      for (let k = 0; k < this.p.length; k++) { n = (n + 1) % this.p.length; if (this.final.left.includes(n)) break; }
      this.cur = n;
    } else {
      this.cur = (this.cur + 1) % this.p.length;
      if (this.cur === 0) {
        this.round++;
        if (this.cfg.rounds && this.round > this.cfg.rounds) { this.finish(); return 'over'; }
      }
    }
    this.newTurn();
    return 'next';
  }
  finish() {
    this.over = true; this.t.ph = 'over';
    const top = Math.max(...this.p.map(p => p.score));
    this.winners = this.p.map((p, i) => (p.score === top ? i : -1)).filter(i => i >= 0);
  }
  leader() { let b = -1, s = -Infinity; this.p.forEach((p, i) => { if (p.score > s) { s = p.score; b = i; } }); return b; }
}

/* ---------- bot brain ---------- */
const KEEP_BONUS = [0, -10, 25, 55, 95, 150, 260];
function botDecide(game, aggr) {
  const t = game.t, P = game.player, rs = game.cfg.rules;
  aggr = aggr || 1;
  if (t.ph === 'roll') {
    // after hot dice (tp>0) a bot may bank, otherwise roll
    if (t.tp > 0 && wouldBank(game, t.tp, 6, aggr)) return { act: 'bank', sel: [] };
    return { act: 'roll', sel: [] };
  }
  const live = game.live(); const vals = live.map(d => d.v);
  const opts = options(vals, rs);
  if (!opts.length) return { act: 'roll', sel: [] };
  let bestO = null, bestV = -Infinity;
  for (const o of opts) {
    let rem = live.length - o.n; if (rem === 0) rem = 6;
    const v = o.pts + KEEP_BONUS[rem];
    if (v > bestV) { bestV = v; bestO = o; }
  }
  // greedy: if a single option gets us over a hard target this turn, prefer the max points
  const maxO = opts[0];
  const need = neededToWin(game);
  if (need > 0 && t.tp + maxO.pts >= need) bestO = maxO;
  const sel = bestO.idx.map(i => live[i].s);
  let rem = live.length - bestO.n; const hot = rem === 0; if (hot) rem = 6;
  const total = t.tp + bestO.pts;
  if (!hot && wouldBank(game, total, rem, aggr)) return { act: 'bank', sel };
  if (hot && need > 0 && total >= need) return { act: 'bank', sel };
  return { act: 'roll', sel };
}
function neededToWin(game) {
  const P = game.player, c = game.cfg;
  if (game.final) { const lead = Math.max(...game.p.filter(p => p !== P).map(p => p.score)); return lead - P.score + 50; }
  if (c.rounds) return 0;
  return c.target - P.score;
}
function wouldBank(game, total, rem, aggr) {
  const P = game.player, c = game.cfg;
  if (c.minOpen && !P.onBoard && total < 500) return false;
  if (game.final) { const lead = Math.max(...game.p.filter(p => p !== P).map(p => p.score)); return P.score + total > lead; }
  if (!c.rounds && P.score + total >= c.target) return true;
  if (c.rounds && game.round === c.rounds && game.cur === game.p.length - 1) {
    const lead = Math.max(...game.p.filter(p => p !== P).map(p => p.score));
    if (P.score + total <= lead) return false;
  }
  const th = [0, 300, 300, 400, 650, 1800, 99999][rem] * aggr;
  // chase harder when far behind the leader late in the game
  const lead = Math.max(...game.p.map(p => p.score));
  const behind = lead - P.score;
  const late = c.rounds ? game.round >= c.rounds - 1 : lead > c.target * 0.7;
  return total >= th * (late && behind > c.target * 0.25 ? 1.5 : 1);
}

/* ---------- rewards ---------- */
function chestOdds(cfg) {
  if (cfg.rounds) return { common: 60, rare: 28, epic: 10, legendary: 2 };
  if (cfg.target >= 10000) return { common: 30, rare: 38, epic: 23, legendary: 9 };
  if (cfg.target >= 5000) return { common: 48, rare: 34, epic: 14, legendary: 4 };
  if (cfg.target >= 3000) return { common: 58, rare: 30, epic: 10, legendary: 2 };
  return { common: 66, rare: 26, epic: 7, legendary: 1 };
}
function rewards(game, rng) {
  rng = rng || cryptoRng();
  const c = game.cfg, out = {};
  const bonus = c.rounds ? 100 : Math.round(c.target / 40);
  game.p.forEach((p, i) => {
    const win = game.winners.includes(i);
    const r = { gold: Math.max(5, Math.floor(Math.max(0, p.score) / 100)) + (win ? bonus : 0), item: null, win };
    if (win && game.p.length + 0 >= 1) {
      const odds = chestOdds(c); const tot = Object.values(odds).reduce((a, b) => a + b, 0);
      let x = rng() * tot, rar = 'common';
      for (const k in odds) { x -= odds[k]; if (x < 0) { rar = k; break; } }
      const pool = Object.keys(CATALOG).filter(k => CATALOG[k].rarity === rar);
      r.item = pool[Math.floor(rng() * pool.length)];
    }
    out[p.id] = r;
  });
  return out;
}

/* ---------- profile helpers ---------- */
function randInt(n) { return Math.floor(Math.random() * n); }
function randomLook() {
  return { sk: randInt(PAL.skin.length), hs: randInt(6), hc: randInt(PAL.hair.length), fh: Math.random() < .5 ? 0 : randInt(5), hat: randInt(8), out: randInt(5), c1: randInt(PAL.cloth.length), c2: randInt(PAL.cloth.length), ey: randInt(PAL.eyes.length) };
}
function newProfile(name) {
  const pr = PRESETS[randInt(PRESETS.length)];
  return { n: name || '', look: Object.assign({}, pr.look), dc: randInt(PAL.dice.length), pc: 0, cc: randInt(PAL.cup.length), cs: 0, lo: ['std', 'std', 'std', 'std', 'std', 'std'], gold: 0, inv: {}, wins: 0, games: 0 };
}
function cleanName(s) { let o = ''; for (const ch of String(s || '')) { const c = ch.codePointAt(0); if (c < 32 || (c >= 127 && c <= 159) || (c >= 0x200b && c <= 0x200f) || (c >= 0x2028 && c <= 0x202e) || (c >= 0x2060 && c <= 0x206f) || c === 0xfeff) continue; o += ch; } return o.trim().slice(0, 16); }
function sanitizeLook(l) {
  l = l || {}; const n = (v, m) => (Number.isInteger(v) && v >= 0 && v < m ? v : 0);
  return { sk: n(l.sk, PAL.skin.length), hs: n(l.hs, 6), hc: n(l.hc, PAL.hair.length), fh: n(l.fh, 5), hat: n(l.hat, 8), out: n(l.out, 5), c1: n(l.c1, PAL.cloth.length), c2: n(l.c2, PAL.cloth.length), ey: n(l.ey, PAL.eyes.length) };
}
function sanitizeProf(p) {
  p = p || {}; const n = (v, m) => (Number.isInteger(v) && v >= 0 && v < m ? v : 0);
  const lo = Array.isArray(p.lo) ? p.lo.slice(0, 6).map(x => (CATALOG[x] ? x : 'std')) : [];
  while (lo.length < 6) lo.push('std');
  return { n: cleanName(p.n) || 'Player', look: sanitizeLook(p.look), dc: n(p.dc, PAL.dice.length), pc: n(p.pc, PAL.pip.length), cc: n(p.cc, PAL.cup.length), cs: n(p.cs, 4), lo };
}
// how many of each die type a loadout uses vs the inventory allows
function loadoutOk(lo, inv) {
  const need = {}; for (const id of lo) if (id !== 'std') need[id] = (need[id] || 0) + 1;
  for (const id in need) if ((inv[id] || 0) < need[id]) return false;
  return true;
}
function fmt(n) { return (n < 0 ? '−' : '') + Math.abs(Math.round(n)).toLocaleString('en-US'); }

const FK = { PAL, NAMES, CATALOG, RARITY, PRESETS, BOT_NAMES, RULESETS, MODES, score, hasScore, options, farkleChance, guide, cryptoRng, seeded, rollDie, Game, botDecide, rewards, chestOdds, randomLook, newProfile, cleanName, sanitizeProf, sanitizeLook, loadoutOk, fmt };
if (typeof module !== 'undefined' && module.exports) module.exports = FK;
root.FK = FK;
})(typeof window !== 'undefined' ? window : globalThis);
