'use strict';
// Run with: node test/server.test.js   (needs Node 22+ for the built-in WebSocket client)
const assert = require('assert');
const { server, rooms } = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
function client(port, room) {
  return new Promise((res, rej) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?room=${room}`);
    const c = { ws, last: null, n: 0 };
    ws.onmessage = e => { c.last = JSON.parse(e.data); c.n++; c.me = c.last.me; };
    ws.onopen = () => res(c); ws.onerror = () => rej(new Error('ws error'));
  });
}
server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  try {
    let r = await fetch(`http://127.0.0.1:${port}/`); assert.equal(r.status, 200);
    assert((await r.text()).includes('Farkle')); 
    assert.equal((await fetch(`http://127.0.0.1:${port}/room.js`)).status, 200);
    assert.equal((await fetch(`http://127.0.0.1:${port}/healthz`)).status, 200);
    assert.equal((await fetch(`http://127.0.0.1:${port}/..%2fserver.js`)).status, 404);
    assert.equal((await fetch(`http://127.0.0.1:${port}/%2e%2e/server.js`)).status, 404);

    const host = await client(port, 'farkle-abcd'), p1 = await client(port, 'farkle-abcd'), other = await client(port, 'farkle-zzzz');
    host.ws.send(JSON.stringify({ t: 'p', d: { app: 'farkle', role: 'host', code: 'ABCD', s: { v: 1 } } }));
    p1.ws.send(JSON.stringify({ t: 'p', d: { app: 'farkle', role: 'player', code: 'ABCD', cid: 'x' } }));
    other.ws.send(JSON.stringify({ t: 'p', d: { role: 'player', code: 'ZZZZ' } }));
    await wait(150);
    const roles = c => c.last.peers.filter(p => p.id !== c.me).map(p => p.presence.role);
    assert.deepEqual(roles(host), ['player']); assert.deepEqual(roles(p1), ['host']); assert.deepEqual(roles(other), []);
    // update flows through
    host.ws.send(JSON.stringify({ t: 'p', d: { app: 'farkle', role: 'host', code: 'ABCD', s: { v: 2 } } }));
    await wait(150);
    assert.equal(p1.last.peers.find(p => p.presence.role === 'host').presence.s.v, 2);
    // garbage and floods don't crash
    p1.ws.send('not json'); p1.ws.send('{"t":"p","d":5}');
    for (let i = 0; i < 200; i++) p1.ws.send(JSON.stringify({ t: 'p', d: { role: 'player', i } }));
    await wait(150);
    // big message (126+/64k path)
    await wait(1100);
    const big = { role: 'player', blob: 'x'.repeat(100000) };
    p1.ws.send(JSON.stringify({ t: 'p', d: big })); await wait(200);
    assert.equal(host.last.peers.find(p => p.presence.role === 'player').presence.blob.length, 100000);
    // disconnect drops the peer
    p1.ws.close(); await wait(200);
    assert.deepEqual(roles(host), []);
    host.ws.close(); other.ws.close(); await wait(150);
    assert.equal(rooms.size, 0);
    // bad room name rejected
    await new Promise(res => { const w = new WebSocket(`ws://127.0.0.1:${port}/ws?room=BAD!!`); w.onerror = () => res(); w.onopen = () => { assert.fail('should reject'); }; });
    // peer cap
    const many = []; for (let i = 0; i < 16; i++) many.push(await client(port, 'full'));
    await new Promise(res => { const w = new WebSocket(`ws://127.0.0.1:${port}/ws?room=full`); w.onerror = () => res(); w.onopen = () => assert.fail('should be full'); });
    many.forEach(m => m.ws.close());
    console.log('server tests passed');
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
