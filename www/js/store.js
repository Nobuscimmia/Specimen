/* Specimen — archivio locale (IndexedDB) e impostazioni (localStorage).
   Ogni scheda e ogni raccolta ha id unico e updatedAt; le eliminate restano come
   segnaposto (deleted: true), così backup e futura sincronizzazione sanno che non
   devono ricomparire. */
(function () {
  'use strict';
  const S = window.Specimen;

  let dbPromise = null;

  function open() {
    if (!dbPromise) {
      dbPromise = new Promise((resolve, reject) => {
        const req = indexedDB.open('specimen', 2);
        req.onupgradeneeded = () => {
          const d = req.result;
          const names = d.objectStoreNames;
          if (!names.contains('specimens')) d.createObjectStore('specimens', { keyPath: 'id' });
          if (!names.contains('photos')) d.createObjectStore('photos', { keyPath: 'id' }).createIndex('specimenId', 'specimenId');
          if (!names.contains('meta')) d.createObjectStore('meta', { keyPath: 'key' });
          if (!names.contains('collections')) d.createObjectStore('collections', { keyPath: 'id' });
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
    }
    return dbPromise;
  }

  /* Esegue fn(transazione, out) e risolve al completamento con out.value. */
  function run(stores, mode, fn) {
    return open().then(
      (d) =>
        new Promise((resolve, reject) => {
          const t = d.transaction(stores, mode);
          const out = {};
          t.oncomplete = () => resolve(out.value);
          t.onerror = () => reject(t.error);
          t.onabort = () => reject(t.error);
          fn(t, out);
        })
    );
  }

  const now = () => new Date().toISOString();
  const newer = (a, b) => String(a || '') > String(b || '');

  S.db = {
    /* ----- Schede ----- */

    listSpecimens() {
      return run(['specimens'], 'readonly', (t, out) => {
        const r = t.objectStore('specimens').getAll();
        r.onsuccess = () => {
          out.value = r.result.filter((s) => !s.deleted).sort((a, b) => b.number - a.number);
        };
      });
    },

    getSpecimen(id) {
      return run(['specimens'], 'readonly', (t, out) => {
        const r = t.objectStore('specimens').get(id);
        r.onsuccess = () => {
          out.value = r.result && !r.result.deleted ? r.result : null;
        };
      });
    },

    saveSpecimen(sp) {
      sp.updatedAt = now();
      return run(['specimens'], 'readwrite', (t) => {
        t.objectStore('specimens').put(sp);
      });
    },

    /* Elimina le foto e lascia un segnaposto della scheda. */
    deleteSpecimen(id) {
      return run(['specimens', 'photos'], 'readwrite', (t) => {
        const store = t.objectStore('specimens');
        const r = store.get(id);
        r.onsuccess = () => {
          const sp = r.result;
          if (!sp) return;
          store.put({ id: sp.id, number: sp.number, deleted: true, updatedAt: now() });
        };
        const c = t.objectStore('photos').index('specimenId').openCursor(IDBKeyRange.only(id));
        c.onsuccess = () => {
          const cur = c.result;
          if (cur) {
            cur.delete();
            cur.continue();
          }
        };
      });
    },

    /* Numero progressivo di scheda, mai riutilizzato. */
    nextNumber() {
      return run(['meta'], 'readwrite', (t, out) => {
        const store = t.objectStore('meta');
        const r = store.get('counter');
        r.onsuccess = () => {
          const n = ((r.result && r.result.value) || 0) + 1;
          store.put({ key: 'counter', value: n });
          out.value = n;
        };
      });
    },

    /* ----- Foto ----- */

    addPhotos(photos) {
      return run(['photos'], 'readwrite', (t) => {
        const store = t.objectStore('photos');
        photos.forEach((p) => store.put(p));
      });
    },

    getPhotos(specimenId) {
      return run(['photos'], 'readonly', (t, out) => {
        const r = t.objectStore('photos').index('specimenId').getAll(IDBKeyRange.only(specimenId));
        r.onsuccess = () => {
          out.value = r.result.sort((a, b) => a.order - b.order);
        };
      });
    },

    /* Sostituisce l'insieme delle foto di una scheda: scrive quelle date, toglie le altre. */
    replacePhotos(specimenId, photos) {
      return run(['photos'], 'readwrite', (t) => {
        const store = t.objectStore('photos');
        const keep = new Set(photos.map((p) => p.id));
        const c = store.index('specimenId').openCursor(IDBKeyRange.only(specimenId));
        c.onsuccess = () => {
          const cur = c.result;
          if (cur) {
            if (!keep.has(cur.value.id)) cur.delete();
            cur.continue();
          } else {
            photos.forEach((p) => store.put(p));
          }
        };
      });
    },

    /* Tutte le foto, raggruppate per scheda e in ordine: serve all'esportazione PDF. */
    allPhotos() {
      return run(['photos'], 'readonly', (t, out) => {
        const r = t.objectStore('photos').getAll();
        r.onsuccess = () => {
          const map = {};
          r.result.forEach((p) => (map[p.specimenId] = map[p.specimenId] || []).push(p));
          Object.values(map).forEach((list) => list.sort((a, b) => a.order - b.order));
          out.value = map;
        };
      });
    },

    /* Prima foto di ogni scheda, per le miniature del catalogo. */
    getCovers() {
      return run(['photos'], 'readonly', (t, out) => {
        const r = t.objectStore('photos').getAll();
        r.onsuccess = () => {
          const map = {};
          r.result.forEach((p) => {
            if (!map[p.specimenId] || p.order < map[p.specimenId].order) map[p.specimenId] = p;
          });
          out.value = map;
        };
      });
    },

    /* ----- Raccolte ----- */

    listCollections() {
      return run(['collections'], 'readonly', (t, out) => {
        const r = t.objectStore('collections').getAll();
        r.onsuccess = () => {
          out.value = r.result.filter((c) => !c.deleted).sort((a, b) => a.name.localeCompare(b.name));
        };
      });
    },

    saveCollection(col) {
      col.updatedAt = now();
      return run(['collections'], 'readwrite', (t) => {
        t.objectStore('collections').put(col);
      });
    },

    /* Le schede non vengono toccate: i riferimenti a una raccolta eliminata sono ignorati. */
    deleteCollection(id) {
      return run(['collections'], 'readwrite', (t) => {
        t.objectStore('collections').put({ id, name: '', deleted: true, updatedAt: now() });
      });
    },

    /* ----- Backup ----- */

    /* Tutto l'archivio, segnaposto compresi. */
    dump() {
      return run(['specimens', 'photos', 'collections', 'meta'], 'readonly', (t, out) => {
        const data = (out.value = { specimens: [], photos: [], collections: [], counter: 0 });
        t.objectStore('specimens').getAll().onsuccess = (e) => (data.specimens = e.target.result);
        t.objectStore('photos').getAll().onsuccess = (e) => (data.photos = e.target.result);
        t.objectStore('collections').getAll().onsuccess = (e) => (data.collections = e.target.result);
        t.objectStore('meta').get('counter').onsuccess = (e) => (data.counter = (e.target.result && e.target.result.value) || 0);
      });
    },

    /* Elenco leggero di ciò che c'è (id e data di modifica), segnaposto compresi: serve alla sincronizzazione. */
    manifest() {
      return run(['specimens', 'collections', 'meta'], 'readonly', (t, out) => {
        const data = (out.value = { specimens: [], collections: [], counter: 0 });
        const light = (list) => list.map((x) => ({ id: x.id, updatedAt: x.updatedAt || '' }));
        t.objectStore('specimens').getAll().onsuccess = (e) => (data.specimens = light(e.target.result));
        t.objectStore('collections').getAll().onsuccess = (e) => (data.collections = light(e.target.result));
        t.objectStore('meta').get('counter').onsuccess = (e) => (data.counter = (e.target.result && e.target.result.value) || 0);
      });
    },

    /* Schede (con le loro foto) e raccolte scelte per id. */
    pack(specimenIds, collectionIds) {
      return run(['specimens', 'photos', 'collections', 'meta'], 'readonly', (t, out) => {
        const data = (out.value = { specimens: [], photos: [], collections: [], counter: 0 });
        const sStore = t.objectStore('specimens');
        const pIndex = t.objectStore('photos').index('specimenId');
        const cStore = t.objectStore('collections');
        specimenIds.forEach((id) => {
          sStore.get(id).onsuccess = (e) => {
            if (!e.target.result) return;
            data.specimens.push(e.target.result);
            pIndex.getAll(IDBKeyRange.only(id)).onsuccess = (ev) => data.photos.push(...ev.target.result);
          };
        });
        collectionIds.forEach((id) => {
          cStore.get(id).onsuccess = (e) => {
            if (e.target.result) data.collections.push(e.target.result);
          };
        });
        t.objectStore('meta').get('counter').onsuccess = (e) => (data.counter = (e.target.result && e.target.result.value) || 0);
      });
    },

    /* Unisce un archivio esterno a quello locale: per ogni scheda o raccolta vince
       la modifica più recente. Risolve con { added, updated, skipped }. */
    merge(data) {
      return run(['specimens', 'photos', 'collections', 'meta'], 'readwrite', (t, out) => {
        const stats = (out.value = { added: 0, updated: 0, skipped: 0 });
        const sStore = t.objectStore('specimens');
        const pStore = t.objectStore('photos');
        const cStore = t.objectStore('collections');
        const mStore = t.objectStore('meta');

        const photosBy = {};
        data.photos.forEach((p) => (photosBy[p.specimenId] = photosBy[p.specimenId] || []).push(p));

        let maxNumber = Number(data.counter) || 0;
        data.specimens.forEach((inc) => {
          maxNumber = Math.max(maxNumber, Number(inc.number) || 0);
          const r = sStore.get(inc.id);
          r.onsuccess = () => {
            const cur = r.result;
            if (cur && !newer(inc.updatedAt, cur.updatedAt)) {
              if (!inc.deleted) stats.skipped++;
              return;
            }
            if (!inc.deleted) cur && !cur.deleted ? stats.updated++ : stats.added++;
            sStore.put(inc);
            const c = pStore.index('specimenId').openCursor(IDBKeyRange.only(inc.id));
            c.onsuccess = () => {
              const cu = c.result;
              if (cu) {
                cu.delete();
                cu.continue();
              } else if (!inc.deleted) {
                (photosBy[inc.id] || []).forEach((p) => pStore.put(p));
              }
            };
          };
        });

        data.collections.forEach((inc) => {
          const r = cStore.get(inc.id);
          r.onsuccess = () => {
            if (!r.result || newer(inc.updatedAt, r.result.updatedAt)) cStore.put(inc);
          };
        });

        const m = mStore.get('counter');
        m.onsuccess = () => {
          const cur = (m.result && m.result.value) || 0;
          if (maxNumber > cur) mStore.put({ key: 'counter', value: maxNumber });
        };
      });
    },
  };

  /* Impostazioni. Le chiavi dei servizi restano solo su questo dispositivo. */
  const KEY = 'specimen.settings';
  const DEFAULTS = { lang: null, plantnetKey: '', geminiKey: '', geminiModel: 'gemini-3.8-flash', catalogGroup: 'none', catalogSort: 'newest' };

  S.settings = {
    get() {
      let saved = {};
      try {
        saved = JSON.parse(localStorage.getItem(KEY) || '{}') || {};
      } catch (e) {
        saved = {};
      }
      return Object.assign({}, DEFAULTS, saved);
    },
    set(patch) {
      const next = Object.assign(this.get(), patch);
      try {
        localStorage.setItem(KEY, JSON.stringify(next));
      } catch (e) {
        /* archivio non disponibile: le impostazioni valgono solo per questa sessione */
      }
      return next;
    },
  };
})();
