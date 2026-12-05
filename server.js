'use strict';
// Farkle: Tavern Dice, standalone server. Zero dependencies (Node 18+).
// Serves the game and relays "presence" between the host screen and phones over WebSockets.
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const PORT = +process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MAX_ROOMS = 500, MAX_PEERS = 16, MAX_MSG = 256 * 1024, MSG_PER_SEC = 40;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };

/* ---------- static files ---------- */
const cache = new Map();
function load(file) {
  let c = cache.get(file);
  if (c) return c;
  const buf = fs.readFileSync(file);
  c = { buf, gz: buf.length > 1024 ? zlib.gzipSync(buf, { level: 9 }) : null };
  cache.set(file, c);
  return c;
}
const server = http.createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok'); }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  let p = decodeURIComponent(url.pathname);
  if (p.endsWith('/')) p += 'index.html';
  const file = path.normalize(path.join(PUBLIC, p));
  if (!file.startsWith(PUBLIC + path.sep) || !fs.existsSync(file) || !fs.statSync(file).isFile()) { res.writeHead(404, { 'Content-Type': 'text/plain' }); return res.end('Not found'); }
  const c = load(file);
  const h = { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': file.endsWith('.html') ? 'no-cache' : 'public, max-age=3600', 'X-Content-Type-Options': 'nosniff' };
  let body = c.buf;
  if (c.gz && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = c.gz; h['Content-Encoding'] = 'gzip'; }
  h['Content-Length'] = body.length; h.Vary = 'Accept-Encoding';
  res.writeHead(200, h);
  res.end(req.method === 'HEAD' ? undefined : body);
});

/* ---------- minimal RFC 6455 WebSocket ---------- */
const GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11';
function frame(op, payload) {
  const len = payload.length;
  let head;
  if (len < 126) head = Buffer.from([0x80 | op, len]);
  else if (len < 65536) { head = Buffer.alloc(4); head[0] = 0x80 | op; head[1] = 126; head.writeUInt16BE(len, 2); }
  else { head = Buffer.alloc(10); head[0] = 0x80 | op; head[1] = 127; head.writeBigUInt64BE(BigInt(len), 2); }
  return Buffer.concat([head, payload]);
}

class Conn {
  constructor(sock, room, id) {
    this.sock = sock; this.room = room; this.id = id; this.buf = Buffer.alloc(0);
    this.frags = []; this.fragLen = 0; this.fragOp = 0; this.alive = true; this.closed = false;
    this.win = Date.now(); this.count = 0;
    sock.on('data', d => this.onData(d));
    sock.on('close', () => this.onClose());
    sock.on('error', () => this.onClose());
    sock.setNoDelay(true);
  }
  send(op, payload) { if (!this.closed && this.sock.writable) this.sock.write(frame(op, payload)); }
  sendText(s) { this.send(1, Buffer.from(s)); }
  close(code = 1000) { if (this.closed) return; const b = Buffer.alloc(2); b.writeUInt16BE(code); try { this.send(8, b); this.sock.end(); } catch (e) { } this.onClose(); }
  onData(d) {
    this.buf = Buffer.concat([this.buf, d]);
    if (this.buf.length > MAX_MSG * 2) return this.close(1009);
    for (;;) {
      const b = this.buf;
      if (b.length < 2) return;
      const fin = !!(b[0] & 0x80), op = b[0] & 0x0f, masked = !!(b[1] & 0x80);
      let len = b[1] & 0x7f, off = 2;
      if (len === 126) { if (b.length < 4) return; len = b.readUInt16BE(2); off = 4; }
      else if (len === 127) { if (b.length < 10) return; const big = b.readBigUInt64BE(2); if (big > BigInt(MAX_MSG)) return this.close(1009); len = Number(big); off = 10; }
      if (!masked) return this.close(1002);
      if (len > MAX_MSG) return this.close(1009);
      if (b.length < off + 4 + len) return;
      const mask = b.subarray(off, off + 4), data = Buffer.from(b.subarray(off + 4, off + 4 + len));
      for (let i = 0; i < len; i++) data[i] ^= mask[i & 3];
      this.buf = b.subarray(off + 4 + len);
      if (op >= 8) {
        if (op === 8) return this.close(1000);
        if (op === 9) this.send(10, data);
        if (op === 10) this.alive = true;
        continue;
      }
      if (op !== 0) { this.fragOp = op; this.frags = []; this.fragLen = 0; }
      this.frags.push(data); this.fragLen += len;
      if (this.fragLen > MAX_MSG) return this.close(1009);
      if (fin) { const msg = Buffer.concat(this.frags); this.frags = []; this.fragLen = 0; if (this.fragOp === 1) this.onMessage(msg.toString('utf8')); }
    }
  }
  onMessage(text) {
    const now = Date.now();
    if (now - this.win > 1000) { this.win = now; this.count = 0; }
    if (++this.count > MSG_PER_SEC) return; // drop floods quietly
    let m; try { m = JSON.parse(text); } catch (e) { return; }
    if (!m || typeof m !== 'object') return;
    this.alive = true;
    if (m.t === 'p' && m.d && typeof m.d === 'object') { this.room.set(this.id, m.d); }
  }
  onClose() { if (this.closed) return; this.closed = true; this.room.drop(this.id); try { this.sock.destroy(); } catch (e) { } }
}

class Room {
  constructor(name) { this.name = name; this.peers = new Map(); this.timer = null; }
  add(conn) { this.peers.set(conn.id, { conn, presence: null }); }
  set(id, presence) { const p = this.peers.get(id); if (!p) return; p.presence = presence; this.queue(); }
  drop(id) { if (!this.peers.delete(id)) return; if (!this.peers.size) rooms.delete(this.name); else this.queue(); }
  queue() { if (this.timer) return; this.timer = setTimeout(() => { this.timer = null; this.flush(); }, 40); }
  flush() {
    const list = [];
    for (const [id, p] of this.peers) if (p.presence) list.push({ id, presence: p.presence });
    const json = JSON.stringify({ t: 'peers', peers: list });
    for (const [id, p] of this.peers) p.conn.sendText(json.slice(0, -1) + ',"me":"' + id + '"}');
  }
}
const rooms = new Map();

server.on('upgrade', (req, sock) => {
  const url = new URL(req.url, 'http://x');
  const name = (url.searchParams.get('room') || '').toLowerCase();
  const key = req.headers['sec-websocket-key'];
  if (url.pathname !== '/ws' || !key || !/^[a-z0-9-]{1,40}$/.test(name)) { sock.end('HTTP/1.1 400 Bad Request\r\n\r\n'); return; }
  let room = rooms.get(name);
  if (!room) { if (rooms.size >= MAX_ROOMS) { sock.end('HTTP/1.1 503 Service Unavailable\r\n\r\n'); return; } room = new Room(name); rooms.set(name, room); }
  if (room.peers.size >= MAX_PEERS) { sock.end('HTTP/1.1 503 Service Unavailable\r\n\r\n'); return; }
  const accept = crypto.createHash('sha1').update(key + GUID).digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + accept + '\r\n\r\n');
  const conn = new Conn(sock, room, crypto.randomBytes(6).toString('hex'));
  room.add(conn);
  room.queue();
});

// Keep connections alive through proxies and clear dead ones.
setInterval(() => {
  for (const room of rooms.values()) for (const { conn } of room.peers.values()) {
    if (!conn.alive) { conn.close(1001); continue; }
    conn.alive = false; conn.send(9, Buffer.alloc(0));
  }
}, 25000).unref();

if (require.main === module) server.listen(PORT, '0.0.0.0', () => console.log('Farkle server on :' + PORT));
module.exports = { server, rooms };
