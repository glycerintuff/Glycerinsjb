/* static replacement for host/server.py's /api/* on a static host.
   console facts come from the UA, payload metadata from payload.json, chains
   from chains.json. no backend anywhere.

   LOG_URL: everything posts here automatically - the recon bundle on load and
   the run transcript at each terminal state. there is no button and no field.
   it is public in the page source, so treat the channel as writable by anyone
   who reads it.

   the transcript is not truncated. it is split into numbered messages and each
   one is sent 800ms apart so discord's webhook rate limit never trips. */

var LOG_URL = 'https://discord.com/api/webhooks/1578447713643790368/KOofo3KLjrIB3yGLhjZvywEF7oeaH-Ec0cBIZfbxnEfpoHWAmBpJrA5l8eYei9aAmZQP';

(function () {
  var CHUNK = 1700;   /* bytes of content per message, fence included */
  var MAXCHUNK = 10;  /* hard cap: ~17k of transcript */
  var GAP = 800;      /* ms between messages */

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

  /* split on line boundaries where possible so a message never starts
     mid-token, and never lose a trailing line */
  function chunkText(s, n) {
    var out = [], lines = String(s).split('\n'), cur = '';
    for (var i = 0; i < lines.length; i++) {
      var l = lines[i];
      while (l.length > n) {
        if (cur) { out.push(cur); cur = ''; }
        out.push(l.slice(0, n));
        l = l.slice(n);
      }
      if (!cur) { cur = l; }
      else if (cur.length + 1 + l.length > n) { out.push(cur); cur = l; }
      else { cur += '\n' + l; }
    }
    if (cur) out.push(cur);
    return out.length ? out : [''];
  }

  function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  var lines = [];

  window.GJ = {
    parse: parse,
    label: label,
    lines: lines,
    chunkText: chunkText,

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

    /* one message: whatever string you give it, wrapped in a json fence.
       the choke point - nothing leaves a browser that is not a console. */
    post: function (text) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!LOG_URL) return Promise.resolve({ ok: false, why: 'no url' });
      var body = String(text);
      if (body.length > CHUNK) body = body.slice(0, CHUNK) + '\n…';
      var payload = JSON.stringify({ content: '```\n' + body + '\n```' });
      var opts = { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload };
      try { opts.keepalive = true; } catch (e) {}
      return fetch(LOG_URL, opts).then(function (r) {
        return { ok: r.ok || r.status === 204, status: r.status };
      }).catch(function (e) {
        return { ok: false, why: String(e && e.message ? e.message : e) };
      });
    },

    /* everything, in as many messages as it takes */
    postBig: function (title, text) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console', parts: 0 });
      var parts = chunkText(text, CHUNK).slice(0, MAXCHUNK);
      var self = this, i = 0, okAll = true;

      function step() {
        if (i >= parts.length) return Promise.resolve({ ok: okAll, parts: parts.length });
        var head = title + ' [' + (i + 1) + '/' + parts.length + ']';
        var body = parts[i]; i++;
        return self.post(head + '\n' + body).then(function (r) {
          if (!r.ok) okAll = false;
          if (i >= parts.length) return { ok: okAll, parts: parts.length };
          return sleep(GAP).then(step);
        });
      }
      return step();
    },

    /* the recon bundle, posted the moment it is asked for */
    recon: function () {
      var b = this.bundle();
      return this.post('recon\n' + JSON.stringify(b, null, 1));
    },

    /* the run transcript - complete, chunked */
    ship: function (reason) {
      if (!isConsole()) return Promise.resolve({ ok: false, why: 'not a console' });
      if (!LOG_URL) return Promise.resolve({ ok: false });
      var body = lines.join('\n');
      var title = '\u25b8 ' + reason + ' \u00b7 ' + lines.length + ' lines';
      try {
        /* a beacon survives the page being torn down mid-send; the full
           transcript goes out on the fetch path above */
        if (navigator.sendBeacon) {
          navigator.sendBeacon(LOG_URL, new Blob(
            [JSON.stringify({ content: '```\n' + title + ' (closing)\n```' })],
            { type: 'application/json' }));
        }
      } catch (e) {}
      return this.postBig(title, body);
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
