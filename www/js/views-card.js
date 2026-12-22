/* Specimen — scheda della pianta: stessa impaginazione a schermo e in stampa. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  S.views.card = function (id) {
    const root = h('section', { class: 'view view-card' });
    let sp = null;
    let photos = [];
    let active = 0;
    let generating = false;
    let genError = null;
    let collections = [];

    const { section, fields } = S.sheet;

    async function generate() {
      if (generating) return;
      const lang = S.i18n.lang;
      generating = true;
      genError = null;
      paint();
      try {
        const r = await S.gemini.describe(sp, lang);
        sp.texts = sp.texts || {};
        sp.texts[lang] = r.text;
        if (!sp.taxonomy || !sp.taxonomy.kingdom) sp.taxonomy = r.taxonomy;
        if (!sp.family && r.taxonomy.family) sp.family = r.taxonomy.family;
        if (!sp.genus && r.taxonomy.genus) sp.genus = r.taxonomy.genus;
        if (!sp.plantType && r.plantType) sp.plantType = r.plantType;
        await S.db.saveSpecimen(sp);
      } catch (e) {
        genError = e;
      }
      generating = false;
      if (root.isConnected) paint();
    }

    async function saveObservation(patch) {
      Object.assign(sp.observation, patch);
      try {
        await S.db.saveSpecimen(sp);
        S.toast(t('card.saved'));
      } catch (e) {
        S.toast(t('err.storage'), 'error');
      }
    }

    function photoBlock() {
      if (!photos.length) return h('figure', { class: 'sheet-photo sheet-photo-empty' }, S.icon('leaf'));
      const current = photos[Math.min(active, photos.length - 1)];
      return h(
        'figure',
        { class: 'sheet-photo' },
        h('img', { class: 'sheet-photo-main', src: S.objUrl(current.blob), alt: t('organ.' + current.organ) }),
        h('figcaption', null, t('organ.' + current.organ)),
        photos.length > 1
          ? h(
              'div',
              { class: 'sheet-thumbs' },
              photos.map((p, i) =>
                h(
                  'button',
                  {
                    type: 'button',
                    class: 'sheet-thumb' + (i === active ? ' on' : ''),
                    'aria-label': t('organ.' + p.organ),
                    title: t('organ.' + p.organ),
                    onclick: () => {
                      active = i;
                      paint();
                    },
                  },
                  h('img', { src: S.objUrl(p.blob), alt: '' })
                )
              )
            )
          : null
      );
    }

    const classification = () => S.sheet.classification(sp);

    function textBlocks() {
      const lang = S.i18n.lang;
      const tx = sp.texts && sp.texts[lang];
      const hasKey = !!S.settings.get().geminiKey;

      if (generating) return [h('p', { class: 'notice no-print' }, h('span', { class: 'spinner' }), t('card.text.generating'))];

      if (!tx) {
        return [
          h(
            'div',
            { class: 'notice no-print' },
            h(
              'div',
              null,
              genError ? h('p', { class: 'bad' }, S.errorText(genError)) : null,
              h('p', null, hasKey ? t('card.text.none') : t('card.text.nokey')),
              hasKey ? h('button', { type: 'button', class: 'btn btn-small', onclick: generate }, S.icon('spark'), t('card.text.generate')) : h('a', { class: 'btn btn-small', href: '#/settings' }, t('nav.settings'))
            )
          ),
        ];
      }

      return [
        genError ? h('p', { class: 'notice notice-error no-print' }, S.errorText(genError)) : null,
        section(t('card.section.description'), tx.description ? h('p', { class: 'prose' }, S.gloss(tx.description)) : null),
        section(
          t('card.section.morphology'),
          fields([
            [t('card.habit'), S.gloss(tx.habit)],
            [t('card.height'), tx.height],
            [t('card.leaves'), S.gloss(tx.leaves)],
            [t('card.flowers'), S.gloss(tx.flowers)],
            [t('card.fruits'), S.gloss(tx.fruits)],
            [t('card.bark'), S.gloss(tx.bark)],
          ])
        ),
        section(
          t('card.section.ecology'),
          fields([
            [t('card.habitat'), tx.habitat],
            [t('card.distribution'), tx.distribution],
            [t('card.flowering'), tx.flowering],
          ])
        ),
        section(t('card.section.uses'), tx.uses ? h('p', { class: 'prose' }, tx.uses) : null),
      ];
    }

    const toxicity = () => S.sheet.toxicity(sp);

    function observation() {
      const o = sp.observation;
      const date = h('input', { type: 'date', class: 'input', id: 'obs-date', value: o.date || '', onchange: () => saveObservation({ date: date.value }) });
      const place = h('input', { type: 'text', class: 'input', id: 'obs-place', value: o.place || '', onchange: () => saveObservation({ place: place.value.trim() }) });
      const notes = h('textarea', { class: 'input', id: 'obs-notes', rows: '3', placeholder: t('card.obs.notes.hint'), onchange: () => saveObservation({ notes: notes.value.trim() }) });
      notes.value = o.notes || '';
      return section(
        t('card.section.observation'),
        h(
          'div',
          { class: 'obs-edit no-print' },
          h('div', { class: 'field' }, h('label', { for: 'obs-date' }, t('card.obs.date')), date),
          h('div', { class: 'field' }, h('label', { for: 'obs-place' }, t('card.obs.place')), place),
          h('div', { class: 'field field-wide' }, h('label', { for: 'obs-notes' }, t('card.obs.notes')), notes),
          h('div', { class: 'field field-wide' }, S.quickFields(o, saveObservation, 'obs')),
          S.geo.has(o) || S.geo.available()
            ? h(
                'div',
                { class: 'field field-wide' },
                h('span', { class: 'field-label' }, t('card.obs.coords')),
                h(
                  'div',
                  { class: 'gps-row' },
                  S.geo.has(o) ? h('span', { class: 'gps-text' }, S.geo.text(o)) : null,
                  S.geo.has(o) ? h('a', { class: 'btn btn-small', href: S.geo.mapUrl(o), target: '_blank', rel: 'noopener' }, S.icon('pin'), t('card.obs.map')) : null,
                  S.geo.has(o)
                    ? h('button', { type: 'button', class: 'btn btn-small', onclick: async () => { await saveObservation({ lat: null, lon: null }); paint(); } }, S.icon('x'), t('scan.gps.clear'))
                    : h(
                        'button',
                        {
                          type: 'button',
                          class: 'btn btn-small',
                          onclick: async (ev) => {
                            ev.currentTarget.disabled = true;
                            try {
                              const c = await S.geo.locate();
                              await saveObservation({ lat: c.lat, lon: c.lon });
                            } catch (e) {
                              S.toast(S.errorText(e), 'error');
                            }
                            paint();
                          },
                        },
                        S.icon('pin'),
                        t('scan.gps')
                      )
                )
              )
            : null
        ),
        h(
          'div',
          { class: 'print-only' },
          fields([
            [t('card.obs.date'), S.formatDate(o.date)],
            [t('card.obs.place'), o.place],
            [t('card.obs.coords'), S.geo.text(o)],
            ...S.quickRows(o),
            [t('card.obs.notes'), o.notes],
          ]) || h('p', { class: 'fineprint' }, '—')
        )
      );
    }

    /* Raccolte: solo a schermo. Una scheda può stare in più raccolte. */
    function collectionsBlock() {
      const mine = new Set(Array.isArray(sp.collections) ? sp.collections : []);
      const toggle = async (col) => {
        if (mine.has(col.id)) mine.delete(col.id);
        else mine.add(col.id);
        sp.collections = [...mine];
        try {
          await S.db.saveSpecimen(sp);
        } catch (e) {
          S.toast(t('err.storage'), 'error');
        }
        paint();
      };
      const input = h('input', { type: 'text', class: 'input input-compact', id: 'col-quick', placeholder: t('collections.new.hint'), maxlength: '60', 'aria-label': t('collections.new') });
      const create = async () => {
        const name = input.value.trim();
        if (!name) return;
        let col = collections.find((x) => x.name.toLowerCase() === name.toLowerCase());
        try {
          if (!col) {
            col = { id: S.uuid(), name, createdAt: new Date().toISOString(), deleted: false };
            await S.db.saveCollection(col);
            collections = await S.db.listCollections();
          }
          mine.add(col.id);
          sp.collections = [...mine];
          await S.db.saveSpecimen(sp);
        } catch (e) {
          S.toast(t('err.storage'), 'error');
        }
        paint();
      };
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') create();
      });
      return h(
        'section',
        { class: 'sheet-section no-print' },
        h('h2', null, t('catalog.collections')),
        h(
          'div',
          { class: 'chips' },
          collections.map((col) =>
            h('button', { type: 'button', class: 'chip' + (mine.has(col.id) ? ' on' : ''), 'aria-pressed': mine.has(col.id) ? 'true' : 'false', onclick: () => toggle(col) }, mine.has(col.id) ? S.icon('check') : null, col.name)
          ),
          h('span', { class: 'chip-new' }, input, h('button', { type: 'button', class: 'btn btn-small', onclick: create }, S.icon('plus'), t('collections.add')))
        )
      );
    }

    function reliability() {
      const idn = sp.identification || {};
      const ai = idn.ai;
      const lang = S.i18n.lang;
      const tx = sp.texts && sp.texts[lang];
      let aiText = t('card.rel.ai.none');
      if (ai) {
        aiText = (ai.agrees ? t('card.rel.ai.agree') : t('card.rel.ai.disagree', { name: ai.bestMatch || '—' })) + ' · ' + S.percent(ai.confidence) + (ai.model ? ' · ' + ai.model : '');
      }
      const alternatives = (idn.alternatives || []).map((a) => `${a.scientificName} (${S.percent(a.score)})`).join(', ');
      const sources = [
        idn.plantnetVersion || idn.plantnetScore != null ? 'Pl@ntNet' + (idn.plantnetVersion ? ' ' + idn.plantnetVersion : '') : '',
        sp.refs && sp.refs.gbif ? 'GBIF ' + sp.refs.gbif : '',
        sp.refs && sp.refs.powo ? 'POWO ' + sp.refs.powo : '',
        tx && tx.model ? t('card.rel.textsource', { model: tx.model }) : '',
      ]
        .filter(Boolean)
        .join(' · ');
      return section(
        t('card.section.reliability'),
        fields([
          [t('card.rel.plantnet'), idn.plantnetScore != null ? S.percent(idn.plantnetScore) : idn.manual ? '' : '—'],
          [t('card.rel.ai'), aiText],
          [t('card.rel.verified'), idn.verifiedByUser ? S.formatDate(idn.verifiedAt) : ''],
          [t('card.rel.manual'), idn.manual ? (idn.previousName ? t('card.rel.renamed', { name: idn.previousName }) : '✓') : ''],
          [t('card.rel.textedited'), tx && tx.edited ? S.formatDate(tx.editedAt) : ''],
          [t('card.rel.alternatives'), alternatives],
          [t('card.rel.sources'), sources],
        ])
      );
    }

    function paint() {
      if (sp && sp.pending) {
        location.replace('#/new/' + encodeURIComponent(sp.id));
        return;
      }
      if (!sp) {
        root.replaceChildren(h('p', { class: 'notice' }, t('card.missing')), h('p', null, h('a', { class: 'btn', href: '#/' }, S.icon('back'), t('nav.catalog'))));
        return;
      }
      const lang = S.i18n.lang;
      const common = S.commonName(sp);
      const hasText = !!(sp.texts && sp.texts[lang]);
      const hasKey = !!S.settings.get().geminiKey;
      document.title = `Specimen ${String(sp.number).padStart(4, '0')} ${sp.scientificName}`;

      root.replaceChildren(
        h(
          'div',
          { class: 'toolbar no-print' },
          h('a', { class: 'btn btn-ghost', href: '#/' }, S.icon('back'), t('nav.catalog')),
          h('span', { class: 'spacer' }),
          h('a', { class: 'btn btn-ghost', href: '#/card/' + encodeURIComponent(sp.id) + '/edit', 'aria-label': t('edit.action'), title: t('edit.action') }, S.icon('pen'), h('span', { class: 'btn-label' }, t('edit.action'))),
          hasText && hasKey && !generating ? h('button', { type: 'button', class: 'btn btn-ghost', 'aria-label': t('card.text.regenerate'), title: t('card.text.regenerate'), onclick: generate }, S.icon('spark'), h('span', { class: 'btn-label' }, t('card.text.regenerate'))) : null,
          h('a', { class: 'btn', href: '#/export/' + encodeURIComponent(sp.id), 'aria-label': t('export.action'), title: t('export.action') }, S.icon('print'), h('span', { class: 'btn-label' }, t('export.action'))),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-danger',
              'aria-label': t('card.delete'),
              title: t('card.delete'),
              onclick: async () => {
                if (!window.confirm(t('card.delete.confirm', { n: S.cardNumber(sp.number) }))) return;
                try {
                  await S.db.deleteSpecimen(sp.id);
                  S.toast(t('card.deleted'));
                  location.hash = '#/';
                } catch (e) {
                  S.toast(t('err.storage'), 'error');
                }
              },
            },
            S.icon('trash')
          )
        ),
        h(
          'article',
          { class: 'sheet' },
          h('div', { class: 'sheet-meta' }, h('span', { class: 'sheet-brand' }, 'Specimen'), h('span', { class: 'sheet-number' }, S.cardNumber(sp.number))),
          h(
            'div',
            { class: 'sheet-top' },
            photoBlock(),
            h(
              'div',
              { class: 'sheet-names' },
              sp.family || sp.plantType ? h('p', { class: 'eyebrow' }, [sp.family, sp.plantType ? t('type.' + sp.plantType) : ''].filter(Boolean).join(' · ')) : null,
              h('h1', null, common || h('i', null, sp.scientificName)),
              h('p', { class: 'latin' }, h('i', null, sp.scientificName), sp.author ? h('span', { class: 'author' }, ' ' + sp.author) : null),
              sp.identification && sp.identification.verifiedByUser ? h('p', { class: 'badge' }, S.icon('verified'), t('catalog.verified')) : null,
              classification()
            )
          ),
          textBlocks(),
          toxicity(),
          observation(),
          collectionsBlock(),
          reliability(),
          S.sources.section(sp),
          h('p', { class: 'sheet-foot' }, t('card.footer'))
        )
      );
    }

    Promise.all([S.db.getSpecimen(id), S.db.getPhotos(id), S.db.listCollections()])
      .then(([s, p, cols]) => {
        sp = s;
        photos = p || [];
        collections = cols || [];
        if (sp) sp.observation = sp.observation || { date: '', place: '', notes: '' };
        paint();
        /* Alla prima apertura i testi vengono scritti da soli, se la chiave c'è. */
        if (sp && !Object.keys(sp.texts || {}).length && S.settings.get().geminiKey) generate();
      })
      .catch(() => {
        root.replaceChildren(h('p', { class: 'notice notice-error' }, t('err.storage')));
      });

    return root;
  };
})();
