/* Specimen — esportazione PDF per lo schedario: A4 (scheda completa), A5 (compatta),
   A6 (cartoncino fronte e retro), con copertina, indice e divisori.
   L'impaginazione è HTML e CSS; il PDF lo produce il motore di stampa:
   su PC il processo principale di Electron, su Android la stampa di sistema, nel browser la finestra di stampa. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  /* Misure in millimetri: larghezza, altezza, margine. */
  const FORMATS = {
    a4: { w: 210, h: 297, m: 13 },
    a5: { w: 148, h: 210, m: 10 },
    a6: { w: 105, h: 148, m: 6 },
    report: { w: 210, h: 297, m: 13 },
  };

  /* Scelte dell'ultima esportazione, valide finché l'app è aperta. */
  const options = { format: 'a4', scope: '', group: 'none', cover: true, index: true, dividers: true };

  const number4 = (n) => String(n).padStart(4, '0');

  function page(kind, ...kids) {
    return h('div', { class: 'page page-' + kind }, kids);
  }

  function metaLine(sp) {
    return h('div', { class: 'sheet-meta' }, h('span', { class: 'sheet-brand' }, 'Specimen'), h('span', { class: 'sheet-number' }, S.cardNumber(sp.number)));
  }

  function names(sp) {
    const common = S.commonName(sp);
    return [
      sp.family || sp.plantType ? h('p', { class: 'eyebrow' }, [sp.family, sp.plantType ? t('type.' + sp.plantType) : ''].filter(Boolean).join(' · ')) : null,
      h('h1', null, common || h('i', null, sp.scientificName)),
      h('p', { class: 'latin' }, h('i', null, sp.scientificName), sp.author ? h('span', { class: 'author' }, ' ' + sp.author) : null),
    ];
  }

  function photo(photos, cls) {
    const first = photos[0];
    return first
      ? h('figure', { class: cls }, h('img', { src: S.objUrl(first.blob), alt: '' }), h('figcaption', null, t('organ.' + first.organ)))
      : h('figure', { class: cls + ' empty' }, S.icon('leaf'));
  }

  /* ----- A4 e A5: scheda completa ----- */

  function fullSheet(sp, photos) {
    const { section, fields } = S.sheet;
    const tx = (sp.texts && sp.texts[S.i18n.lang]) || null;
    const o = sp.observation || {};
    const idn = sp.identification || {};
    const ai = idn.ai;
    return page(
      'sheet',
      h(
        'article',
        { class: 'sheet' },
        metaLine(sp),
        h(
          'div',
          { class: 'sheet-top' },
          photo(photos, 'sheet-photo print-photo'),
          h('div', { class: 'sheet-names' }, names(sp), idn.verifiedByUser ? h('p', { class: 'badge' }, S.icon('verified'), t('catalog.verified')) : null, S.sheet.classification(sp))
        ),
        tx
          ? [
              section(t('card.section.description'), tx.description ? h('p', { class: 'prose' }, tx.description) : null),
              section(
                t('card.section.morphology'),
                fields([
                  [t('card.habit'), tx.habit],
                  [t('card.height'), tx.height],
                  [t('card.leaves'), tx.leaves],
                  [t('card.flowers'), tx.flowers],
                  [t('card.fruits'), tx.fruits],
                  [t('card.bark'), tx.bark],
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
            ]
          : null,
        S.sheet.toxicity(sp),
        h(
          'div',
          { class: 'sheet-pair' },
          section(
          t('card.section.observation'),
          fields([
            [t('card.obs.date'), S.formatDate(o.date)],
            [t('card.obs.place'), o.place],
            [t('card.obs.coords'), S.geo.text(o)],
            ...S.quickRows(o),
            [t('card.obs.notes'), o.notes],
          ])
        ),
        section(
          t('card.section.reliability'),
          fields([
            [t('card.rel.plantnet'), idn.plantnetScore != null ? S.percent(idn.plantnetScore) : ''],
            [t('card.rel.ai'), ai ? (ai.agrees ? t('card.rel.ai.agree') : t('card.rel.ai.disagree', { name: ai.bestMatch || '—' })) + ' · ' + S.percent(ai.confidence) : ''],
            [t('card.rel.verified'), idn.verifiedByUser ? S.formatDate(idn.verifiedAt) : ''],
            [t('card.rel.manual'), idn.manual ? '✓' : ''],
          ])
        )
        ),
        h('p', { class: 'sheet-foot' }, t('card.footer'))
      )
    );
  }

  /* ----- A6: cartoncino, fronte e retro ----- */

  function toxLine(icon, who, info) {
    const state = info.level != null ? 'l' + info.level : info.effects.length ? 'effects' : 'unknown';
    const mark = info.level != null ? String(info.level) : info.effects.length ? '!' : '?';
    return h('div', { class: 'mini-tox tox-' + state }, S.icon(icon), h('span', { class: 'tox-mark' }, mark), h('span', { class: 'mini-tox-text' }, h('b', null, who + ': '), S.tox.label(info) || t('card.tox.unknown')));
  }

  function indexCard(sp, photos) {
    const found = S.tox.lookup(sp.scientificName);
    const e = found.entry;
    const tx = (sp.texts && sp.texts[S.i18n.lang]) || {};
    const o = sp.observation || {};
    const human = S.tox.human(e);
    const animal = S.tox.animal(e);
    const rows = (list) => h('dl', { class: 'mini-fields' }, list.filter((r) => r[1]).map((r) => [h('dt', null, r[0]), h('dd', null, r[1])]));

    const front = page(
      'face',
      h(
        'div',
        { class: 'face face-front' },
        metaLine(sp),
        photo(photos, 'face-photo'),
        h('div', { class: 'face-names' }, names(sp)),
        h('div', { class: 'face-tox' }, toxLine('human', t('card.tox.human'), human), toxLine('paw', t('card.tox.animals'), animal))
      )
    );

    const back = page(
      'face',
      h(
        'div',
        { class: 'face face-back' },
        h('div', { class: 'sheet-meta' }, h('span', { class: 'face-latin' }, h('i', null, sp.scientificName)), h('span', { class: 'sheet-number' }, S.cardNumber(sp.number))),
        h('h3', null, t('card.section.toxicity')),
        h('div', { class: 'face-tox' }, toxLine('human', t('card.tox.human'), human), toxLine('paw', t('card.tox.animals'), animal)),
        e
          ? rows([
              [t('tox.parts'), S.i18n.lang === 'it' ? e.pi : e.p],
              [t('tox.toxins'), S.tox.toxins(e).slice(0, 4).map((x) => x.name).join(', ')],
            ])
          : h('p', { class: 'face-note' }, t('tox.notfound.short')),
        S.tox.genusNote(found.listedAs || sp.scientificName) ? h('p', { class: 'face-text face-what' }, S.tox.genusNote(found.listedAs || sp.scientificName)) : null,
        tx.description ? [h('h3', null, t('card.section.description')), h('p', { class: 'face-text' }, tx.description)] : null,
        rows([
          [t('card.height'), tx.height],
          [t('card.habitat'), tx.habitat],
          [t('card.flowering'), tx.flowering],
          [t('card.obs.date'), S.formatDate(o.date)],
          [t('card.obs.place'), o.place],
          [t('card.obs.coords'), S.geo.text(o)],
          ...S.quickRows(o),
        ]),
        h('p', { class: 'face-foot' }, e ? t('tox.source') + ': ' + t('tox.source.text') + '. ' : '', t('export.face.foot'))
      )
    );
    return [front, back];
  }

  /* ----- Copertina, indice, divisori ----- */

  function coverPage(title, count) {
    return page(
      'cover',
      h(
        'div',
        { class: 'cover' },
        h('img', { class: 'cover-logo', src: 'img/logo.svg', alt: '' }),
        h('p', { class: 'cover-brand' }, 'Specimen'),
        h('p', { class: 'cover-tag' }, t('app.tagline')),
        h('h1', null, title),
        h('p', { class: 'cover-meta' }, (count === 1 ? t('catalog.count.one') : t('catalog.count.many', { n: count })) + ' · ' + S.formatDate(S.today()))
      )
    );
  }

  function indexPage(list) {
    const column = (title, items) =>
      h(
        'div',
        { class: 'index-block' },
        h('h2', null, title),
        h('ol', { class: 'index-list' }, items.map((it) => h('li', null, h('span', { class: 'index-name' + (it.latin ? ' latin-name' : '') }, it.name), h('span', { class: 'index-dots' }), h('span', { class: 'index-no' }, number4(it.number)))))
      );
    const common = list
      .map((sp) => ({ name: S.commonName(sp), number: sp.number }))
      .filter((x) => x.name)
      .sort((a, b) => a.name.localeCompare(b.name));
    const latin = list.map((sp) => ({ name: sp.scientificName, number: sp.number, latin: true })).sort((a, b) => a.name.localeCompare(b.name));
    return page('index', h('div', { class: 'index' }, h('h1', null, t('export.index')), common.length ? column(t('export.index.common'), common) : null, column(t('export.index.latin'), latin)));
  }

  function dividerPage(title, count) {
    return page('divider', h('div', { class: 'divider' }, h('p', { class: 'divider-brand' }, 'Specimen'), h('h1', null, title), h('p', { class: 'divider-count' }, count === 1 ? t('catalog.count.one') : t('catalog.count.many', { n: count }))));
  }

  /* ----- Relazione: riepilogo e tabella delle specie osservate ----- */

  const REPORT_ROWS = 24;

  function reportPages(list, title) {
    const toxCell = (sp, who) => {
      const entry = S.tox.lookup(sp.scientificName).entry;
      const info = who === 'human' ? S.tox.human(entry) : S.tox.animal(entry);
      if (info.level != null) return String(info.level);
      return info.effects.length ? '!' : '—';
    };
    const dates = list.map((sp) => (sp.observation && sp.observation.date) || '').filter(Boolean).sort();
    const toxic = list.filter((sp) => S.toxicFor(sp, 'human') || S.ANIMALS.some((a) => S.toxicFor(sp, a))).length;
    const summary = h(
      'dl',
      { class: 'report-summary' },
      [
        [t('report.species'), new Set(list.map((sp) => sp.scientificName.toLowerCase())).size],
        [t('report.families'), new Set(list.map((sp) => sp.family).filter(Boolean)).size],
        [t('report.toxic'), toxic],
        [t('report.period'), dates.length ? S.formatDate(dates[0]) + (dates[dates.length - 1] !== dates[0] ? ' – ' + S.formatDate(dates[dates.length - 1]) : '') : '—'],
      ].map((r) => h('div', null, h('dt', null, r[0]), h('dd', null, String(r[1]))))
    );
    const head = h('tr', null, ['N°', t('result.manual.label'), t('edit.common'), t('card.family'), t('card.obs.date'), t('card.obs.place'), t('card.tox.human'), t('card.tox.animals')].map((x) => h('th', null, x)));
    const row = (sp) => {
      const o = sp.observation || {};
      return h('tr', null, h('td', null, number4(sp.number)), h('td', null, h('i', null, sp.scientificName)), h('td', null, S.commonName(sp)), h('td', null, sp.family || ''), h('td', null, o.date || ''), h('td', null, o.place || ''), h('td', { class: 'num' }, toxCell(sp, 'human')), h('td', { class: 'num' }, toxCell(sp, 'animal')));
    };
    const chunks = [];
    for (let i = 0; i < list.length; i += REPORT_ROWS) chunks.push(list.slice(i, i + REPORT_ROWS));
    if (!chunks.length) chunks.push([]);
    return chunks.map((chunk, i) =>
      page(
        'report',
        h('div', { class: 'sheet-meta' }, h('span', { class: 'sheet-brand' }, 'Specimen'), h('span', { class: 'sheet-number' }, i + 1 + ' / ' + chunks.length)),
        i === 0 ? [h('h1', { class: 'report-title' }, t('report.title')), h('p', { class: 'report-sub' }, title + ' · ' + S.formatDate(S.today())), summary] : null,
        h('table', { class: 'report-table' }, h('thead', null, head), h('tbody', null, chunk.map(row))),
        i === chunks.length - 1
          ? h('div', { class: 'report-foot' }, h('p', null, t('card.section.toxicity') + ' 0–4, ! = ' + t('tox.group.effects') + '. ' + t('tox.source') + ': ' + t('tox.source.text') + '.'), h('p', null, t('card.footer')))
          : null
      )
    );
  }

  /* ----- Vista ----- */

  S.views.export = function (singleId) {
    const root = h('section', { class: 'view view-export' });
    const doc = h('div', { class: 'print-doc' });
    const previewWrap = h('div', { class: 'print-preview' }, doc);
    const status = h('p', { class: 'field-status no-print', role: 'status' });
    let specimens = [];
    let collections = [];
    let photosBy = {};
    let single = null;
    let pages = 0;

    function setPageStyle() {
      const f = FORMATS[options.format];
      let style = document.getElementById('specimen-page');
      if (!style) {
        style = document.createElement('style');
        style.id = 'specimen-page';
        document.head.append(style);
      }
      style.textContent = `@page { size: ${f.w}mm ${f.h}mm; margin: ${f.m}mm; }`;
      doc.className = 'print-doc fmt-' + options.format;
      doc.style.setProperty('--pw', f.w + 'mm');
      doc.style.setProperty('--ph', f.h + 'mm');
      doc.style.setProperty('--pm', f.m + 'mm');
    }

    /* A schermo le pagine vengono rimpicciolite per stare nella larghezza disponibile. */
    function fit() {
      const f = FORMATS[options.format];
      const pagePx = (f.w / 25.4) * 96;
      const room = previewWrap.clientWidth || pagePx;
      doc.style.setProperty('--zoom', String(Math.min(1, room / pagePx).toFixed(3)));
    }

    function selected() {
      if (single) return [single];
      const list = options.scope ? specimens.filter((sp) => S.inCollection(sp, options.scope)) : specimens.slice();
      return list.sort(S.SORTS.oldest);
    }

    function scopeTitle() {
      if (single) return S.commonName(single) || single.scientificName;
      const col = collections.find((c) => c.id === options.scope);
      return col ? col.name : t('export.scope.all');
    }

    function build() {
      setPageStyle();
      const list = selected();
      if (options.format === 'report') {
        const out = reportPages(list, scopeTitle());
        pages = out.length;
        S.fill(doc, out);
        fit();
        return list.length;
      }
      const make = (sp) => (options.format === 'a6' ? indexCard(sp, photosBy[sp.id] || []) : fullSheet(sp, photosBy[sp.id] || []));
      const out = [];
      if (!single) {
        if (options.cover) out.push(coverPage(scopeTitle(), list.length));
        if (options.index && list.length) out.push(indexPage(list));
      }
      const groups = single ? [{ title: '', items: list }] : S.groupSpecimens(list, options.group, collections);
      groups.forEach((g) => {
        if (!single && options.dividers && g.title) out.push(dividerPage(g.title, g.items.length));
        g.items.forEach((sp) => out.push(make(sp)));
      });
      const flat = out.flat();
      pages = flat.length;
      S.fill(doc, flat.length ? flat : h('p', { class: 'noresults' }, t('catalog.noresults')));
      fit();
      return list.length;
    }

    async function imagesReady() {
      await Promise.all(
        [...doc.querySelectorAll('img')].map((img) => (img.complete ? Promise.resolve() : new Promise((r) => { img.onload = img.onerror = r; })))
      );
    }

    async function makePdf(button) {
      const say = (text, kind) => {
        status.textContent = text;
        status.className = 'field-status no-print' + (kind ? ' ' + kind : '');
      };
      if (!selected().length) return;
      button.disabled = true;
      say('…');
      const name = `Specimen ${scopeTitle()} ${options.format === 'report' ? t('report.title') : options.format.toUpperCase()}`.replace(/[^\p{L}\p{N} ._-]+/gu, ' ').replace(/\s+/g, ' ').trim();
      document.title = name;
      try {
        await imagesReady();
        if (window.specimenNative && window.specimenNative.savePdf) {
          const r = await window.specimenNative.savePdf({ name: name + '.pdf' });
          if (r && r.saved) say(t('export.saved'), 'good');
          else if (r && r.error) say(t('err.pdf') + ' [' + r.error + ']', 'bad');
          else say('');
        } else if (S.isNativeMobile()) {
          const native = window.Capacitor && window.Capacitor.nativePromise;
          if (typeof native !== 'function') throw new S.AppError('pdf');
          await native('SpecimenPrint', 'print', { name, format: options.format === 'report' ? 'a4' : options.format });
          say('');
        } else {
          window.print();
          say('');
        }
      } catch (e) {
        say(e instanceof S.AppError ? S.errorText(e) : t('err.pdf') + (e && e.message ? ' [' + String(e.message).slice(0, 120) + ']' : ''), 'bad');
      }
      button.disabled = false;
    }

    function paint() {
      const info = h('p', { class: 'help', role: 'status' });
      const refresh = () => {
        const n = build();
        info.textContent = t('export.summary', { cards: n, pages });
      };

      const formatChoice = h(
        'div',
        { class: 'format-choice', role: 'radiogroup', 'aria-label': t('export.format') },
        Object.keys(FORMATS).map((k) => {
          const input = h('input', {
            type: 'radio',
            name: 'format',
            value: k,
            checked: options.format === k,
            onchange: () => {
              options.format = k;
              formatChoice.querySelectorAll('label').forEach((l) => l.classList.toggle('on', l.querySelector('input').checked));
              refresh();
            },
          });
          return h('label', { class: 'format-option' + (options.format === k ? ' on' : '') }, input, h('span', { class: 'format-name' + (k === 'report' ? ' format-name-long' : '') }, k === 'report' ? t('report.title') : k.toUpperCase()), h('span', { class: 'format-text' }, t('export.format.' + k)));
        })
      );

      const check = (key, label) => {
        const input = h('input', {
          type: 'checkbox',
          checked: options[key],
          onchange: () => {
            options[key] = input.checked;
            refresh();
          },
        });
        return h('label', { class: 'check' }, input, label);
      };

      const scope = h(
        'select',
        {
          class: 'input',
          id: 'ex-scope',
          onchange: () => {
            options.scope = scope.value;
            refresh();
          },
        },
        h('option', { value: '' }, `${t('export.scope.all')} (${specimens.length})`),
        collections.map((c) => h('option', { value: c.id, selected: c.id === options.scope }, `${c.name} (${specimens.filter((sp) => S.inCollection(sp, c.id)).length})`))
      );
      const group = h(
        'select',
        {
          class: 'input',
          id: 'ex-group',
          onchange: () => {
            options.group = group.value;
            refresh();
          },
        },
        S.GROUPS.map((k) => h('option', { value: k, selected: k === options.group }, t('catalog.group.' + k)))
      );

      const button = h('button', { type: 'button', class: 'btn btn-primary', onclick: () => makePdf(button) }, S.icon('print'), t(window.specimenNative || S.isNativeMobile() ? 'export.make' : 'export.print'));

      S.fill(
        root,
        h('div', { class: 'toolbar no-print' }, h('a', { class: 'btn btn-ghost', href: single ? '#/card/' + encodeURIComponent(single.id) : '#/' }, S.icon('back'), single ? S.cardNumber(single.number) : t('nav.catalog'))),
        h('div', { class: 'view-head no-print' }, h('div', null, h('h1', null, t('export.title')), h('p', { class: 'lead' }, single ? S.cardNumber(single.number) + ' · ' + single.scientificName : t('export.lead')))),
        h(
          'div',
          { class: 'panel export-panel no-print' },
          h('div', { class: 'field' }, h('span', { class: 'field-label' }, t('export.format')), formatChoice),
          single
            ? null
            : [
                h('div', { class: 'edit-grid' }, h('div', { class: 'field' }, h('label', { for: 'ex-scope' }, t('export.scope')), scope), h('div', { class: 'field' }, h('label', { for: 'ex-group' }, t('export.group')), group)),
                h('div', { class: 'checks' }, check('cover', t('export.cover')), check('index', t('export.index')), check('dividers', t('export.dividers'))),
              ],
          h('div', { class: 'export-go' }, button, info),
          status,
          S.isNativeMobile() ? h('p', { class: 'help' }, t('export.android')) : null
        ),
        h('h2', { class: 'preview-title no-print' }, t('export.preview')),
        previewWrap
      );
      refresh();
    }

    const onResize = () => {
      if (root.isConnected) fit();
      else window.removeEventListener('resize', onResize);
    };
    window.addEventListener('resize', onResize);

    Promise.all([S.db.listSpecimens(), S.db.listCollections(), S.db.allPhotos()])
      .then(([list, cols, photos]) => {
        list = list.filter((sp) => !sp.pending);
        specimens = list;
        collections = cols;
        photosBy = photos;
        if (singleId) {
          single = list.find((sp) => sp.id === singleId) || null;
          if (!single) {
            S.fill(root, h('p', { class: 'notice' }, t('card.missing')), h('p', null, h('a', { class: 'btn', href: '#/' }, S.icon('back'), t('nav.catalog'))));
            return;
          }
        }
        if (options.scope && !cols.some((c) => c.id === options.scope)) options.scope = '';
        paint();
      })
      .catch(() => S.fill(root, h('p', { class: 'notice notice-error' }, t('err.storage'))));

    return root;
  };
})();
