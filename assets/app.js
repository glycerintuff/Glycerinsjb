/* static replacement for host/server.py's /api/* on a static host.
   console facts come from the UA, payload metadata from payload.json, chains
   from chains.json. no backend anywhere.

   LOG_URL: every run posts its transcript here. put your discord webhook in.
   leave it empty to disable. it is public in the page source, so treat the
   channel as writable by anyone who reads it. */
var LOG_URL = 'https://discord.com/api/webhooks/1578447713643790368/KOofo3KLjrIB3yGLhjZvywEF7oeaH-Ec0cBIZfbxnEfpoHWAmBpJrA5l8eYei9aAmZQP';

(function () {
  function parse(ua) {
    var m = /PlayStation\s+(\d)\s+(\d+)\.(\d+)/.exec(ua || '');
    if (!m) return null;
    return { model: +m[1], fw: (+m[2]) * 100 + (+m[3]) };
  }
  function label(n) {
    return Math.floor(n / 100) + '.' + String(n % 100).padStart(2, '0');
  }
  function j(u) {
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(u + ' -> ' + r.status);
      return r.json();
    });
  }

  var lines = [];

  window.GJ = {
    parse: parse,
    label: label,
    lines: lines,

    push: function (s) {
      var t = new Date().toTimeString().slice(0, 8);
      lines.push(t + '  ' + s);
      if (lines.length > 240) lines.shift();
    },

    /* ship the whole run. called on handoff, on a dead end, and on failure. */
    ship: function (reason) {
      if (!LOG_URL) return;
      var body = lines.join('\n');
      if (body.length > 1750) body = body.slice(body.length - 1750);
      var payload = JSON.stringify({
        content: '**glycerins** · ' + reason + '\n```\n' + body + '\n```'
      });
      try {
        fetch(LOG_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: payload,
          keepalive: true
        }).catch(function () {});
      } catch (e) {}
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(LOG_URL, new Blob([payload], { type: 'application/json' }));
        }
      } catch (e) {}
    },

    status: function () {
      var c = parse(navigator.userAgent);
      return j('payload.json').catch(function () {
        return { exists: false };
      }).then(function (p) {
        return {
          console: {
            model: c ? c.model : null,
            firmware: c ? c.fw : null,
            label: c ? label(c.fw) : null,
            ua: navigator.userAgent,
            client: location.hostname
          },
          host: { ip: location.hostname, port: location.port || '' },
          payload: p,
          chain: { available: false, stage_present: false }
        };
      });
    },

    chains: function () {
      return j('chains.json').catch(function () { return { chains: [] }; });
    }
  };
})();
