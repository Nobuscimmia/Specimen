/* Specimen — sincronizzazione diretta via Wi-Fi fra PC e telefono, senza server esterni.
   Il PC apre un piccolo servizio sulla rete locale e mostra un codice; il telefono lo inserisce.
   Si scambiano solo le schede e le raccolte cambiate: per ognuna vince la modifica più recente,
   le eliminazioni si propagano. Tre passaggi: hello, manifest, push. */
(function () {
  'use strict';
  const S = window.Specimen;

  const PORT = 47800;
  const newer = (a, b) => String(a || '') > String(b || '');
  const isList = (v) => Array.isArray(v);

  /* Confronta due elenchi { id, updatedAt }: cosa serve a me (want) e cosa devo dare (give). */
  function diff(mine, theirs) {
    const my = new Map(mine.map((x) => [x.id, x.updatedAt]));
    const their = new Map(theirs.map((x) => [x.id, x.updatedAt]));
    return {
      want: theirs.filter((x) => !my.has(x.id) || newer(x.updatedAt, my.get(x.id))).map((x) => x.id),
      give: mine.filter((x) => !their.has(x.id) || newer(x.updatedAt, their.get(x.id))).map((x) => x.id),
    };
  }

  const clean = (list) => (isList(list) ? list.filter((x) => x && typeof x.id === 'string' && x.id).map((x) => ({ id: x.id, updatedAt: String(x.updatedAt || '') })) : []);

  function announce(detail) {
    window.dispatchEvent(new CustomEvent('specimen-sync', { detail }));
  }

  S.sync = {
    PORT,

    /* ----- Lato PC: risponde alle richieste inoltrate dal processo principale ----- */

    async handle(action, body) {
      if (action === 'manifest') {
        const local = await S.db.manifest();
        const sp = diff(local.specimens, clean(body && body.specimens));
        const co = diff(local.collections, clean(body && body.collections));
        const give = await S.backup.pack({ specimens: sp.give, collections: co.give });
        announce({ stage: 'manifest', sending: give.specimens.filter((x) => !x.deleted).length });
        return { want: { specimens: sp.want, collections: co.want }, give };
      }
      if (action === 'push') {
        const stats = await S.backup.importData(body);
        announce({ stage: 'done', received: stats.added + stats.updated });
        return { ok: true, stats };
      }
      throw new S.AppError('syncProtocol');
    },

    /* ----- Lato telefono: avvia lo scambio con il PC ----- */

    /* Risolve con { received, sent }: schede ricevute e inviate. */
    async run(address, code) {
      const host = String(address || '').trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
      if (!/^[a-z0-9.\-]+(:\d{2,5})?$/i.test(host)) throw new S.AppError('syncAddress');
      const pin = String(code || '').replace(/\D/g, '');
      if (pin.length !== 6) throw new S.AppError('syncCode');
      const base = 'http://' + (host.includes(':') ? host : host + ':' + PORT);

      const post = async (action, json) => {
        let res;
        try {
          res = await S.net.request({ url: `${base}/sync/${action}`, method: 'POST', headers: { 'X-Specimen-Code': pin }, json, timeout: 240000 });
        } catch (e) {
          if (e instanceof S.AppError && (e.code === 'network' || e.code === 'timeout')) throw new S.AppError('syncReach', e.detail);
          throw e;
        }
        if (res.status === 403) throw new S.AppError('syncCode');
        if (res.status === 503) throw new S.AppError('syncStopped');
        const data = S.net.parse(res);
        if (!res.ok || !data) throw new S.AppError('syncProtocol', String(res.status));
        return data;
      };

      const hello = await post('hello', {});
      if (hello.app !== 'specimen') throw new S.AppError('syncProtocol');

      const answer = await post('manifest', await S.db.manifest());
      if (!answer.give || !answer.want) throw new S.AppError('syncProtocol');

      const stats = await S.backup.importData(answer.give);
      const payload = await S.backup.pack({ specimens: clean((answer.want.specimens || []).map((id) => ({ id }))).map((x) => x.id), collections: clean((answer.want.collections || []).map((id) => ({ id }))).map((x) => x.id) });
      await post('push', payload);

      return { received: stats.added + stats.updated, sent: payload.specimens.filter((x) => !x.deleted).length };
    },
  };

  /* Il PC ascolta le richieste per tutta la durata dell'app, qualunque vista sia aperta. */
  if (window.specimenNative && window.specimenNative.onSyncRequest) {
    window.specimenNative.onSyncStopped((reason) => announce({ stage: 'stopped', reason }));
    window.specimenNative.onSyncRequest(async (msg) => {
      let result;
      try {
        result = { ok: true, data: await S.sync.handle(msg.action, msg.body) };
      } catch (e) {
        result = { ok: false, error: e && e.code ? e.code : 'error' };
      }
      window.specimenNative.syncReply(msg.id, result);
    });
  }
})();
