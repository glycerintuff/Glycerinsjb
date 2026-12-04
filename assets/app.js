/* static replacement for host/server.py's /api/* on GitHub Pages.
   everything here is computed in the browser: the UA is the console, the
   payload metadata is a json file next to the page, the chain list is json. */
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

  window.GJ = {
    parse: parse,
    label: label,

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
