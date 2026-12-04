/* static replacement for host/server.py's /api/* on a static host.
   console facts come from the UA, payload metadata from payload.json, chains
   from chains.json. no backend anywhere.

   LOG_URL  : run transcripts. exactly one message per console, no chunk spam.
   DUMP_URL : the inventory page. one .txt attachment per console.

   both are public in the page source, so treat the channels as writable by
   anyone who reads them. */

var LOG_URL = 'https://discord.com/api/webhooks/1578447713643790368/KOofo3KLjrIB3yGLhjZvywEF7oeaH-Ec0cBIZfbxnEfpoHWAmBpJrA5l8eYei9aAmZQP';
var DUMP_URL = 'https://discord.com/api/webhooks/1578463394648825996/FyNtxh0GrK8Amz9sJOlkreg3T0TuKdHd18NAPTbKV89eu5q46EMCsnKIYGuBD9Xqs88q';

(function () {
  var NL = String.fromCharCode(10);

  function parse(ua) {
    /* real consoles send "PlayStation 4/14.04" (slash). some tools send
       "PlayStation 4 14.04" (space). accept both, plus the leading
       "PlayStation;" that the console puts in front of it. */
    var m = /PlayStation\s+(\d)\s*[\/\s]\s*(\d+)\.(\d+)/.exec(ua || '');
    if (!m) return null;
    return { model: +m[1], fw: (+m[2]) * 100 + (+m[3]) };
  }

  function label(n) {
    var whole = Math.floor(n / 100), frac = n % 100;
    return whole + '.' + (frac < 10 ? '0' + frac : '' + frac);
  }

  function j(u) {
    return fetch(u, { cache: 'no-store' }).then(function (r) {
      if (!r.ok) throw new Error(u + ' -> ' + r.status);
      return r.json();
    });
  }

  function glInfo() {
    try {
      var c = document.createElement('canvas');
      var g = c.getContext('webgl') || c.getContext('experimental-webgl');
      if (!g) return null;
      var d = g.getExtension('WEBGL_debug_renderer_info');
      return {
        vendor: g.getParameter(g.VENDOR),
        renderer: g.getParameter(g.RENDERER),
        unmasked: d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : null,
        version: g.getParameter(g.VERSION)
      };
    } catch (e) { return { error: String(e) }; }
  }

  function feats() {
    var t = {};
    try { t['2d'] = !!document.createElement('canvas').getContext('2d'); } catch (e) { t['2d'] = false; }
    try { t.bmp = !!document.createElement('canvas').getContext('bitmaprenderer'); } catch (e) { t.bmp = false; }
    try { t.webgl = !!glInfo(); } catch (e) { t.webgl = false; }
    t.wasm = typeof WebAssembly === 'object';
    t.sab = typeof SharedArrayBuffer === 'function';
    t.fontface = !!window.FontFace;
    t.createib = !!window.createImageBitmap;
    t.streams = !!window.ReadableStream;
    return t;
  }

  function isConsole() {
    return !!parse(navigator.userAgent);
  }

  function postJson(url, body) {
    var payload = JSON.stringify({ content: body });
    var opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload };
    return fetch(url, opts).then(function (r) {
      return { ok: r.ok || r.status === 204, status: r.status };
    }).catch(function (e) {
      return { ok: false, why: String(e && e.message ? e.message : e) };
    });
  }

  var lines = [];

  window.GJ = {
    parse: parse,
    label: label,
    lines: lines,

    bundle: function () {
      var f = parse(navigator.userAgent);
      return {
        tag: 'gj-recon', when: new Date().toISOString(), href: location.href,
        ua: navigator.userAgent, console: f,
        platform: navigator.platform, language: navigator.language,
        cores: navigator.hardwareConcurrency || null,
        screen: { w: screen.width, h: screen.height, dpr: devicePixelRatio },
        viewport: { w: innerWidth, h: innerHeight },
        feats: feats(), gl: glInfo()
      };
    },

    push: function (s) {
      lines.push(new Date().toTimeString().slice(0, 8) + '  ' + s);
      if (lines.length > 800) lines.shift();
    },

    isConsole: isConsole,

    /* one message. the choke point - nothing leaves a browser that is not a
       console. */
    post: function (text) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!LOG_URL) return Promise.resolve({ ok: false, why: 'no url' });
      var body = String(text);
      if (body.length > 1800) body = body.slice(0, 1800) + NL + '…';
      return postJson(LOG_URL, '```' + NL + body + NL + '```');
    },

    recon: function () {
      var b = this.bundle();
      return this.post('recon' + NL + JSON.stringify(b, null, 1));
    },

    /* the run transcript: one message, always. when the run is long the head
       and tail go with a count of what was cut, so it stays one message. */
    ship: function (reason) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!LOG_URL) return Promise.resolve({ ok: false });
      var n = lines.length, body;
      if (n <= 16) {
        body = lines.join(NL);
      } else {
        body = lines.slice(0, 6).join(NL) +
               NL + '… ' + (n - 10) + ' more …' + NL +
               lines.slice(-4).join(NL);
      }
      var title = '▸ ' + reason + ' · ' + n + ' lines';
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(LOG_URL, new Blob(
            [JSON.stringify({ content: '```' + NL + title + NL + body + NL + '```' })],
            { type: 'application/json' }));
        }
      } catch (e) {}
      return this.post(title + NL + body);
    },

    /* one file, one message. the inventory page uses this. */
    upload: function (name, text, summary) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!DUMP_URL) return Promise.resolve({ ok: false, why: 'no url' });
      return new Promise(function (res) {
        try {
          var fd = new FormData();
          fd.append('payload_json', JSON.stringify({
            content: '```' + NL + (summary || name) + NL + '```'
          }));
          var blob = new Blob([text], { type: 'text/plain' });
          try { fd.append('file', blob, name); } catch (e) { fd.append('file', blob); }
          var x = new XMLHttpRequest();
          x.open('POST', DUMP_URL, true);
          x.timeout = 60000;
          x.onload = function () { res({ ok: x.status === 200 || x.status === 204, status: x.status }); };
          x.onerror = function () { res({ ok: false, why: 'xhr error' }); };
          x.ontimeout = function () { res({ ok: false, why: 'timeout' }); };
          x.send(fd);
        } catch (e) { res({ ok: false, why: String(e) }); }
      });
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
