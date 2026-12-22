/* Specimen — strumenti per lo studio e per la consegna: quiz dalle proprie schede, confronto fra due specie,
   glossario, fonti citabili ed esportazione in tabella. Tutto lavora sui dati già presenti nell'app, senza rete. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  const ANIMALS = ['cat', 'dog', 'horse', 'cattle', 'pig'];
  const HABITATS = ['wood', 'meadow', 'wet', 'field', 'urban', 'rock', 'coast'];
  S.ANIMALS = ANIMALS;
  S.HABITATS = HABITATS;

  const shuffle = (list) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };

  const backBar = () => h('div', { class: 'toolbar' }, h('a', { class: 'btn btn-ghost', href: '#/' }, S.icon('back'), t('nav.catalog')));
  const fullName = (sp) => {
    const common = S.commonName(sp);
    return common ? `${common} (${sp.scientificName})` : sp.scientificName;
  };

  /* ---------- Tossicità per chi: filtro del catalogo ---------- */

  /* who: 'human' oppure uno degli animali. Vero se la fonte riporta un livello da 1 a 4 o un effetto.
     Per un animale conta anche il dato generico «animali», quando la fonte non lo limita ad altre specie. */
  S.toxicFor = function (sp, who) {
    const entry = S.tox.lookup(sp.scientificName).entry;
    if (!entry) return false;
    const info = who === 'human' ? S.tox.human(entry) : S.tox.animal(entry);
    if (!(info.level > 0 || info.effects.length)) return false;
    return who === 'human' || !info.species.length || info.species.includes(who);
  };

  /* ---------- Glossario ---------- */

  const glossaryLang = () => (S.glossary[S.i18n.lang] ? S.i18n.lang : 'en');
  let glossRe = null;
  let glossReLang = '';

  function glossMatcher() {
    const lang = S.i18n.lang;
    if (glossReLang !== lang) {
      glossReLang = lang;
      const list = S.glossary[lang];
      glossRe = list ? { re: new RegExp('(^|[^\\p{L}])(' + list.map((e) => e[1]).join('|') + ')(?![\\p{L}])', 'giu'), list: list.map((e) => ({ term: e[0], test: new RegExp('^(?:' + e[1] + ')$', 'iu'), def: e[2] })) } : null;
    }
    return glossRe;
  }

  /* Testo di una scheda con i termini del glossario resi toccabili: ogni termine una volta sola per testo. */
  S.gloss = function (text) {
    const m = glossMatcher();
    if (!m || !text) return text;
    const out = [];
    const seen = new Set();
    let last = 0;
    m.re.lastIndex = 0;
    let hit;
    while ((hit = m.re.exec(text))) {
      const word = hit[2];
      const entry = m.list.find((e) => e.test.test(word));
      if (!entry || seen.has(entry.term)) continue;
      seen.add(entry.term);
      const start = hit.index + hit[1].length;
      out.push(text.slice(last, start));
      out.push(h('button', { type: 'button', class: 'gloss', title: entry.def, onclick: () => S.toast(S.capitalize(entry.term) + ': ' + entry.def) }, word));
      last = start + word.length;
    }
    if (!out.length) return text;
    out.push(text.slice(last));
    return out;
  };

  S.views.glossary = function () {
    const lang = glossaryLang();
    const list = S.glossary[lang].slice().sort((a, b) => a[0].localeCompare(b[0]));
    const body = h('dl', { class: 'glossary' });
    const search = h('input', { type: 'search', class: 'search-input', placeholder: t('glossary.search'), 'aria-label': t('glossary.search'), oninput: () => paint() });
    function paint() {
      const q = search.value.trim().toLowerCase();
      const shown = q ? list.filter((e) => (e[0] + ' ' + e[2]).toLowerCase().includes(q)) : list;
      S.fill(body, shown.length ? shown.map((e) => [h('dt', null, S.capitalize(e[0])), h('dd', null, e[2])]) : h('p', { class: 'noresults' }, t('catalog.noresults')));
    }
    paint();
    return h(
      'section',
      { class: 'view view-glossary' },
      backBar(),
      h('div', { class: 'view-head' }, h('div', null, h('h1', null, t('study.glossary')), lang !== S.i18n.lang ? h('p', { class: 'lead' }, t('glossary.english')) : null)),
      h('div', { class: 'search' }, S.icon('search'), search),
      h('div', { class: 'panel' }, body)
    );
  };

  /* ---------- Quiz ---------- */

  const FAMILIES = ['Rosaceae', 'Fabaceae', 'Asteraceae', 'Lamiaceae', 'Poaceae', 'Apiaceae', 'Brassicaceae', 'Ranunculaceae', 'Fagaceae', 'Pinaceae', 'Solanaceae', 'Liliaceae'];

  function buildQuestions(cards, covers) {
    const withPhoto = cards.filter((sp) => covers[sp.id]);
    const families = [...new Set(cards.map((sp) => sp.family).filter(Boolean))];
    const questions = [];
    const pick = (right, pool) => shuffle([right].concat(shuffle(pool.filter((x) => x !== right)).slice(0, 3)));

    shuffle(withPhoto).forEach((sp) => {
      const others = withPhoto.filter((o) => !S.sameSpecies(o.scientificName, sp.scientificName)).map(fullName);
      const right = fullName(sp);
      if (new Set(others).size >= 3) questions.push({ sp, photo: true, text: t('quiz.q.name'), options: pick(right, [...new Set(others)]), right });
    });
    shuffle(cards).forEach((sp) => {
      if (!sp.family) return;
      const pool = [...new Set(families.concat(FAMILIES))];
      questions.push({ sp, photo: !!covers[sp.id], text: t('quiz.q.family', { name: fullName(sp) }), options: pick(sp.family, pool), right: sp.family });
    });
    shuffle(cards).forEach((sp) => {
      const level = S.tox.human(S.tox.lookup(sp.scientificName).entry).level;
      if (level == null) return;
      const levels = [0, 1, 2, 3, 4].map((n) => t('tox.level.' + n));
      questions.push({ sp, photo: !!covers[sp.id], text: t('quiz.q.tox', { name: fullName(sp) }), options: levels, right: levels[level] });
    });
    return shuffle(questions).slice(0, 10);
  }

  S.views.quiz = function () {
    const root = h('section', { class: 'view view-quiz' });
    let cards = [];
    let covers = {};
    let questions = [];
    let index = 0;
    let score = 0;
    let answered = null;

    function start() {
      questions = buildQuestions(cards, covers);
      index = 0;
      score = 0;
      answered = null;
      paint();
    }

    function paint() {
      const head = h('div', { class: 'view-head' }, h('div', null, h('h1', null, t('study.quiz')), h('p', { class: 'lead' }, t('quiz.lead'))));
      if (cards.length < 4 || !questions.length) {
        S.fill(root, backBar(), head, h('p', { class: 'notice' }, t('quiz.need')));
        return;
      }
      if (index >= questions.length) {
        S.fill(
          root,
          backBar(),
          head,
          h('div', { class: 'panel quiz-end' }, h('p', { class: 'quiz-score' }, t('quiz.result', { score, total: questions.length })), h('button', { type: 'button', class: 'btn btn-primary', onclick: start }, t('quiz.again')))
        );
        return;
      }
      const q = questions[index];
      const cover = covers[q.sp.id];
      S.fill(
        root,
        backBar(),
        head,
        h(
          'div',
          { class: 'panel quiz' },
          h('p', { class: 'quiz-progress' }, t('quiz.progress', { n: index + 1, total: questions.length })),
          q.photo && cover ? h('img', { class: 'quiz-photo', src: S.objUrl(cover.blob), alt: '' }) : null,
          h('h2', { class: 'quiz-question' }, q.text),
          h(
            'div',
            { class: 'quiz-options' },
            q.options.map((opt) =>
              h(
                'button',
                {
                  type: 'button',
                  class: 'quiz-option' + (answered != null && opt === q.right ? ' right' : '') + (answered === opt && opt !== q.right ? ' wrong' : ''),
                  disabled: answered != null,
                  onclick: () => {
                    answered = opt;
                    if (opt === q.right) score += 1;
                    paint();
                  },
                },
                opt
              )
            )
          ),
          answered != null
            ? h(
                'div',
                { class: 'quiz-after', role: 'status' },
                h('p', { class: answered === q.right ? 'good' : 'bad' }, answered === q.right ? t('quiz.right') : t('quiz.wrong', { answer: q.right })),
                h(
                  'div',
                  { class: 'actions' },
                  h('a', { class: 'btn', href: '#/card/' + encodeURIComponent(q.sp.id) }, t('quiz.open')),
                  h(
                    'button',
                    {
                      type: 'button',
                      class: 'btn btn-primary',
                      onclick: () => {
                        index += 1;
                        answered = null;
                        paint();
                      },
                    },
                    t('quiz.next')
                  )
                )
              )
            : null
        )
      );
    }

    Promise.all([S.db.listSpecimens(), S.db.getCovers()])
      .then(([list, cov]) => {
        cards = list.filter((sp) => !sp.pending);
        covers = cov;
        start();
      })
      .catch(() => S.fill(root, h('p', { class: 'notice notice-error' }, t('err.storage'))));
    return root;
  };

  /* ---------- Confronto fra due schede ---------- */

  S.views.compare = function (idA, idB) {
    const root = h('section', { class: 'view view-compare' });
    let cards = [];
    let covers = {};
    let a = idA || '';
    let b = idB || '';

    const toxText = (sp, who) => {
      const entry = S.tox.lookup(sp.scientificName).entry;
      const info = who === 'human' ? S.tox.human(entry) : S.tox.animal(entry);
      const label = S.tox.label(info);
      if (!label) return t('card.tox.unknown');
      const species = info.species.length ? ' (' + info.species.map((x) => t('tox.animal.' + x)).join(', ') + ')' : '';
      return (info.level != null ? info.level + ' · ' : '') + label + species;
    };

    function rows(x, y) {
      const lang = S.i18n.lang;
      const tx = (sp) => (sp.texts && sp.texts[lang]) || {};
      const parts = (sp) => {
        const e = S.tox.lookup(sp.scientificName).entry;
        return e ? (lang === 'it' ? e.pi : e.p) || '' : '';
      };
      const row = (label, get) => [label, get(x) || '', get(y) || ''];
      return [
        row(t('result.manual.label'), (sp) => sp.scientificName),
        row(t('card.family'), (sp) => sp.family),
        row(t('edit.type'), (sp) => (sp.plantType ? t('type.' + sp.plantType) : '')),
        row(t('card.habit'), (sp) => tx(sp).habit),
        row(t('card.height'), (sp) => tx(sp).height),
        row(t('card.leaves'), (sp) => tx(sp).leaves),
        row(t('card.flowers'), (sp) => tx(sp).flowers),
        row(t('card.fruits'), (sp) => tx(sp).fruits),
        row(t('card.bark'), (sp) => tx(sp).bark),
        row(t('card.habitat'), (sp) => tx(sp).habitat),
        row(t('card.distribution'), (sp) => tx(sp).distribution),
        row(t('card.flowering'), (sp) => tx(sp).flowering),
        row(t('card.section.toxicity') + ' — ' + t('card.tox.human'), (sp) => toxText(sp, 'human')),
        row(t('card.section.toxicity') + ' — ' + t('card.tox.animals'), (sp) => toxText(sp, 'animal')),
        row(t('tox.parts'), parts),
      ].filter((r) => r[1] || r[2]);
    }

    function paint() {
      const head = h('div', { class: 'view-head' }, h('div', null, h('h1', null, t('study.compare')), h('p', { class: 'lead' }, t('compare.lead'))));
      if (cards.length < 2) {
        S.fill(root, backBar(), head, h('p', { class: 'notice' }, t('compare.need')));
        return;
      }
      const select = (value, onchange, label) => {
        const el = h(
          'select',
          { class: 'input', 'aria-label': label, onchange: () => onchange(el.value) },
          h('option', { value: '' }, t('compare.pick')),
          cards.map((sp) => h('option', { value: sp.id, selected: sp.id === value }, S.cardNumber(sp.number) + ' · ' + fullName(sp)))
        );
        return el;
      };
      const x = cards.find((sp) => sp.id === a);
      const y = cards.find((sp) => sp.id === b);
      const photo = (sp) => (sp && covers[sp.id] ? h('img', { class: 'compare-photo', src: S.objUrl(covers[sp.id].blob), alt: '' }) : h('div', { class: 'compare-photo compare-photo-empty' }, S.icon('leaf')));
      S.fill(
        root,
        backBar(),
        head,
        h(
          'div',
          { class: 'compare-grid compare-top' },
          h('div', null, select(a, (v) => ((a = v), paint()), t('compare.pick') + ' 1'), photo(x)),
          h('div', null, select(b, (v) => ((b = v), paint()), t('compare.pick') + ' 2'), photo(y))
        ),
        x && y
          ? h(
              'div',
              { class: 'panel compare-table' },
              rows(x, y).map((r) =>
                h(
                  'div',
                  { class: 'compare-row' + (r[1] !== r[2] ? ' differs' : '') },
                  h('p', { class: 'compare-label' }, r[0]),
                  h('div', { class: 'compare-grid' }, h('p', null, r[1] || '—'), h('p', null, r[2] || '—'))
                )
              )
            )
          : null
      );
    }

    Promise.all([S.db.listSpecimens(), S.db.getCovers()])
      .then(([list, cov]) => {
        cards = list.filter((sp) => !sp.pending).sort(S.SORTS.latin);
        covers = cov;
        paint();
      })
      .catch(() => S.fill(root, h('p', { class: 'notice notice-error' }, t('err.storage'))));
    return root;
  };

  /* ---------- Fonti e citazione ---------- */

  const wikiHost = () => (S.i18n.lang === 'zh' ? 'zh' : S.i18n.lang) + '.wikipedia.org';

  S.sources = {
    links(sp) {
      const q = encodeURIComponent(sp.scientificName);
      const gbif = sp.refs && /^\d+$/.test(String(sp.refs.gbif || '')) ? 'https://www.gbif.org/species/' + sp.refs.gbif : 'https://www.gbif.org/species/search?q=' + q;
      return [
        ['GBIF', gbif],
        ['Plants of the World Online (Kew)', 'https://powo.science.kew.org/results?q=' + q],
        ['Wikipedia', 'https://' + wikiHost() + '/wiki/Special:Search?search=' + q],
      ];
    },

    /* Citazione della scheda, pronta da incollare in una relazione. */
    citation(sp) {
      const idn = sp.identification || {};
      const o = sp.observation || {};
      const method = [
        idn.manual ? t('card.rel.manual') : '',
        idn.plantnetScore != null ? 'Pl@ntNet' + (idn.plantnetVersion ? ' ' + idn.plantnetVersion : '') + ' (' + S.percent(idn.plantnetScore) + ')' : '',
        idn.ai && idn.ai.model ? idn.ai.model + (idn.ai.agrees ? ' (' + t('card.rel.ai.agree') + ')' : '') : '',
        idn.verifiedByUser ? t('card.rel.verified') : '',
      ].filter(Boolean);
      const when = [S.formatDate(o.date), o.place, S.geo.text(o)].filter(Boolean).join(', ');
      return [
        sp.scientificName + (sp.author ? ' ' + sp.author : '') + (sp.family ? ' (' + sp.family + ')' : ''),
        t('sources.cite.card', { number: String(sp.number).padStart(4, '0') }),
        when ? t('sources.cite.observed', { when }) : '',
        method.length ? t('sources.cite.id', { method: method.join(', ') }) : '',
        S.tox.lookup(sp.scientificName).entry ? t('sources.cite.tox') : '',
        t('sources.cite.accessed', { date: S.formatDate(S.today()) }),
      ]
        .filter(Boolean)
        .join('. ') + '.';
    },

    async copy(text) {
      try {
        await navigator.clipboard.writeText(text);
      } catch (e) {
        const area = h('textarea', { class: 'visually-hidden' });
        area.value = text;
        document.body.append(area);
        area.select();
        document.execCommand('copy');
        area.remove();
      }
    },

    /* Sezione della scheda: solo a schermo. */
    section(sp) {
      const text = this.citation(sp);
      return S.sheet.section(
        t('card.section.sources'),
        h(
          'div',
          { class: 'sources no-print' },
          h('p', { class: 'fineprint' }, t('sources.lead')),
          h('div', { class: 'source-links' }, this.links(sp).map((l) => h('a', { class: 'btn btn-small', href: l[1], target: '_blank', rel: 'noopener' }, l[0]))),
          h('p', { class: 'field-label' }, t('sources.cite')),
          h('p', { class: 'citation' }, text),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-small',
              onclick: async () => {
                await this.copy(text);
                S.toast(t('sources.copied'));
              },
            },
            t('sources.copy')
          )
        )
      );
    },
  };

  /* ---------- Tabella CSV ---------- */

  S.table = {
    /* Righe per l'esportazione: la prima è l'intestazione. */
    rows(list, collections) {
      const lang = S.i18n.lang;
      const head = [
        'N°',
        t('result.manual.label'),
        t('edit.author'),
        t('edit.common'),
        t('card.family'),
        t('edit.type'),
        t('card.obs.date'),
        t('card.obs.place'),
        'Lat',
        'Lon',
        t('obs.habitat'),
        t('obs.height'),
        t('obs.flowering'),
        t('obs.fruiting'),
        t('card.obs.notes'),
        t('card.section.toxicity') + ' — ' + t('card.tox.human') + ' (0-4)',
        t('card.section.toxicity') + ' — ' + t('card.tox.human'),
        t('card.section.toxicity') + ' — ' + t('card.tox.animals') + ' (0-4)',
        t('card.section.toxicity') + ' — ' + t('card.tox.animals'),
        t('tox.parts'),
        t('catalog.collections'),
        'Pl@ntNet %',
        t('card.rel.manual'),
      ];
      const body = list.map((sp) => {
        const o = sp.observation || {};
        const idn = sp.identification || {};
        const entry = S.tox.lookup(sp.scientificName).entry;
        const hu = S.tox.human(entry);
        const an = S.tox.animal(entry);
        const species = an.species.length ? ' (' + an.species.map((x) => t('tox.animal.' + x)).join(', ') + ')' : '';
        return [
          sp.number,
          sp.scientificName,
          sp.author || '',
          S.commonName(sp),
          sp.family || '',
          sp.plantType ? t('type.' + sp.plantType) : '',
          o.date || '',
          o.place || '',
          S.geo.has(o) ? o.lat : '',
          S.geo.has(o) ? o.lon : '',
          o.habitat && HABITATS.includes(o.habitat) ? t('obs.habitat.' + o.habitat) : '',
          o.height || '',
          o.flowering ? '1' : '',
          o.fruiting ? '1' : '',
          o.notes || '',
          hu.level != null ? hu.level : '',
          S.tox.label(hu),
          an.level != null ? an.level : '',
          S.tox.label(an) + (S.tox.label(an) ? species : ''),
          entry ? (lang === 'it' ? entry.pi : entry.p) || '' : '',
          (collections || []).filter((c) => S.inCollection(sp, c.id)).map((c) => c.name).join(' | '),
          idn.plantnetScore != null ? Math.round(idn.plantnetScore * 100) : '',
          idn.manual ? '1' : '',
        ];
      });
      return [head].concat(body);
    },

    /* Il separatore segue le abitudini del foglio di calcolo locale: punto e virgola dove il decimale è la virgola. */
    csv(rows) {
      const sep = (1.5).toLocaleString().includes(',') ? ';' : ',';
      /* Una cella che comincia con = + - @ verrebbe letta come formula: la si rende testo. */
      const cell = (v) => {
        let s = String(v == null ? '' : v);
        if (typeof v !== 'number' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
        return /[";,\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      };
      return '\ufeff' + rows.map((r) => r.map(cell).join(sep)).join('\r\n') + '\r\n';
    },

    /* Risolve con il numero di schede esportate. */
    async export() {
      const [list, collections] = await Promise.all([S.db.listSpecimens(), S.db.listCollections()]);
      const cards = list.filter((sp) => !sp.pending).sort(S.SORTS.oldest);
      await S.saveFile(`Specimen-${S.today()}.csv`, this.csv(this.rows(cards, collections)), 'text/csv');
      return cards.length;
    },
  };
})();
