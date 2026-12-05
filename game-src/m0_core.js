import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const { PAL, CATALOG, RARITY, NAMES, PRESETS, fmt } = window.FK;
const TAU = Math.PI * 2;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a = 0, b = 1) => a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const wait = ms => new Promise(r => setTimeout(r, ms));
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem('farkle.' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('farkle.' + k, JSON.stringify(v)); } catch (e) { } },
};
const IS_TOUCH = matchMedia('(pointer:coarse)').matches;
const SMALL = () => Math.min(innerWidth, innerHeight) < 560;

/* ---------- tweens ---------- */
const TW = [];
const ease = {
  out: t => 1 - Math.pow(1 - t, 3), inOut: t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: t => { const c = 1.70158; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); }, lin: t => t,
};
function tween(dur, fn, e = ease.inOut) {
  return new Promise(res => TW.push({ t: 0, dur: Math.max(0.001, dur), fn, e, res }));
}
function stepTweens(dt) {
  for (let i = TW.length - 1; i >= 0; i--) {
    const w = TW[i]; w.t += dt; const k = Math.min(1, w.t / w.dur);
    try { w.fn(w.e(k), k); } catch (err) { console.error(err); }
    if (k >= 1) { TW.splice(i, 1); w.res(); }
  }
}

/* ---------- noise (tileable value noise + fbm) ---------- */
function makeNoise(seed = 1) {
  const P = 256, perm = new Uint8Array(512), g = new Float32Array(256);
  let s = seed;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 256; i++) { perm[i] = i; g[i] = r(); }
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  for (let i = 0; i < 256; i++) perm[i + 256] = perm[i];
  const sm = t => t * t * (3 - 2 * t);
  function n2(x, y, px = 256, py = 256) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const X0 = ((xi % px) + px) % px, Y0 = ((yi % py) + py) % py, X1 = (X0 + 1) % px, Y1 = (Y0 + 1) % py;
    const h = (a, b) => g[perm[(perm[a & 255] + b) & 255]];
    const u = sm(xf), v = sm(yf);
    return lerp(lerp(h(X0, Y0), h(X1, Y0), u), lerp(h(X0, Y1), h(X1, Y1), u), v);
  }
  function fbm(x, y, oct = 4, px = 256, py = 256) {
    let a = 0.5, f = 1, sum = 0, n = 0;
    for (let o = 0; o < oct; o++) { sum += a * n2(x * f, y * f, px * f, py * f); n += a; a *= 0.5; f *= 2; }
    return sum / n;
  }
  return { n2, fbm };
}
const NZ = makeNoise(7);

/* ---------- canvas textures ---------- */
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h || w; return c; }
function hex2rgb(h) { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
function mix3(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
// paint every pixel: fn(u,v) -> [r,g,b, bump]
function paint(size, fn, opt = {}) {
  const c = canvas(size), b = opt.bump ? canvas(size) : null;
  const x = c.getContext('2d'), id = x.createImageData(size, size), d = id.data;
  const bx = b && b.getContext('2d'), bid = b && bx.createImageData(size, size), bd = b && bid.data;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const o = fn(i / size, j / size, i, j), k = (j * size + i) * 4;
    d[k] = o[0]; d[k + 1] = o[1]; d[k + 2] = o[2]; d[k + 3] = 255;
    if (bd) { const v = clamp(o[3] == null ? 128 : o[3], 0, 255); bd[k] = bd[k + 1] = bd[k + 2] = v; bd[k + 3] = 255; }
  }
  x.putImageData(id, 0, 0); if (bx) bx.putImageData(bid, 0, 0);
  return { c, b };
}
function tex(c, rep = 1, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rep, rep);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const TEX = {};
function texOnce(key, make) { return TEX[key] || (TEX[key] = make()); }

const T = {
  planks(c1 = '#6b4223', c2 = '#3a2212', size = 1024, n = 7) {
    return texOnce('planks' + c1 + c2 + n, () => {
      const A = hex2rgb(c1), B = hex2rgb(c2);
      const p = paint(size, (u, v) => {
        const pw = 1 / n, pi = Math.floor(u / pw), pu = (u % pw) / pw;
        const off = (pi * 0.37) % 1;
        const g = NZ.fbm(pu * 3 + pi * 13, (v + off) * 26, 4, 3 * 256, 26);
        const ring = Math.sin((pu * 5 + g * 6 + pi) * TAU) * .5 + .5;
        const streak = NZ.fbm(u * 60, v * 3, 3, 60, 3);
        let t = clamp(g * .55 + ring * .25 + streak * .35, 0, 1);
        let col = mix3(B, A, t);
        const seam = Math.min(pu, 1 - pu) * pw * size;
        let bump = 140 + ring * 30 + streak * 40;
        if (seam < 2.2) { col = mix3(col, [20, 12, 6], .75); bump = 40; }
        const knot = NZ.n2(u * 9 + 3, v * 9, 9, 9); if (knot > .86) { col = mix3(col, B, .5); }
        return [col[0], col[1], col[2], bump];
      }, { bump: true });
      return { map: tex(p.c), bump: tex(p.b, 1, false) };
    });
  },
  rings(c1 = '#b07d4a', c2 = '#6e4423', size = 1024) { // tree slice top
    return texOnce('rings' + c1, () => {
      const A = hex2rgb(c1), B = hex2rgb(c2);
      const p = paint(size, (u, v) => {
        const dx = u - .5, dy = v - .5, r = Math.hypot(dx, dy) * 2;
        const a = Math.atan2(dy, dx);
        const w = NZ.fbm(Math.cos(a) * 2 + 9, Math.sin(a) * 2 + 9, 3) * .08;
        const ring = Math.sin((r + w) * 70) * .5 + .5;
        let col = mix3(B, A, .35 + ring * .45 + NZ.fbm(u * 40, v * 40, 2) * .2);
        const crack = Math.abs(Math.sin(a * 3 + NZ.n2(r * 6, 1) * 2)) < .012 && r > .25 ? .6 : 0;
        col = mix3(col, [30, 18, 9], crack);
        if (r > .97) col = mix3(col, [60, 38, 20], .6);
        return [col[0], col[1], col[2], 120 + ring * 60 - crack * 100];
      }, { bump: true });
      return { map: tex(p.c), bump: tex(p.b, 1, false) };
    });
  },
  felt(c = '#1e4a33', size = 512) {
    return texOnce('felt' + c, () => {
      const A = hex2rgb(c);
      const p = paint(size, (u, v) => {
        const n = NZ.fbm(u * 64, v * 64, 3, 64, 64), s = Math.random() * .12;
        const k = .82 + n * .3 + s;
        return [A[0] * k, A[1] * k, A[2] * k, 110 + n * 60 + s * 200];
      }, { bump: true });
      return { map: tex(p.c, 3), bump: tex(p.b, 3, false) };
    });
  },
  stone(c1 = '#8b8173', c2 = '#4c463f', size = 1024, blocks = 6) {
    return texOnce('stone' + c1 + blocks, () => {
      const A = hex2rgb(c1), B = hex2rgb(c2);
      const p = paint(size, (u, v) => {
        const row = Math.floor(v * blocks), off = row % 2 ? .5 / 2 : 0;
        const bw = 1 / (blocks / 2), bu = ((u + off) % bw) / bw, bv = (v * blocks) % 1;
        const id = Math.floor((u + off) / bw) * 17 + row * 31;
        const tone = NZ.n2(id * .37, id * .91, 256, 256);
        const n = NZ.fbm(u * 24, v * 24, 4, 24, 24);
        let col = mix3(B, A, clamp(tone * .6 + n * .6, 0, 1));
        const ex = Math.min(bu, 1 - bu) * bw * size, ey = Math.min(bv, 1 - bv) / blocks * size;
        const edge = Math.min(ex, ey);
        let bump = 150 + n * 70;
        if (edge < 5) { const k = 1 - edge / 5; col = mix3(col, [35, 32, 28], k * .8); bump = 150 - k * 130; }
        return [col[0], col[1], col[2], bump];
      }, { bump: true });
      return { map: tex(p.c), bump: tex(p.b, 1, false) };
    });
  },
  plaster(c = '#cdb898', size = 512) {
    return texOnce('plaster' + c, () => {
      const A = hex2rgb(c);
      const p = paint(size, (u, v) => {
        const n = NZ.fbm(u * 8, v * 8, 5, 8, 8), d = NZ.fbm(u * 3 + 5, v * 2, 3, 3, 2);
        const k = .72 + n * .35 - Math.max(0, d - .55) * .9;
        return [A[0] * k, A[1] * k * .98, A[2] * k * .95, 100 + n * 120];
      }, { bump: true });
      return { map: tex(p.c, 2), bump: tex(p.b, 2, false) };
    });
  },
  leather(size = 256) {
    return texOnce('leather', () => {
      const p = paint(size, (u, v) => {
        const n = NZ.fbm(u * 40, v * 40, 3, 40, 40), b = NZ.fbm(u * 5, v * 5, 3, 5, 5);
        const k = 200 + n * 55 - b * 50;
        return [k, k, k, 90 + n * 140];
      }, { bump: true });
      return { map: tex(p.c, 1), bump: tex(p.b, 1, false) };
    });
  },
  weave(size = 128) {
    return texOnce('weave', () => {
      const p = paint(size, (u, v, i, j) => {
        const a = Math.sin(i / size * TAU * 32) * .5 + .5, b = Math.sin(j / size * TAU * 32) * .5 + .5;
        const w = ((Math.floor(i / 4) + Math.floor(j / 4)) % 2) ? a : b;
        const n = NZ.fbm(u * 16, v * 16, 2, 16, 16);
        const k = 215 + w * 30 + n * 10;
        return [k, k, k, 80 + w * 140];
      }, { bump: true });
      return { map: tex(p.c, 6), bump: tex(p.b, 6, false) };
    });
  },
  bark(size = 256) {
    return texOnce('bark', () => {
      const p = paint(size, (u, v) => {
        const r = NZ.fbm(u * 18, v * 3, 4, 18, 3); const ridge = Math.abs(Math.sin((u * 18 + r * 3) * Math.PI));
        const k = 50 + ridge * 60 + r * 30;
        return [k * .95, k * .75, k * .55, 40 + ridge * 200];
      }, { bump: true });
      return { map: tex(p.c, 1), bump: tex(p.b, 1, false) };
    });
  },
  ground(c1 = '#4d6b2c', c2 = '#5b4630', size = 1024) {
    return texOnce('ground' + c1, () => {
      const A = hex2rgb(c1), B = hex2rgb(c2);
      const p = paint(size, (u, v) => {
        const n = NZ.fbm(u * 10, v * 10, 5, 10, 10), d = NZ.fbm(u * 3 + 7, v * 3, 3, 3, 3);
        const g = Math.random() * .08;
        let col = mix3(A, B, clamp((d - .45) * 3, 0, 1));
        col = col.map(x => x * (.75 + n * .45 + g));
        return [col[0], col[1], col[2], 90 + n * 120 + g * 160];
      }, { bump: true });
      return { map: tex(p.c, 10), bump: tex(p.b, 10, false) };
    });
  },
  cloth(c = '#efe7d6', size = 256) {
    return texOnce('cloth' + c, () => {
      const A = hex2rgb(c);
      const p = paint(size, (u, v, i, j) => {
        const w = ((i + j) % 4 < 2 ? 1 : 0) * .06, n = NZ.fbm(u * 12, v * 12, 3, 12, 12);
        const k = .9 + w + n * .12;
        return [A[0] * k, A[1] * k, A[2] * k, 120 + w * 900];
      }, { bump: true });
      return { map: tex(p.c, 4), bump: tex(p.b, 4, false) };
    });
  },
  straw(size = 256) {
    return texOnce('straw', () => {
      const p = paint(size, (u, v) => {
        const l = NZ.fbm(u * 2, v * 60, 3, 2, 60); const s = Math.sin(v * TAU * 40 + l * 8) * .5 + .5;
        return [205 * (.75 + l * .3), 168 * (.75 + l * .3), 88 * (.7 + s * .3), 80 + s * 150];
      }, { bump: true });
      return { map: tex(p.c, 2), bump: tex(p.b, 2, false) };
    });
  },
  metal(size = 256) {
    return texOnce('metal', () => {
      const p = paint(size, (u, v) => {
        const s = NZ.fbm(u * 2, v * 120, 2, 2, 120), k = 200 + s * 55;
        return [k, k, k, 100 + s * 100];
      }, { bump: true });
      return { rough: tex(p.c, 1, false), bump: tex(p.b, 1, false) };
    });
  },
  chain(size = 128) {
    return texOnce('chain', () => {
      const p = paint(size, (u, v, i, j) => {
        const cx = (i % 16) - 8, cy = (j % 12) - 6, off = Math.floor(j / 12) % 2 ? 8 : 0;
        const ring = Math.abs(Math.hypot(((i + off) % 16) - 8, cy * 1.3) - 5);
        const k = ring < 2 ? 230 - ring * 40 : 70;
        return [k, k, k, ring < 2 ? 230 - ring * 60 : 30];
      }, { bump: true });
      return { map: tex(p.c, 6), bump: tex(p.b, 6, false) };
    });
  },
};

/* ---------- material helpers: warm rim light on characters & props ---------- */
const RIM = { color: { value: new THREE.Color('#ffb070') }, strength: { value: 0.35 } };
function rimify(m, power = 2.4, k = 1) {
  m.onBeforeCompile = sh => {
    sh.uniforms.rimColor = RIM.color; sh.uniforms.rimStrength = RIM.strength;
    sh.uniforms.rimPower = { value: power }; sh.uniforms.rimK = { value: k };
    sh.fragmentShader = 'uniform vec3 rimColor; uniform float rimStrength, rimPower, rimK;\n' + sh.fragmentShader.replace('#include <lights_fragment_end>',
      '#include <lights_fragment_end>\n{ float rf = pow(1.0 - saturate(dot(normalize(normal), normalize(vViewPosition))), rimPower); totalEmissiveRadiance += rimColor * rf * rimStrength * rimK; }');
  };
  m.customProgramCacheKey = () => 'rim' + power;
  return m;
}
function M(color, rough = .6, opt = {}) {
  const { noRim, rimPower, rimK, ...rest } = opt;
  const m = new THREE.MeshStandardMaterial(Object.assign({ color, roughness: rough, metalness: 0 }, rest));
  return noRim ? m : rimify(m, rimPower || 2.4, rimK == null ? 1 : rimK);
}
function clothMat(color) { const w = T.weave(); return M(color, .82, { bumpMap: w.bump, bumpScale: .55 }); }
function metalMat(color, rough = .32) { const t = T.metal(); return M(color, rough, { metalness: 1, roughnessMap: t.rough, bumpMap: t.bump, bumpScale: .4, envMapIntensity: 1.2 }); }
function goldMat() { return metalMat('#d9a441', .26); }
const GEO = {};
function G(key, make) { return GEO[key] || (GEO[key] = make()); }
function mesh(geo, mat, cast = true, recv = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }
function lathe(pts, seg = 32, phiStart, phiLen) { return new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg, phiStart, phiLen); }

// merge static parts of a figure that share a material: far fewer draw calls per character
function mergeStatic(root) {
  const groups = [];
  root.traverse(o => { if (o.children && o.children.length) groups.push(o); });
  for (const g of groups) {
    const buckets = new Map();
    for (const c of g.children) {
      if (!c.isMesh || c.children.length || c.isInstancedMesh || Array.isArray(c.material) || c.userData.keep) continue;
      if (!buckets.has(c.material)) buckets.set(c.material, []);
      buckets.get(c.material).push(c);
    }
    for (const [mat, list] of buckets) {
      if (list.length < 2) continue;
      try {
        const geos = list.map(m => { m.updateMatrix(); let gg = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone(); for (const k of Object.keys(gg.attributes)) if (!['position', 'normal', 'uv'].includes(k)) gg.deleteAttribute(k); gg.applyMatrix4(m.matrix); return gg; });
        const merged = mergeGeometries(geos, false);
        geos.forEach(x => x.dispose());
        if (!merged) continue;
        const mm = new THREE.Mesh(merged, mat); mm.userData.merged = true;
        mm.castShadow = list.some(m => m.castShadow); mm.receiveShadow = true; mm.renderOrder = Math.max(...list.map(m => m.renderOrder));
        for (const m of list) g.remove(m);
        g.add(mm);
      } catch (e) { console.warn('merge skipped', e); }
    }
  }
}
