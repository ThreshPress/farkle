
/* ===================== EFFECTS ===================== */
const NOISE_GLSL = `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }`;
const FX_TIME = { value: 0 };
const PIXR = { value: 1 };
function flameMaterial(seed = Math.random() * 10, hot = 1) {
  return new THREE.ShaderMaterial({
    uniforms: { time: FX_TIME, seed: { value: seed }, hot: { value: hot } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: NOISE_GLSL + `
uniform float time, seed, hot; varying vec2 vUv;
void main(){
  vec2 p = vUv - vec2(.5,.14);
  float n = vnoise(vec2(p.x*5., p.y*4. - time*4.5 + seed));
  float n2 = vnoise(vec2(p.x*9.+seed, p.y*7. - time*7.));
  p.x += (n-.5)*.22*vUv.y + (n2-.5)*.06;
  float h = clamp(p.y/.78, 0., 1.);
  float w = .23 * (1. - pow(h, 1.6)) * (.55 + .45*smoothstep(-.14, .08, p.y));
  float d = abs(p.x) / max(w, .001);
  float a = smoothstep(1., .15, d) * smoothstep(-.14, 0., p.y) * (1. - smoothstep(.55, .86, p.y + (n-.5)*.15));
  vec3 edge = vec3(.95,.28,.04), mid = vec3(1.,.62,.16), core = vec3(1.,.95,.8);
  vec3 c = mix(edge, mid, smoothstep(0., .7, 1.-d));
  c = mix(c, core, smoothstep(.5, 1., 1.-d) * (1. - smoothstep(0., .45, h)));
  c += vec3(.1,.25,1.) * smoothstep(.3,1.,1.-d) * (1.-smoothstep(-.1,.05,p.y)) * .6;
  gl_FragColor = vec4(c * a * 2.6 * hot, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  });
}
function makeFlame(h = 1, hot = 1) {
  const m = new THREE.Mesh(G('flameG', () => new THREE.PlaneGeometry(1, 1.6).translate(0, .62, 0)), flameMaterial(Math.random() * 10, hot));
  m.scale.setScalar(h); m.userData.billboard = true; m.renderOrder = 5;
  return m;
}
// rising fire / ember particles, animated on the GPU
function makeFire(opt = {}) {
  const n = opt.count || 60, life = opt.life || 1.2;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), seed = new Float32Array(n), off = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { seed[i] = Math.random(); const a = Math.random() * TAU, r = Math.sqrt(Math.random()); off[i * 3] = Math.cos(a) * r; off[i * 3 + 1] = Math.random() * .3; off[i * 3 + 2] = Math.sin(a) * r; }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  g.setAttribute('aOff', new THREE.BufferAttribute(off, 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: FX_TIME, pixr: PIXR, size: { value: opt.size || 3 }, life: { value: life }, rise: { value: opt.rise || 4 }, spread: { value: opt.spread || 1 }, c1: { value: new THREE.Color(opt.c1 || '#fff2b0') }, c2: { value: new THREE.Color(opt.c2 || '#ff3a0a') }, gain: { value: opt.gain || 2.4 }, swirl: { value: opt.swirl || .3 } },
    vertexShader: `uniform float time, size, life, rise, spread, pixr, swirl; attribute float aSeed; attribute vec3 aOff; varying float vT;
void main(){ float t = fract(time/life + aSeed); vT = t;
  vec3 p = position + aOff*spread*(1. - t*.7) + vec3(sin(time*2.3 + aSeed*40.)*swirl*t, t*rise*(.7+aSeed*.6), cos(time*1.9 + aSeed*30.)*swirl*t);
  vec4 mv = modelViewMatrix * vec4(p,1.);
  gl_PointSize = size * (1. - t*.55) * pixr * (220. / max(1., -mv.z));
  gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 c1, c2; uniform float gain; varying float vT;
void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r); a *= (1. - vT) * smoothstep(0., .08, vT);
  gl_FragColor = vec4(mix(c1, c2, smoothstep(0., .7, vT)) * a * gain, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, mat); p.frustumCulled = false;
  return p;
}
// drifting motes / fireflies / pollen
function makeMotes(opt = {}) {
  const n = opt.count || 80, R = opt.radius || 20, H = opt.height || 14;
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), seed = new Float32Array(n);
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = (opt.inner || 0) + Math.sqrt(Math.random()) * (R - (opt.inner || 0)); pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = (opt.y0 || 0) + Math.random() * H; pos[i * 3 + 2] = Math.sin(a) * r; seed[i] = Math.random(); }
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: FX_TIME, pixr: PIXR, size: { value: opt.size || 1.2 }, col: { value: new THREE.Color(opt.color || '#ffe3a8') }, gain: { value: opt.gain || 1.2 }, blink: { value: opt.blink || 0 }, drift: { value: opt.drift || 1 } },
    vertexShader: `uniform float time, size, pixr, blink, drift; attribute float aSeed; varying float vA;
void main(){ vec3 p = position + vec3(sin(time*.3 + aSeed*50.)*1.5, sin(time*.4 + aSeed*20.)*1.2, cos(time*.25 + aSeed*70.)*1.5) * drift;
  vA = blink > 0. ? pow(max(0., sin(time*(1.2+aSeed*1.5) + aSeed*60.)), 6.) : .55 + .45*sin(time*1.3 + aSeed*40.);
  vec4 mv = modelViewMatrix * vec4(p,1.);
  gl_PointSize = size * pixr * (220. / max(1., -mv.z));
  gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 col; uniform float gain; varying float vA;
void main(){ float r = length(gl_PointCoord - .5); float a = smoothstep(.5, 0., r) * vA; gl_FragColor = vec4(col * a * gain, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const p = new THREE.Points(g, mat); p.frustumCulled = false;
  return p;
}
// CPU particle bursts: confetti, gold sparks, coins
class Bursts {
  constructor(scene) {
    this.max = 700; this.n = 0;
    const g = new THREE.BufferGeometry();
    this.pos = new Float32Array(this.max * 3); this.col = new Float32Array(this.max * 3); this.sz = new Float32Array(this.max);
    this.vel = new Float32Array(this.max * 3); this.life = new Float32Array(this.max); this.age = new Float32Array(this.max); this.grav = new Float32Array(this.max);
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(this.sz, 1));
    const mat = new THREE.ShaderMaterial({
      uniforms: { pixr: PIXR },
      vertexShader: `uniform float pixr; attribute float aSize; attribute vec3 color; varying vec3 vC; void main(){ vC = color; vec4 mv = modelViewMatrix*vec4(position,1.); gl_PointSize = aSize*pixr*(220./max(1.,-mv.z)); gl_Position = projectionMatrix*mv; }`,
      fragmentShader: `varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5); float a = smoothstep(.5,.15,r); if (a < .01) discard; gl_FragColor = vec4(vC*a, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(g, mat); this.points.frustumCulled = false; scene.add(this.points);
  }
  emit(at, count, opt = {}) {
    const cols = (opt.colors || ['#ffd36a', '#ffb02e', '#fff1c0']).map(c => new THREE.Color(c));
    for (let k = 0; k < count; k++) {
      const i = this.n < this.max ? this.n++ : Math.floor(Math.random() * this.max);
      const a = Math.random() * TAU, up = rand(opt.upMin || 6, opt.upMax || 16), sp = rand(1, opt.speed || 7);
      this.pos.set([at.x + rand(-.3, .3), at.y + rand(0, .4), at.z + rand(-.3, .3)], i * 3);
      this.vel.set([Math.cos(a) * sp, up, Math.sin(a) * sp], i * 3);
      const c = pick(cols), g = opt.gain || 2.2; this.col.set([c.r * g, c.g * g, c.b * g], i * 3);
      this.sz[i] = rand(opt.sMin || 1.2, opt.sMax || 2.6); this.life[i] = rand(opt.lMin || .9, opt.lMax || 1.8); this.age[i] = 0; this.grav[i] = opt.gravity == null ? 18 : opt.gravity;
    }
  }
  update(dt) {
    let alive = 0;
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] >= this.life[i]) { this.sz[i] = 0; continue; }
      alive++;
      this.age[i] += dt; const k = i * 3;
      this.vel[k + 1] -= this.grav[i] * dt; this.vel[k] *= .985; this.vel[k + 2] *= .985;
      this.pos[k] += this.vel[k] * dt; this.pos[k + 1] += this.vel[k + 1] * dt; this.pos[k + 2] += this.vel[k + 2] * dt;
      if (this.pos[k + 1] < .1 && this.vel[k + 1] < 0) { this.pos[k + 1] = .1; this.vel[k + 1] *= -.3; }
      const f = 1 - this.age[i] / this.life[i]; if (f < .3) this.sz[i] *= .96;
    }
    if (!alive) this.n = 0;
    const g = this.points.geometry; g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; g.attributes.aSize.needsUpdate = true;
  }
}
// gradient sky dome
function skyDome(top, mid, bot, r = 600) {
  const m = new THREE.ShaderMaterial({
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bot) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top, mid, bot; varying vec3 vP; void main(){ float h = vP.y; vec3 c = h > 0. ? mix(mid, top, pow(clamp(h,0.,1.), .55)) : mix(mid, bot, pow(clamp(-h*3.,0.,1.), .7)); gl_FragColor = vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16), m); s.renderOrder = -10;
  return s;
}
function glowSprite(color, size, gain = 1.5) {
  const c = canvas(128), x = c.getContext('2d');
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.25, 'rgba(255,255,255,.45)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  const m = new THREE.SpriteMaterial({ map: t, color: new THREE.Color(color).multiplyScalar(gain), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false });
  const s = new THREE.Sprite(m); s.scale.setScalar(size);
  return s;
}
function cloudSprite(size) {
  const c = canvas(256), x = c.getContext('2d');
  for (let i = 0; i < 14; i++) {
    const cx = 60 + Math.random() * 136, cy = 110 + Math.random() * 50 - Math.abs(cx - 128) * .25, r = 30 + Math.random() * 40;
    const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, TAU); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, color: '#ffffff' }));
  s.scale.set(size, size * .55, 1);
  return s;
}
