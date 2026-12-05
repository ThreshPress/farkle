/* Browser side of the standalone server: implements the small "room" API the game expects
   (window.claude.use('room') -> join(name) -> presence(obj) / onPeers(cb, onError)) over a WebSocket. */
(function () {
  if (window.claude && window.claude.use) return;
  function open(name) {
    var h = { cbs: [], errs: [], last: null, ws: null, tries: 0, dead: false, me: null, everOpen: false, errTimer: null };
    function url() { return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws?room=' + encodeURIComponent(name); }
    function connect(first) {
      return new Promise(function (resolve, reject) {
        var ws;
        try { ws = new WebSocket(url()); } catch (e) { reject(e); return; }
        h.ws = ws; var settled = false;
        var to = setTimeout(function () { if (!settled) { settled = true; try { ws.close(); } catch (e) { } reject(new Error('timeout')); } }, 8000);
        ws.onopen = function () {
          clearTimeout(to); h.everOpen = true; h.tries = 0; clearTimeout(h.errTimer);
          if (h.last) ws.send(JSON.stringify({ t: 'p', d: h.last }));
          if (!settled) { settled = true; resolve(); }
        };
        ws.onmessage = function (ev) {
          var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
          if (m.t !== 'peers') return;
          h.me = m.me;
          var peers = m.peers.filter(function (p) { return p.id !== m.me; });
          h.cbs.forEach(function (cb) { try { cb({ peers: peers }); } catch (e) { console.error(e); } });
        };
        ws.onclose = function () {
          clearTimeout(to);
          if (!settled) { settled = true; reject(new Error('closed')); return; }
          if (h.dead) return;
          h.errTimer = setTimeout(function () { h.errs.forEach(function (f) { try { f(); } catch (e) { } }); }, 4000);
          var delay = Math.min(8000, 400 * Math.pow(2, h.tries++));
          setTimeout(function () { if (!h.dead) connect(false).catch(function () { }); }, delay);
        };
        ws.onerror = function () { };
      });
    }
    var api = {
      presence: function (obj) {
        h.last = obj;
        if (h.ws && h.ws.readyState === 1) h.ws.send(JSON.stringify({ t: 'p', d: obj }));
        return Promise.resolve();
      },
      onPeers: function (cb, onErr) { h.cbs.push(cb); if (onErr) h.errs.push(onErr); },
      leave: function () { h.dead = true; try { h.ws.close(); } catch (e) { } },
    };
    return connect(true).then(function () { return api; });
  }
  var room = { join: function (name) { return open(name); } };
  window.claude = { standalone: true, use: function (cap) { return Promise.resolve(cap === 'room' ? room : null); } };
})();
