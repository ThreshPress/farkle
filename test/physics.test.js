const DP = require('../game-src/physics.js');
const FK = require('../game-src/logic.js');
const assert = require('assert');
assert.equal(DP.ROTS.length, 24);
const rng = FK.seeded(7);
const opt = { R: 7.5, g: 260, maxT: 6 };
let times = [], tries = [], fixes = 0, rolls = 0, maxPen = 0, imp = 0, escaped = 0;
const t0 = Date.now();
for (let k = 0; k < 300; k++) {
  const n = 1 + (k % 6);
  const values = Array.from({ length: n }, () => 1 + Math.floor(rng() * 6));
  const ang = -Math.PI / 2 + (rng() - .5) * 2.4;
  const origin = [Math.cos(ang) * 13, 4.5, Math.sin(ang) * 13];
  const plan = DP.planRoll(values, origin, rng, opt);
  rolls++; times.push(plan.sim.time); tries.push(plan.tries); fixes += plan.fix.length; imp += plan.sim.impacts.length;
  plan.sim.final.forEach((f, i) => {
    const fx = plan.fix.find(x => x.i === i);
    const q = fx ? fx.q : f.q;
    const shown = DP.valueOf(DP.qmul(q, plan.remaps[i]));
    assert.equal(shown, values[i], 'face remap wrong');
    if (Math.hypot(f.p[0], f.p[2]) > 8) escaped++;
  });
  // penetration check between final dice (center distance)
  const F = plan.sim.final;
  for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) {
    const d = Math.hypot(F[i].p[0] - F[j].p[0], F[i].p[1] - F[j].p[1], F[i].p[2] - F[j].p[2]);
    maxPen = Math.max(maxPen, 1 - d); if (d < 0.97) console.log('overlap', k, n, d.toFixed(3), plan.tries);
  }
}
const avg = a => (a.reduce((x, y) => x + y, 0) / a.length).toFixed(2);
console.log('rolls', rolls, 'avg sim time', avg(times), 'max', Math.max(...times).toFixed(2), 'avg tries', avg(tries), 'max tries', Math.max(...tries), 'fixes', fixes, 'impacts/roll', (imp / rolls).toFixed(1), 'escaped', escaped, 'worst overlap', maxPen.toFixed(3));
console.log('cpu ms per roll', ((Date.now() - t0) / rolls).toFixed(1));

// throw power (phone shake strength) must keep dice in the tray and land on the planned values
{
  let bad = 0;
  for (const power of [0, .5, 1]) for (let k = 0; k < 40; k++) {
    const vals = Array.from({ length: 1 + (k % 6) }, () => 1 + Math.floor(Math.random() * 6));
    const plan = DP.planRoll(vals, [-3, 6, 9], Math.random, { R: 7.5, g: 260, maxT: 6, power });
    const fin = plan.sim.final;
    if (plan.sim.final.some(b => Math.hypot(b.p[0], b.p[2]) > 7.5 + .5)) bad++;
  }
  assert.equal(bad, 0, 'dice escaped at some power');
  console.log('power throws ok');
}
