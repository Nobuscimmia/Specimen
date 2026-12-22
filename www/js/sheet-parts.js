/* Specimen — parti condivise fra scheda a schermo ed esportazione PDF:
   sezioni, elenchi di campi, classificazione, riquadri di tossicità, raggruppamento del catalogo. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  function section(title, ...content) {
    const kids = content.flat(Infinity).filter(Boolean);
    if (!kids.length) return null;
    return h('section', { class: 'sheet-section' }, h('h2', null, title), kids);
  }

  function fields(rows) {
    const kids = rows.filter((r) => r && r[1]).map((r) => [h('dt', null, r[0]), h('dd', null, r[1])]);
    return kids.length ? h('dl', { class: 'fields' }, kids) : null;
  }

  function classification(sp) {
    const tax = sp.taxonomy || {};
    const epithet = sp.scientificName.split(' ').slice(1).join(' ');
    const rows = [
      [t('card.tax.kingdom'), tax.kingdom],
      [t('card.tax.class'), tax.class],
      [t('card.tax.order'), tax.order],
      [t('card.tax.family'), sp.family || tax.family],
      [t('card.tax.genus'), sp.genus || tax.genus],
      [t('card.tax.species'), epithet],
    ].filter((r) => r[1]);
    if (!rows.length) return null;
    return h('ol', { class: 'taxonomy' }, rows.map((r) => h('li', null, h('span', { class: 'tax-rank' }, r[0]), h('span', { class: 'tax-name' }, r[1]))));
  }

  /* Un riquadro di tossicità (uomo o animali): numero, tacche e testo, mai il solo colore. */
  function toxBox(icon, who, info) {
    const state = info.level != null ? 'l' + info.level : info.effects.length ? 'effects' : 'unknown';
    const mark = info.level != null ? String(info.level) : info.effects.length ? '!' : '?';
    const label = S.tox.label(info) || t('card.tox.unknown');
    const extra = [
      info.level != null && info.effects.length ? info.effects.map((x) => t('tox.effect.' + x)).join(', ') : '',
      info.species.length ? t('tox.species', { list: info.species.map((x) => t('tox.animal.' + x)).join(', ') }) : '',
      info.wild ? t('tox.wild') : '',
    ].filter(Boolean);
    return h(
      'div',
      { class: 'tox tox-' + state },
      S.icon(icon, 'tox-icon'),
      h(
        'div',
        { class: 'tox-body' },
        h('span', { class: 'tox-who' }, who),
        h('span', { class: 'tox-level' }, h('span', { class: 'tox-mark' }, mark), label),
        info.level != null ? h('span', { class: 'tox-pips', 'aria-hidden': 'true' }, [1, 2, 3, 4].map((n) => h('span', { class: n <= info.level ? 'on' : '' }))) : null,
        extra.map((x) => h('span', { class: 'tox-extra' }, x))
      )
    );
  }

  function toxBoxes(sp) {
    const e = S.tox.lookup(sp.scientificName).entry;
    return h('div', { class: 'tox-grid' }, toxBox('human', t('card.tox.human'), S.tox.human(e)), toxBox('paw', t('card.tox.animals'), S.tox.animal(e)));
  }

  /* Elenco delle tossine con classe chimica e ruolo, come li riporta la fonte. */
  function toxinList(entry) {
    const list = S.tox.toxins(entry);
    if (!list.length) return null;
    return h(
      'ul',
      { class: 'toxins' },
      list.map((x) => h('li', null, h('span', { class: 'toxin-name' }, x.name), x.cls ? ' — ' + x.cls : '', h('span', { class: 'toxin-role' }, ' (' + t('tox.role.' + x.role) + ')')))
    );
  }

  /* Sezione completa: solo ciò che riporta la fonte (TPPT). */
  function toxicity(sp) {
    const found = S.tox.lookup(sp.scientificName);
    const e = found.entry;
    /* Se la specie è in elenco con un nome più vecchio, la nota è quella del genere usato dalla fonte. */
    const sourceName = found.listedAs || sp.scientificName;
    const sourceGenus = sourceName.split(' ')[0];
    const note = S.tox.genusNote(sourceName);
    const notes = [];
    if (!e) notes.push(t('tox.notfound') + (found.genusListed ? ' ' + t('tox.genus', { genus: found.genus }) : ''));
    notes.push(t('tox.disclaimer'));
    return section(
      t('card.section.toxicity'),
      toxBoxes(sp),
      e || note
        ? fields([
            [t('tox.what'), note ? [note, h('span', { class: 'tox-scope' }, ' ' + t('tox.what.scope', { genus: sourceGenus }))] : ''],
            [t('tox.parts'), e ? (S.i18n.lang === 'it' ? e.pi : e.p) : ''],
            [t('tox.toxins'), e ? toxinList(e) : null],
            [t('tox.source'), t('tox.source.text') + (found.listedAs ? ' — ' + t('tox.alias', { name: found.listedAs }) : '')],
          ])
        : null,
      notes.map((n) => h('p', { class: 'fineprint' }, n))
    );
  }

  S.sheet = { section, fields, classification, toxBoxes, toxicity };

  /* ----- Ordinamento e raggruppamento del catalogo ----- */

  S.SORTS = {
    newest: (a, b) => b.number - a.number,
    oldest: (a, b) => a.number - b.number,
    common: (a, b) => (S.commonName(a) || a.scientificName).localeCompare(S.commonName(b) || b.scientificName),
    latin: (a, b) => a.scientificName.localeCompare(b.scientificName),
    date: (a, b) => String((b.observation && b.observation.date) || '').localeCompare(String((a.observation && a.observation.date) || '')),
  };

  S.GROUPS = ['none', 'family', 'type', 'place', 'collection', 'toxicity'];

  S.inCollection = (sp, id) => Array.isArray(sp.collections) && sp.collections.includes(id);

  const TOX_ORDER = ['l4', 'l3', 'l2', 'l1', 'effects', 'l0', 'unknown'];
  const toxTitle = (state) => (state === 'unknown' ? t('card.tox.unknown') : state === 'effects' ? t('tox.group.effects') : state.slice(1) + ' · ' + t('tox.level.' + state.slice(1)));

  /* Suddivide le schede in gruppi con titolo; una scheda può stare in più raccolte. */
  S.groupSpecimens = function (list, by, collections) {
    if (!by || by === 'none') return [{ title: '', items: list }];
    if (by === 'toxicity') {
      const byState = {};
      list.forEach((sp) => {
        const state = S.tox.state(sp.scientificName);
        (byState[state] = byState[state] || []).push(sp);
      });
      return TOX_ORDER.filter((k) => byState[k]).map((k) => ({ title: toxTitle(k), items: byState[k] }));
    }
    const none = t('catalog.group.empty.' + by);
    const map = new Map();
    const add = (key, sp) => {
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(sp);
    };
    list.forEach((sp) => {
      if (by === 'family') add(sp.family || none, sp);
      else if (by === 'type') add(sp.plantType ? t('type.' + sp.plantType) : none, sp);
      else if (by === 'place') add((sp.observation && sp.observation.place) || none, sp);
      else {
        const mine = (collections || []).filter((c) => S.inCollection(sp, c.id));
        if (mine.length) mine.forEach((c) => add(c.name, sp));
        else add(none, sp);
      }
    });
    return [...map.keys()]
      .sort((a, b) => (a === none) - (b === none) || a.localeCompare(b))
      .map((k) => ({ title: k, items: map.get(k) }));
  };
})();
