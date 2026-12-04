/* static replacement for host/server.py's /api/* on a static host.
   console facts come from the UA, payload metadata from payload.json, chains
   from chains.json. no backend anywhere.

   LOG_URL: everything posts here automatically - the recon bundle on load and
   the run transcript at each terminal state. there is no button and no field.
   it is public in the page source, so treat the channel as writable by anyone
   who reads it. */
var LOG_URL = 'https://discord.com/api/webhooks/1578447713643790368/KOofo3KLjrIB3yGLhjZvywEF7oeaH-Ec0cBIZfbxnEfpoHWAmBpJrA5l8eYei9aAmZQP';

(function () {
  function parse(ua) {
    /* real consoles send "PlayStation 4/14.04" (slash). some tools send
       "PlayStation 4 14.04" (space). accept both, plus the leading
       "PlayStation;" that the console puts in front of it. */
    var m = /PlayStation\s+(\d)\s*[\/\s]\s*(\d+)\.(\d+)/.exec(ua || '');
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
    t.webgl = !!glInfo();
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
      if (lines.length > 240) lines.shift();
    },

    isConsole: isConsole,

    /* one message: whatever string you give it, wrapped in a json fence.
       the choke point - nothing leaves a browser that is not a console. */
    post: function (text) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!LOG_URL) return Promise.resolve({ ok: false, why: 'no url' });
      var body = String(text);
      if (body.length > 1780) body = body.slice(0, 1780) + '\n…';
      var payload = JSON.stringify({ content: '```\n' + body + '\n```' });
      return fetch(LOG_URL, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: payload, keepalive: true
      }).then(function (r) {
        return { ok: r.ok || r.status === 204, status: r.status };
      }).catch(function (e) {
        return { ok: false, why: String(e && e.message ? e.message : e) };
      });
    },

    /* the recon bundle, posted the moment it is asked for */
    recon: function () {
      var b = this.bundle();
      return this.post('recon\n' + JSON.stringify(b, null, 1));
    },

    /* the run transcript */
    ship: function (reason) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!LOG_URL) return Promise.resolve({ ok: false });
      var body = lines.join('\n');
      if (body.length > 1700) body = body.slice(body.length - 1700);
      var p = this.post('\u25b8 ' + reason + '\n' + body);
      try {
        if (navigator.sendBeacon) {
          navigator.sendBeacon(LOG_URL, new Blob(
            [JSON.stringify({ content: '```\n' + reason + '\n' + body + '\n```' })],
            { type: 'application/json' }));
        }
      } catch (e) {}
      return p;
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
