/* Specimen — backup del catalogo in un file e ripristino.
   Il file contiene schede, foto e raccolte; le chiavi dei servizi non vengono mai esportate.
   È anche la base della sincronizzazione "per file" fra PC e telefono. */
(function () {
  'use strict';
  const S = window.Specimen;

  const FORMAT = 1;

  function base64ToBlob(data, type) {
    const bin = atob(data);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: type || 'image/jpeg' });
  }

  const isObject = (v) => v && typeof v === 'object' && !Array.isArray(v);

  /* Consegna un file di testo all'utente: su PC e browser come download, su Android con il foglio di condivisione. */
  S.saveFile = async function (name, text, mime) {
    if (S.isNativeMobile()) {
      /* Chiamata diretta al ponte nativo: l'app non include la libreria JavaScript di Capacitor. */
      const native = window.Capacitor && window.Capacitor.nativePromise;
      if (typeof native !== 'function') throw new S.AppError('backupUnsupported');
      let written;
      try {
        written = await native('Filesystem', 'writeFile', { path: name, data: text, directory: 'CACHE', encoding: 'utf8' });
      } catch (e) {
        throw new S.AppError('backupWrite', e && e.message ? String(e.message).slice(0, 120) : '');
      }
      try {
        await native('Share', 'share', { title: name, files: [written.uri] });
      } catch (e) {
        /* L'utente ha chiuso il foglio di condivisione: il file resta nella memoria temporanea. */
      }
      return;
    }
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = S.h('a', { href: url, download: name });
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  S.backup = {
    fileName() {
      return `Specimen-backup-${S.today()}.json`;
    },

    /* Trasforma un archivio letto dal database nel formato di scambio: le foto diventano testo. */
    async serialize(data) {
      const photos = [];
      for (const p of data.photos) {
        photos.push({ id: p.id, specimenId: p.specimenId, organ: p.organ, order: p.order, type: p.blob.type || 'image/jpeg', data: await S.images.toBase64(p.blob) });
      }
      return {
        app: 'specimen',
        format: FORMAT,
        version: S.version,
        exportedAt: new Date().toISOString(),
        counter: data.counter,
        specimens: data.specimens,
        collections: data.collections,
        photos,
      };
    },

    /* Testo JSON dell'intero archivio. */
    async build() {
      return JSON.stringify(await this.serialize(await S.db.dump()));
    },

    /* Solo le schede e le raccolte indicate, nel formato di scambio: serve alla sincronizzazione. */
    async pack(ids) {
      return this.serialize(await S.db.pack(ids.specimens || [], ids.collections || []));
    },

    /* Salva il backup: su PC e browser come download, su Android con il foglio di condivisione.
       Risolve con il numero di schede esportate. */
    async export() {
      const json = await this.build();
      const count = JSON.parse(json).specimens.filter((s) => !s.deleted).length;
      const name = this.fileName();

      await S.saveFile(name, json, 'application/json');
      return count;
    },

    /* Legge un file di backup e lo unisce all'archivio. Risolve con { added, updated, skipped }. */
    async import(file) {
      let raw;
      try {
        raw = JSON.parse(await file.text());
      } catch (e) {
        throw new S.AppError('backupFormat');
      }
      return this.importData(raw);
    },

    /* Unisce all'archivio dati già letti, nel formato di scambio. */
    async importData(raw) {
      if (!isObject(raw) || raw.app !== 'specimen' || raw.format !== FORMAT || !Array.isArray(raw.specimens)) {
        throw new S.AppError('backupFormat');
      }

      const specimens = raw.specimens.filter((s) => isObject(s) && typeof s.id === 'string' && s.id && (s.deleted || typeof s.scientificName === 'string'));
      const ids = new Set(specimens.map((s) => s.id));
      const collections = (Array.isArray(raw.collections) ? raw.collections : []).filter((c) => isObject(c) && typeof c.id === 'string' && c.id && typeof c.name === 'string');
      const photos = [];
      for (const p of Array.isArray(raw.photos) ? raw.photos : []) {
        if (!isObject(p) || typeof p.id !== 'string' || !ids.has(p.specimenId) || typeof p.data !== 'string') continue;
        try {
          photos.push({ id: p.id, specimenId: p.specimenId, organ: String(p.organ || 'habit'), order: Number(p.order) || 0, blob: base64ToBlob(p.data, /^image\//.test(p.type) ? p.type : 'image/jpeg') });
        } catch (e) {
          /* foto illeggibile: la scheda viene importata senza */
        }
      }

      try {
        return await S.db.merge({ specimens, photos, collections, counter: Number(raw.counter) || 0 });
      } catch (e) {
        throw new S.AppError('storage');
      }
    },
  };
})();
