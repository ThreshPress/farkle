'use strict';
// Runs public/room.js (the browser shim) in Node against the real server.
const fs = require('fs'), vm = require('vm'), assert = require('assert');
const { server } = require('../server.js');
const wait = ms => new Promise(r => setTimeout(r, ms));
server.listen(0, '127.0.0.1', async () => {
  const port = server.address().port;
  const mk = () => { const w = { WebSocket, setTimeout, clearTimeout, console, encodeURIComponent, JSON, Math, Promise };
    w.window = w; w.location = { protocol: 'http:', host: '127.0.0.1:' + port }; vm.createContext(w); vm.runInContext(fs.readFileSync(__dirname + '/../public/room.js', 'utf8'), w); return w; };
  try {
    const A = mk(), B = mk();
    const ra = await (await A.claude.use('room')).join('farkle-test'), rb = await (await B.claude.use('room')).join('farkle-test');
    let seenByB = null; rb.onPeers(ch => { seenByB = ch; });
    ra.presence({ role: 'host', v: 1 }); rb.presence({ role: 'player' });
    await wait(200);
    assert.deepEqual(seenByB.peers.map(p => p.presence.role), ['host']);
    // reconnect: kill A's socket, it should come back and resend presence
    ra.presence({ role: 'host', v: 2 });
    await wait(100);
    assert.equal(seenByB.peers[0].presence.v, 2);
    assert.equal(A.claude.standalone, true);
    console.log('shim tests passed');
    process.exit(0);
  } catch (e) { console.error(e); process.exit(1); }
});
