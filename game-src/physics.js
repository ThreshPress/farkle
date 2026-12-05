/* ===== Dice physics: impulse solver for cubes in a round tray. Pre-simulated, then played back. ===== */
(function (root) {
'use strict';
const H = 0.5, DIAG = 0.8661, DT = 1 / 240, REC = 4; // record every 4 steps = 60 fps
const CORN = []; for (const x of [-H, H]) for (const y of [-H, H]) for (const z of [-H, H]) CORN.push([x, y, z]);

function qmat(q, m) {
  const x = q[0], y = q[1], z = q[2], w = q[3];
  m[0] = 1 - 2 * (y * y + z * z); m[1] = 2 * (x * y - w * z); m[2] = 2 * (x * z + w * y);
  m[3] = 2 * (x * y + w * z); m[4] = 1 - 2 * (x * x + z * z); m[5] = 2 * (y * z - w * x);
  m[6] = 2 * (x * z - w * y); m[7] = 2 * (y * z + w * x); m[8] = 1 - 2 * (x * x + y * y);
  return m;
}
function qmul(a, b) {
  return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
}
function qnorm(q) { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; q[0] /= l; q[1] /= l; q[2] /= l; q[3] /= l; return q; }
function qFromMat(m) { // row-major 3x3
  const tr = m[0] + m[4] + m[8]; let x, y, z, w;
  if (tr > 0) { const s = 0.5 / Math.sqrt(tr + 1); w = 0.25 / s; x = (m[7] - m[5]) * s; y = (m[2] - m[6]) * s; z = (m[3] - m[1]) * s; }
  else if (m[0] > m[4] && m[0] > m[8]) { const s = 2 * Math.sqrt(1 + m[0] - m[4] - m[8]); w = (m[7] - m[5]) / s; x = 0.25 * s; y = (m[1] + m[3]) / s; z = (m[2] + m[6]) / s; }
  else if (m[4] > m[8]) { const s = 2 * Math.sqrt(1 + m[4] - m[0] - m[8]); w = (m[2] - m[6]) / s; x = (m[1] + m[3]) / s; y = 0.25 * s; z = (m[5] + m[7]) / s; }
  else { const s = 2 * Math.sqrt(1 + m[8] - m[0] - m[4]); w = (m[3] - m[1]) / s; x = (m[2] + m[6]) / s; y = (m[5] + m[7]) / s; z = 0.25 * s; }
  return qnorm([x, y, z, w]);
}
// 24 proper rotations of the cube as row-major matrices + quaternions
const ROTS = [];
(function () {
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) for (let s = 0; s < 8; s++) {
    const m = new Array(9).fill(0);
    for (let r = 0; r < 3; r++) m[r * 3 + p[r]] = (s >> r) & 1 ? -1 : 1;
    const det = m[0] * (m[4] * m[8] - m[5] * m[7]) - m[1] * (m[3] * m[8] - m[5] * m[6]) + m[2] * (m[3] * m[7] - m[4] * m[6]);
    if (det > 0) ROTS.push({ m, q: qFromMat(m) });
  }
})();
// mesh face normal for each value (opposite faces sum to 7)
const FACE = { 1: [0, 1, 0], 6: [0, -1, 0], 2: [0, 0, 1], 5: [0, 0, -1], 3: [1, 0, 0], 4: [-1, 0, 0] };
function upAxis(q) { // which body-local axis points up
  const m = qmat(q, new Array(9)); let k = 0, best = 0;
  for (let i = 0; i < 3; i++) if (Math.abs(m[3 + i]) > Math.abs(best)) { best = m[3 + i]; k = i; }
  const a = [0, 0, 0]; a[k] = best > 0 ? 1 : -1;
  return { a, dot: Math.abs(best) };
}
// rotation (quaternion) to apply in body space so that face `v` ends up on body axis `a`
function remap(v, a) {
  const n = FACE[v];
  for (const r of ROTS) {
    const m = r.m;
    const x = m[0] * n[0] + m[1] * n[1] + m[2] * n[2], y = m[3] * n[0] + m[4] * n[1] + m[5] * n[2], z = m[6] * n[0] + m[7] * n[1] + m[8] * n[2];
    if (Math.abs(x - a[0]) < .01 && Math.abs(y - a[1]) < .01 && Math.abs(z - a[2]) < .01) return r.q.slice();
  }
  return [0, 0, 0, 1];
}
function valueOf(q) { // value showing on top for a die whose mesh quaternion is q
  const m = qmat(q, new Array(9)); let bv = 1, bd = -2;
  for (const v in FACE) { const n = FACE[v]; const y = m[3] * n[0] + m[4] * n[1] + m[5] * n[2]; if (y > bd) { bd = y; bv = +v; } }
  return bv;
}

function satBox(A, B) {
  const ma = A.m, mb = B.m;
  const ax = [[ma[0], ma[3], ma[6]], [ma[1], ma[4], ma[7]], [ma[2], ma[5], ma[8]]];
  const bx = [[mb[0], mb[3], mb[6]], [mb[1], mb[4], mb[7]], [mb[2], mb[5], mb[8]]];
  const D = [A.p[0] - B.p[0], A.p[1] - B.p[1], A.p[2] - B.p[2]];
  const dt = (u, v) => u[0] * v[0] + u[1] * v[1] + u[2] * v[2];
  const cr = (u, v) => [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
  let minPen = 1e9, best = null;
  const test = (L, kind, i, j) => {
    const l = Math.hypot(L[0], L[1], L[2]); if (l < 1e-4) return true;
    L = [L[0] / l, L[1] / l, L[2] / l];
    const ra = H * (Math.abs(dt(L, ax[0])) + Math.abs(dt(L, ax[1])) + Math.abs(dt(L, ax[2])));
    const rb = H * (Math.abs(dt(L, bx[0])) + Math.abs(dt(L, bx[1])) + Math.abs(dt(L, bx[2])));
    const dist = dt(L, D);
    const pen = ra + rb - Math.abs(dist);
    if (pen < 0) return false;
    // face axes get a small preference so resting stacks stay stable
    const score = kind === 'e' ? pen + 0.01 : pen;
    if (score < minPen) { minPen = score; best = { L: dist < 0 ? [-L[0], -L[1], -L[2]] : L, kind, i, j, pen }; }
    return true;
  };
  for (let i = 0; i < 3; i++) if (!test(ax[i], 'a')) return null;
  for (let i = 0; i < 3; i++) if (!test(bx[i], 'b')) return null;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!test(cr(ax[i], bx[j]), 'e', i, j)) return null;
  if (best.kind !== 'e') return { edge: false };
  const n = best.L; // from B toward A
  // edge of A nearest B, edge of B nearest A
  const P0 = A.p.slice(), Q0 = B.p.slice();
  for (let k = 0; k < 3; k++) {
    if (k !== best.i) { const s = dt(ax[k], n) > 0 ? -1 : 1; for (let c = 0; c < 3; c++) P0[c] += ax[k][c] * H * s; }
    if (k !== best.j) { const s = dt(bx[k], n) > 0 ? 1 : -1; for (let c = 0; c < 3; c++) Q0[c] += bx[k][c] * H * s; }
  }
  const u = ax[best.i], v = bx[best.j];
  const w0 = [P0[0] - Q0[0], P0[1] - Q0[1], P0[2] - Q0[2]];
  const b = dt(u, v), d = dt(u, w0), e = dt(v, w0), den = 1 - b * b;
  let s = den > 1e-6 ? (b * e - d) / den : 0, t = den > 1e-6 ? (e - b * d) / den : 0;
  s = Math.max(-H, Math.min(H, s)); t = Math.max(-H, Math.min(H, t));
  const pt = [(P0[0] + u[0] * s + Q0[0] + v[0] * t) / 2, (P0[1] + u[1] * s + Q0[1] + v[1] * t) / 2, (P0[2] + u[2] * s + Q0[2] + v[2] * t) / 2];
  return { edge: true, n, pt, d: best.pen };
}

const MAT = { f: { e: 0.3, mu: 0.5 }, w: { e: 0.42, mu: 0.22 }, d: { e: 0.38, mu: 0.22 } };

function simulate(bodies, opt) {
  const R = opt.R, G = opt.g || 260, maxT = opt.maxT || 6;
  const n = bodies.length;
  const B = bodies.map(b => ({ p: b.p.slice(), v: b.v.slice(), w: b.w.slice(), q: qnorm(b.q.slice()), m: new Array(9), c: [], sleep: 0, asleep: false, touchF: false }));
  const frames = []; const impacts = []; const lastImp = {};
  let t = 0, step = 0, quiet = 0;
  const corners = b => { qmat(b.q, b.m); const m = b.m; b.c.length = 0; for (const k of CORN) b.c.push([b.p[0] + m[0] * k[0] + m[1] * k[1] + m[2] * k[2], b.p[1] + m[3] * k[0] + m[4] * k[1] + m[5] * k[2], b.p[2] + m[6] * k[0] + m[7] * k[1] + m[8] * k[2]]); };
  const collide = () => {
    const C = [];
    for (let i = 0; i < n; i++) {
      const b = B[i]; corners(b); b.touchF = false;
      const rc = Math.hypot(b.p[0], b.p[2]);
      for (const c of b.c) {
        if (c[1] < 0.002) { C.push({ a: i, b: -1, n: [0, 1, 0], pt: c, d: -c[1], k: 'f' }); b.touchF = true; }
        if (rc < R) { const rv = Math.hypot(c[0], c[2]); if (rv > R - 0.002) C.push({ a: i, b: -1, n: [-c[0] / rv, 0, -c[2] / rv], pt: c, d: rv - R, k: 'w' }); }
      }
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const A = B[i], Bb = B[j];
      const dx = A.p[0] - Bb.p[0], dy = A.p[1] - Bb.p[1], dz = A.p[2] - Bb.p[2];
      if (dx * dx + dy * dy + dz * dz > (2 * DIAG + .02) ** 2) continue;
      // separating-axis test: catches edge-to-edge hits that corner tests miss
      const sat = satBox(A, Bb);
      if (!sat) continue;
      if (sat.edge) { C.push({ a: i, b: j, n: sat.n, pt: sat.pt, d: sat.d, k: 'd' }); continue; }
      const cd = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (cd < 0.98) { const nn = cd > 1e-6 ? [dx / cd, dy / cd, dz / cd] : [0, 1, 0]; C.push({ a: i, b: j, n: nn, pt: [(A.p[0] + Bb.p[0]) / 2, (A.p[1] + Bb.p[1]) / 2, (A.p[2] + Bb.p[2]) / 2], d: 1 - cd, k: 'd' }); }
      for (const [P, Q, ia, ib] of [[A, Bb, i, j], [Bb, A, j, i]]) {
        const m = Q.m;
        for (const c of P.c) {
          const ex = c[0] - Q.p[0], ey = c[1] - Q.p[1], ez = c[2] - Q.p[2];
          const lx = m[0] * ex + m[3] * ey + m[6] * ez, ly = m[1] * ex + m[4] * ey + m[7] * ez, lz = m[2] * ex + m[5] * ey + m[8] * ez;
          const px = H - Math.abs(lx), py = H - Math.abs(ly), pz = H - Math.abs(lz);
          if (px <= 0 || py <= 0 || pz <= 0) continue;
          let ax, d, s;
          if (px < py && px < pz) { ax = 0; d = px; s = Math.sign(lx) || 1; } else if (py < pz) { ax = 1; d = py; s = Math.sign(ly) || 1; } else { ax = 2; d = pz; s = Math.sign(lz) || 1; }
          const nn = [m[ax] * s, m[3 + ax] * s, m[6 + ax] * s];
          C.push({ a: ia, b: ib, n: nn, pt: c, d, k: 'd' });
        }
      }
    }
    return C;
  };
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const IINV = 6; // cube of unit mass and edge 1: I = 1/6
  const velAt = (b, r) => { const wr = cross(b.w, r); return [b.v[0] + wr[0], b.v[1] + wr[1], b.v[2] + wr[2]]; };
  const impulse = (b, r, P, sgn) => { b.v[0] += P[0] * sgn; b.v[1] += P[1] * sgn; b.v[2] += P[2] * sgn; const tq = cross(r, P); b.w[0] += IINV * tq[0] * sgn; b.w[1] += IINV * tq[1] * sgn; b.w[2] += IINV * tq[2] * sgn; };
  const rec = () => { const f = new Float32Array(n * 7); B.forEach((b, i) => { f.set(b.p, i * 7); f.set(b.q, i * 7 + 3); }); frames.push(f); };
  rec();
  while (t < maxT) {
    for (const b of B) { if (b.asleep) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; } else b.v[1] -= G * DT; }
    const C = collide();
    for (const c of C) {
      const A = B[c.a], Bb = c.b >= 0 ? B[c.b] : null, mt = MAT[c.k];
      c.ra = [c.pt[0] - A.p[0], c.pt[1] - A.p[1], c.pt[2] - A.p[2]];
      c.rb = Bb ? [c.pt[0] - Bb.p[0], c.pt[1] - Bb.p[1], c.pt[2] - Bb.p[2]] : null;
      const nn = c.n;
      let t1 = Math.abs(nn[1]) < 0.9 ? cross(nn, [0, 1, 0]) : cross(nn, [1, 0, 0]);
      const l = Math.hypot(...t1); t1 = [t1[0] / l, t1[1] / l, t1[2] / l];
      const t2 = cross(nn, t1); c.t1 = t1; c.t2 = t2;
      const k = dir => { const a = cross(c.ra, dir); let s = 1 + IINV * dot(a, a); if (Bb) { const bb = cross(c.rb, dir); s += 1 + IINV * dot(bb, bb); } return 1 / s; };
      c.kn = k(nn); c.k1 = k(t1); c.k2 = k(t2);
      const vr = rel(A, Bb, c);
      const vn = dot(vr, nn);
      c.tgt = vn < -1.2 ? -mt.e * vn : 0; c.mu = mt.mu; c.an = 0; c.a1 = 0; c.a2 = 0;
      if (vn < -3) {
        const key = c.k + c.a + '_' + c.b;
        if (!(key in lastImp) || t - lastImp[key] > 0.06) { lastImp[key] = t; impacts.push({ t, s: -vn, k: c.k }); }
      }
    }
    function rel(A, Bb, c) { const va = velAt(A, c.ra); if (!Bb) return va; const vb = velAt(Bb, c.rb); return [va[0] - vb[0], va[1] - vb[1], va[2] - vb[2]]; }
    for (let it = 0; it < 10; it++) {
      for (const c of C) {
        const A = B[c.a], Bb = c.b >= 0 ? B[c.b] : null;
        let vr = rel(A, Bb, c);
        let dl = (c.tgt - dot(vr, c.n)) * c.kn;
        const na = Math.max(0, c.an + dl); dl = na - c.an; c.an = na;
        if (dl) { const P = [c.n[0] * dl, c.n[1] * dl, c.n[2] * dl]; impulse(A, c.ra, P, 1); if (Bb) impulse(Bb, c.rb, P, -1); }
        vr = rel(A, Bb, c);
        const lim = c.mu * c.an;
        for (const [tv, kk, acc] of [[c.t1, c.k1, 'a1'], [c.t2, c.k2, 'a2']]) {
          let d = -dot(vr, tv) * kk; const nv = Math.max(-lim, Math.min(lim, c[acc] + d)); d = nv - c[acc]; c[acc] = nv;
          if (d) { const P = [tv[0] * d, tv[1] * d, tv[2] * d]; impulse(A, c.ra, P, 1); if (Bb) impulse(Bb, c.rb, P, -1); }
        }
      }
    }
    // integrate
    for (const b of B) {
      if (b.asleep) {
        if (Math.hypot(...b.v) > 0.6 || Math.hypot(...b.w) > 0.8) { b.asleep = false; b.sleep = 0; }
        else { b.v = [0, 0, 0]; b.w = [0, 0, 0]; continue; }
      }
      if (b.touchF) { const f = Math.max(0, 1 - 3.5 * DT); b.w[0] *= f; b.w[1] *= f; b.w[2] *= f; }
      else { const f = 1 - 0.15 * DT; b.w[0] *= f; b.w[1] *= f; b.w[2] *= f; }
      b.p[0] += b.v[0] * DT; b.p[1] += b.v[1] * DT; b.p[2] += b.v[2] * DT;
      const w = b.w, q = b.q, h = 0.5 * DT;
      const dq = qmul([w[0], w[1], w[2], 0], q);
      q[0] += dq[0] * h; q[1] += dq[1] * h; q[2] += dq[2] * h; q[3] += dq[3] * h; qnorm(q);
    }
    // position correction
    for (let pass = 0; pass < 2; pass++) {
      const C2 = collide();
      for (const c of C2) {
        const corr = Math.max(0, c.d - 0.004) * 0.45; if (!corr) continue;
        const A = B[c.a], Bb = c.b >= 0 ? B[c.b] : null;
        const sa = Bb ? (Bb.asleep && !A.asleep ? 1 : A.asleep && !Bb.asleep ? 0 : 0.5) : 1;
        A.p[0] += c.n[0] * corr * sa; A.p[1] += c.n[1] * corr * sa; A.p[2] += c.n[2] * corr * sa;
        if (Bb) { const sb = 1 - sa; Bb.p[0] -= c.n[0] * corr * sb; Bb.p[1] -= c.n[1] * corr * sb; Bb.p[2] -= c.n[2] * corr * sb; }
      }
    }
    // sleep
    let all = true;
    for (const b of B) {
      if (b.asleep) continue;
      const lv = dot(b.v, b.v), av = dot(b.w, b.w);
      if (lv < 0.05 && av < 0.08) { b.sleep += DT; if (b.sleep > 0.22) { b.asleep = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; } } else b.sleep = 0;
      if (!b.asleep) all = false;
    }
    t += DT; step++;
    if (step % REC === 0) rec();
    if (all) { quiet += DT; if (quiet > 0.1) break; } else quiet = 0;
  }
  rec();
  return { frames, n, fps: 240 / REC, time: t, impacts, settled: B.every(b => b.asleep), final: B.map(b => ({ p: b.p.slice(), q: b.q.slice() })) };
}

// a throw from `origin` (cup mouth) toward the middle of a tray of radius R
function makeThrow(n, origin, rng, opt) {
  const G = (opt && opt.g) || 260, R = (opt && opt.R) || 7.5;
  // optional throw power 0..1 (a hard phone shake): flings further, faster and with more spin. Never changes which faces win.
  const pw = opt && opt.power != null ? Math.max(0, Math.min(1, +opt.power || 0)) : null;
  const dm = pw == null ? 1 : .75 + .55 * pw, sm = pw == null ? 1 : .7 + .9 * pw, tm = pw == null ? 1 : 1.12 - .32 * pw;
  const bodies = [];
  const toC = Math.atan2(-origin[2], -origin[0]), rot = rng() * 6.283;
  for (let i = 0; i < n; i++) {
    const layer = Math.floor(i / 3), j = i % 3, a = j * Math.PI * 2 / 3 + layer * 1.05 + rot, rr = n > 1 ? 0.78 : 0;
    const p = [origin[0] + Math.cos(a) * rr, origin[1] + layer * 1.25, origin[2] + Math.sin(a) * rr];
    const ang = toC + (rng() - .5) * 1.1, dist = rng() * R * 0.45 * dm;
    const L = [Math.cos(ang) * dist * 0.6 + (rng() - .5) * 2, Math.sin(ang) * dist * 0.6 + (rng() - .5) * 2];
    const T = (0.3 + rng() * 0.09) * tm;
    const v = [(L[0] - p[0]) / T, (0.6 - p[1] + 0.5 * G * T * T) / T, (L[1] - p[2]) / T];
    const s = (10 + rng() * 20) * sm, th = rng() * Math.PI * 2, ph = Math.acos(2 * rng() - 1);
    const w = [Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s, Math.sin(ph) * Math.sin(th) * s];
    const u1 = rng(), u2 = rng(), u3 = rng();
    const q = [Math.sqrt(1 - u1) * Math.sin(2 * Math.PI * u2), Math.sqrt(1 - u1) * Math.cos(2 * Math.PI * u2), Math.sqrt(u1) * Math.sin(2 * Math.PI * u3), Math.sqrt(u1) * Math.cos(2 * Math.PI * u3)];
    bodies.push({ p, v, w, q });
  }
  return bodies;
}

// full roll: simulate until we get a clean landing, then compute the face remaps for the wanted values
function planRoll(values, origin, rng, opt) {
  const R = opt.R;
  let best = null, bestBad = 1e9, tries = 0;
  while (tries < 14) {
    tries++;
    const sim = simulate(makeThrow(values.length, origin, rng, opt), opt);
    let bad = sim.settled ? 0 : 5;
    for (const f of sim.final) {
      const u = upAxis(f.q);
      if (u.dot < 0.985) bad++;
      if (f.p[1] > 0.62) bad++;
      if (Math.hypot(f.p[0], f.p[2]) > R - 0.45) bad++;
    }
    const F = sim.final;
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) if (Math.hypot(F[i].p[0] - F[j].p[0], F[i].p[1] - F[j].p[1], F[i].p[2] - F[j].p[2]) < 0.97) bad += 3;
    if (bad < bestBad) { best = sim; bestBad = bad; }
    if (bad === 0) break;
  }
  // tidy any die that still sits badly: blend its final pose to a resting one
  const fix = [];
  best.final.forEach((f, i) => {
    const u = upAxis(f.q);
    const rr = Math.hypot(f.p[0], f.p[2]);
    if (u.dot < 0.985 || f.p[1] > 0.62 || rr > R - 0.45) {
      // snap: keep yaw, make the up axis exact
      const yaw = Math.random() * Math.PI * 2;
      const qy = [0, Math.sin(yaw / 2), 0, Math.cos(yaw / 2)];
      const lim = R - 0.9, k = rr > lim ? lim / rr : 1;
      fix.push({ i, p: [f.p[0] * k, 0.5, f.p[2] * k], q: qy });
    }
  });
  const remaps = values.map((v, i) => {
    const fx = fix.find(x => x.i === i); const q = fx ? fx.q : best.final[i].q;
    return remap(v, upAxis(q).a);
  });
  return { sim: best, remaps, fix, tries };
}

const DP = { simulate, makeThrow, planRoll, upAxis, remap, valueOf, qmul, qmat, ROTS, FACE, DT };
if (typeof module !== 'undefined' && module.exports) module.exports = DP;
root.DP = DP;
})(typeof window !== 'undefined' ? window : globalThis);
