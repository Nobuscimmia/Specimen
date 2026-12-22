/* Specimen — tossicità: lettura dei dati TPPT inclusi nell'app (www/data/tppt.js).
   Qui non si calcola e non si stima nulla: si cerca la specie e si riporta ciò che dice la fonte.
   L'intelligenza artificiale non partecipa mai a questa parte. */
(function () {
  'use strict';
  const S = window.Specimen;

  /* Nomi oggi accettati -> nome usato nel database (solo cambi di nomenclatura). */
  const ALIASES = {
    'salvia rosmarinus': 'rosmarinus officinalis',
    'jacobaea vulgaris': 'senecio jacobaea',
    'ficaria verna': 'ranunculus ficaria',
    'lysimachia arvensis': 'anagallis arvensis',
  };

  const key = (name) =>
    String(name || '')
      .replace(/×/g, ' x ')
      .split(/\s+/)
      .filter((w) => w && w.toLowerCase() !== 'x')
      .slice(0, 2)
      .join(' ')
      .toLowerCase();

  let genera = null;

  S.tox = {
    /* Risolve con { entry, listedAs, genus, genusListed }. entry è null se la specie non è in elenco. */
    lookup(name) {
      const data = S.tppt || {};
      const k = key(name);
      const genus = k.split(' ')[0] || '';
      let entry = data[k] || data[k + 'e'] || null;
      let listedAs = '';
      if (!entry && ALIASES[k] && data[ALIASES[k]]) {
        entry = data[ALIASES[k]];
        listedAs = S.capitalize(ALIASES[k]);
      }
      if (!genera) genera = new Set(Object.keys(data).map((x) => x.split(' ')[0]));
      return { entry, listedAs, genus: S.capitalize(genus), genusListed: !entry && genera.has(genus) };
    },

    /* Nota della fonte sul genere (che cosa è tossico), nella lingua dell'interfaccia. */
    genusNote(name) {
      const genus = key(name).split(' ')[0] || '';
      const note = (S.tpptGenus || {})[genus];
      if (!note) return '';
      return S.i18n.lang === 'it' ? note.i : note.e;
    },

    /* Tossine della scheda: [{ name, cls, role }], con la classe chimica nella lingua dell'interfaccia. */
    toxins(entry) {
      const classes = S.tpptClasses || { e: [], i: [] };
      const names = S.i18n.lang === 'it' ? classes.i : classes.e;
      return ((entry && entry.t) || []).map((x) => ({ name: x[0], cls: x[1] >= 0 ? String(names[x[1]] || '').toLowerCase() : '', role: x[2] }));
    },

    human(entry) {
      const e = entry || {};
      return { level: e.h != null ? e.h : null, effects: e.he || [], wild: !!e.hw, species: [] };
    },

    animal(entry) {
      const e = entry || {};
      return { level: e.a != null ? e.a : null, effects: e.ae || [], wild: false, species: e.as || [] };
    },

    /* Stato sintetico per l'uomo: 'l0'…'l4', 'effects' (effetti senza grado) oppure 'unknown'. */
    state(name) {
      const h = this.human(this.lookup(name).entry);
      if (h.level != null) return 'l' + h.level;
      return h.effects.length ? 'effects' : 'unknown';
    },

    /* Testo del livello o, in mancanza, degli effetti; stringa vuota se non c'è alcun dato. */
    label(info) {
      if (info.level != null) return S.t('tox.level.' + info.level);
      if (info.effects.length) return info.effects.map((x) => S.t('tox.effect.' + x)).join(', ');
      return '';
    },
  };
})();
