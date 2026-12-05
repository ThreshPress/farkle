const FK = require('../game-src/logic.js');
const assert = require('assert');
const S = FK.score;
// Kingdom
assert.equal(S([1], 'kingdom'), 100);
assert.equal(S([5], 'kingdom'), 50);
assert.equal(S([1, 1, 1], 'kingdom'), 1000);
assert.equal(S([1, 1, 1, 1], 'kingdom'), 2000);
assert.equal(S([2, 2, 2, 2, 2, 2], 'kingdom'), 1600);
assert.equal(S([1, 2, 3, 4, 5], 'kingdom'), 500);
assert.equal(S([2, 3, 4, 5, 6], 'kingdom'), 750);
assert.equal(S([1, 2, 3, 4, 5, 6], 'kingdom'), 1500);
assert.equal(S([1, 2, 3, 4, 5, 5], 'kingdom'), 550);
assert.equal(S([2, 3], 'kingdom'), -1);
assert.equal(S([1, 2], 'kingdom'), -1);
assert.equal(S([5, 5, 1], 'kingdom'), 200);
assert.equal(S([2, 2, 3, 3, 6, 6], 'kingdom'), -1);
// Classic
assert.equal(S([1, 1, 1, 1], 'classic'), 1100);
assert.equal(S([4, 4, 4, 4], 'classic'), 1000);
assert.equal(S([2, 2, 3, 3, 6, 6], 'classic'), 1500);
assert.equal(S([2, 2, 2, 6, 6, 6], 'classic'), 2500);
assert.equal(S([3, 3, 3, 3, 2, 2], 'classic'), 1500);
assert.equal(S([1, 2, 3, 4, 5], 'classic'), -1);
assert.equal(FK.hasScore([2, 2, 3, 3, 4, 4], 'classic'), true);
assert.equal(FK.hasScore([2, 2, 3, 3, 4, 4], 'kingdom'), false);
assert.equal(FK.hasScore([2, 3, 4, 6, 6, 2], 'kingdom'), false);
for (const rs of ['kingdom', 'classic']) console.log(rs, [1, 2, 3, 4, 5, 6].map(n => (FK.farkleChance(n, rs) * 100).toFixed(1) + '%').join(' '));
// loaded dice distributions
const rng = FK.seeded(42);
for (const id of ['std', 'lucky', 'devil', 'saint']) {
  const c = [0, 0, 0, 0, 0, 0, 0]; for (let i = 0; i < 60000; i++) c[FK.rollDie(id, true, rng)]++;
  console.log(id, c.slice(1).map(x => (x / 600).toFixed(1)).join(' '));
}
// full bot games
let turns = 0, games = 0;
const modes = [{ target: 2000 }, { target: 5000 }, { target: 10000 }, { target: 0, rounds: 5 }];
for (const rules of ['kingdom', 'classic']) for (const m of modes) for (const extra of [{}, { minOpen: true, threeFarkle: true }, { finalRound: false }]) {
  for (let g = 0; g < 40; g++) {
    const r = FK.seeded(1000 + g * 7 + turns);
    const pl = [0, 1, 2, 3].map(i => ({ id: 'p' + i, name: 'B' + i, kind: 'b', loadout: i === 0 ? ['devil', 'std', 'std', 'std', 'std', 'std'] : ['std', 'std', 'std', 'std', 'std', 'std'] }));
    const game = new FK.Game(Object.assign({ rules }, m, extra), pl, r);
    let guard = 0;
    while (!game.over && guard++ < 5000) {
      const d = FK.botDecide(game, 1);
      if (game.t.ph === 'roll' || game.t.ph === 'choose') {
        if (d.act === 'bank') { const b = game.bank(d.sel); assert(b, 'bank failed ' + JSON.stringify(game.t) + JSON.stringify(d)); game.endTurn(); turns++; }
        else { const res = game.roll(d.sel); assert(res, 'roll failed ' + JSON.stringify(game.t) + ' ' + JSON.stringify(d)); const s = game.settle(); if (s === 'farkle') { game.endTurn(); turns++; } }
      } else throw new Error('bad phase ' + game.t.ph);
    }
    assert(game.over, 'game did not finish');
    assert(game.winners.length >= 1);
    const rw = FK.rewards(game, r);
    for (const w of game.winners) assert(rw[game.p[w].id].item, 'winner has item');
    games++;
  }
}
console.log('games', games, 'avg turns', (turns / games).toFixed(1));
console.log('ok');
