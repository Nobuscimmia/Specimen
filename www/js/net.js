/* Specimen — chiamate di rete.
   Su PC (Electron) passano dal processo principale tramite window.specimenNative,
   così non dipendono dalle regole CORS dei servizi. Altrove usano fetch. */
(function () {
  'use strict';
  const S = window.Specimen;

  S.net = {
    /* req: { url, method, headers, json, multipart }
       multipart: [{ name, value } | { name, blob, filename }]
       Risolve con { status, ok, text }. */
    /* Ogni chiamata ha un tempo massimo: un servizio che non risponde non blocca l'app. */
    request(req) {
      let host = '';
      try {
        host = new URL(req.url).hostname;
      } catch (e) {
        host = '';
      }
      const limit = req.timeout || (req.multipart ? 90000 : 60000);
      let timer;
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => reject(new S.AppError('timeout', host)), limit);
      });
      return Promise.race([this.send(req, host), timeout]).finally(() => clearTimeout(timer));
    },

    async send(req, host) {
      const method = req.method || 'GET';
      const headers = Object.assign({}, req.headers);

      if (window.specimenNative) {
        const parts = req.multipart
          ? await Promise.all(
              req.multipart.map(async (p) =>
                p.blob
                  ? { name: p.name, filename: p.filename, type: p.blob.type || 'image/jpeg', data: await p.blob.arrayBuffer() }
                  : { name: p.name, value: String(p.value) }
              )
            )
          : undefined;
        let res;
        try {
          res = await window.specimenNative.request({ url: req.url, method, headers, json: req.json, multipart: parts });
        } catch (e) {
          throw new S.AppError('network', host);
        }
        if (res && res.networkError) throw new S.AppError('network', host + (res.message ? ': ' + res.message : ''));
        return res;
      }

      const init = { method, headers };
      if (req.json !== undefined) {
        headers['Content-Type'] = 'application/json';
        init.body = JSON.stringify(req.json);
      } else if (req.multipart) {
        const fd = new FormData();
        req.multipart.forEach((p) => (p.blob ? fd.append(p.name, p.blob, p.filename) : fd.append(p.name, String(p.value))));
        init.body = fd;
      }
      let res;
      try {
        res = await fetch(req.url, init);
      } catch (e) {
        throw new S.AppError('network', host + (e && e.message ? ': ' + String(e.message).slice(0, 120) : ''));
      }
      let text = '';
      try {
        text = await res.text();
      } catch (e) {
        throw new S.AppError('network', host + ': body');
      }
      return { status: res.status, ok: res.ok, text };
    },

    parse(res) {
      try {
        return JSON.parse(res.text);
      } catch (e) {
        return null;
      }
    },
  };
})();
