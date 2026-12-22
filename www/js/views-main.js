/* Specimen — cornice dell'app, catalogo e impostazioni. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  /* Nome comune nella lingua corrente, se noto. */
  S.commonName = function (sp) {
    const lang = S.i18n.lang;
    const fromService = sp.commonNames && sp.commonNames[lang] && sp.commonNames[lang][0];
    const fromText = sp.texts && sp.texts[lang] && sp.texts[lang].commonName;
    return S.capitalize(fromService || fromText || '');
  };

  S.views.shell = function (content, route) {
    const link = (href, name, icon, label) =>
      h('a', { href, class: 'navlink' + (route === name ? ' on' : ''), 'aria-label': label, title: label }, S.icon(icon), h('span', { class: 'navlabel' }, label));
    return h(
      'div',
      { class: 'shell' },
      h(
        'header',
        { class: 'topbar no-print' },
        h(
          'a',
          { class: 'brand', href: '#/' },
          h('img', { class: 'brand-mark', src: 'img/logo.svg', alt: '' }),
          h('span', { class: 'brand-text' }, h('span', { class: 'brand-name' }, 'Specimen'), h('span', { class: 'brand-tag' }, t('app.tagline')))
        ),
        h('nav', { class: 'topnav' }, link('#/', '', 'leaf', t('nav.catalog')), link('#/settings', 'settings', 'settings', t('nav.settings')))
      ),
      h('main', { class: 'main' }, content)
    );
  };

  /* ---------- Catalogo ---------- */

  S.PLANT_TYPES = ['tree', 'shrub', 'herb', 'climber', 'succulent', 'fern', 'grass', 'aquatic', 'other'];

  /* Raccolta scelta come filtro: resta attiva finché l'app è aperta. */
  let activeCollection = '';
  /* Filtro «tossica per»: stessa durata. */
  let toxFor = '';

  const SORTS = S.SORTS;

  S.views.catalog = function () {
    let cfg = S.settings.get();
    const hasKeys = !!(cfg.plantnetKey || cfg.geminiKey);
    let all = [];
    let pending = [];
    let covers = {};
    let collections = [];
    let loaded = false;

    const count = h('p', { class: 'count' });
    const results = h('div', { class: 'results' });
    const chips = h('div', { class: 'chips', role: 'group', 'aria-label': t('catalog.collections') });
    const search = h('input', {
      type: 'search',
      class: 'search-input',
      placeholder: t('catalog.search'),
      'aria-label': t('catalog.search'),
      oninput: () => paint(),
    });
    const searchBox = h('div', { class: 'search' }, S.icon('search'), search);

    const select = (id, label, value, options, onchange) => {
      const el = h('select', { class: 'input input-compact', id, onchange: () => onchange(el.value) }, options.map((o) => h('option', { value: o[0], selected: o[0] === value }, o[1])));
      return h('div', { class: 'control' }, h('label', { for: id }, label), el);
    };
    const controls = h(
      'div',
      { class: 'controls' },
      searchBox,
      select('cat-group', t('catalog.group'), cfg.catalogGroup, S.GROUPS.map((k) => [k, t('catalog.group.' + k)]), (v) => {
        cfg = S.settings.set({ catalogGroup: v });
        paint();
      }),
      select('cat-sort', t('catalog.sort'), cfg.catalogSort, Object.keys(SORTS).map((k) => [k, t('catalog.sort.' + k)]), (v) => {
        cfg = S.settings.set({ catalogSort: v });
        paint();
      }),
      select('cat-toxfor', t('catalog.toxfor'), toxFor, [['', t('catalog.toxfor.any')], ['human', t('catalog.toxfor.human')]].concat(S.ANIMALS.map((a) => [a, S.capitalize(t('tox.animal.' + a))])), (v) => {
        toxFor = v;
        paint();
      })
    );
    const studyBar = h(
      'div',
      { class: 'study-bar' },
      h('a', { class: 'chip chip-link', href: '#/quiz' }, S.icon('spark'), t('study.quiz')),
      h('a', { class: 'chip chip-link', href: '#/compare' }, S.icon('search'), t('study.compare')),
      h('a', { class: 'chip chip-link', href: '#/glossary' }, S.icon('leaf'), t('study.glossary'))
    );
    const body = h('div', { class: 'catalog-body' });

    const root = h(
      'section',
      { class: 'view view-catalog' },
      h(
        'div',
        { class: 'view-head' },
        h('div', null, h('h1', null, t('catalog.title')), count),
        h('div', { class: 'head-actions' }, h('a', { class: 'btn', href: '#/export' }, S.icon('print'), t('export.action')), h('a', { class: 'btn btn-primary', href: '#/new' }, S.icon('plus'), t('catalog.new')))
      ),
      body
    );

    function setupNotice() {
      return h(
        'div',
        { class: 'notice notice-setup' },
        S.icon('settings'),
        h('div', null, h('strong', null, t('catalog.setup.title')), h('p', null, t('catalog.setup.text')), h('div', { class: 'notice-actions' }, h('a', { class: 'btn btn-primary', href: '#/guide' }, t('guide.action')), h('a', { class: 'btn', href: '#/settings' }, t('catalog.setup.action'))))
      );
    }

    /* Piante fotografate e salvate per dopo: aprono la schermata di riconoscimento con le foto già pronte. */
    function pendingBlock() {
      if (!pending.length) return null;
      return h(
        'div',
        { class: 'pending' },
        h('h2', { class: 'group-title' }, S.icon('clock'), t('pending.title'), h('span', { class: 'group-count' }, pending.length)),
        h('p', { class: 'help' }, t('pending.lead')),
        h(
          'div',
          { class: 'grid' },
          pending.map((sp) => {
            const cover = covers[sp.id];
            const o = sp.observation || {};
            return h(
              'a',
              { class: 'tile tile-pending', href: '#/new/' + encodeURIComponent(sp.id) },
              h('div', { class: 'tile-photo' }, cover ? h('img', { src: S.objUrl(cover.blob), alt: '', loading: 'lazy' }) : S.icon('leaf', 'tile-placeholder'), h('span', { class: 'tile-number' }, S.cardNumber(sp.number))),
              h('div', { class: 'tile-body' }, h('h2', { class: 'tile-name' }, t('pending.title')), h('p', { class: 'tile-meta' }, h('span', { class: 'tile-family' }, [S.formatDate(o.date), o.place].filter(Boolean).join(' · '))))
            );
          })
        )
      );
    }

    function tile(sp) {
      const cover = covers[sp.id];
      const common = S.commonName(sp);
      return h(
        'a',
        { class: 'tile', href: '#/card/' + encodeURIComponent(sp.id) },
        h(
          'div',
          { class: 'tile-photo' },
          cover ? h('img', { src: S.objUrl(cover.blob), alt: '', loading: 'lazy' }) : S.icon('leaf', 'tile-placeholder'),
          h('span', { class: 'tile-number' }, S.cardNumber(sp.number)),
          toxMark(sp)
        ),
        h(
          'div',
          { class: 'tile-body' },
          h('h2', { class: 'tile-name' }, common || h('i', null, sp.scientificName)),
          common ? h('p', { class: 'tile-latin' }, sp.scientificName) : null,
          h(
            'p',
            { class: 'tile-meta' },
            h('span', { class: 'tile-family' }, sp.family || ''),
            sp.identification && sp.identification.verifiedByUser ? h('span', { class: 'badge' }, S.icon('verified'), t('catalog.verified')) : null
          )
        )
      );
    }

    /* Segno di tossicità per l'uomo sulla miniatura: solo se la fonte riporta un livello da 1 a 4 o un effetto. */
    function toxMark(sp) {
      const state = S.tox.state(sp.scientificName);
      if (state === 'unknown' || state === 'l0') return null;
      const info = S.tox.human(S.tox.lookup(sp.scientificName).entry);
      const label = t('card.section.toxicity') + ': ' + S.tox.label(info);
      return h('span', { class: 'tile-tox tox-' + state, title: label, 'aria-label': label }, state === 'effects' ? '!' : state.slice(1));
    }

    const inCollection = (sp, id) => Array.isArray(sp.collections) && sp.collections.includes(id);

    function paintChips() {
      if (activeCollection && !collections.some((c) => c.id === activeCollection)) activeCollection = '';
      const chip = (id, label, n) =>
        h(
          'button',
          {
            type: 'button',
            class: 'chip' + (activeCollection === id ? ' on' : ''),
            'aria-pressed': activeCollection === id ? 'true' : 'false',
            onclick: () => {
              activeCollection = id;
              paint();
            },
          },
          label,
          h('span', { class: 'chip-count' }, n)
        );
      S.fill(
        chips,
        chip('', t('catalog.collections.all'), all.length),
        collections.map((c) => chip(c.id, c.name, all.filter((sp) => inCollection(sp, c.id)).length)),
        h('a', { class: 'chip chip-link', href: '#/collections' }, S.icon('pen'), t('catalog.collections.manage'))
      );
    }

    const groups = (list) => S.groupSpecimens(list, cfg.catalogGroup, collections);

    function paint() {
      if (!loaded) return;
      count.textContent = all.length === 1 ? t('catalog.count.one') : t('catalog.count.many', { n: all.length });

      if (!all.length) {
        S.fill(
          body,
          pendingBlock(),
          pending.length
            ? null
            : h(
            'div',
            { class: 'empty' },
            h('img', { class: 'empty-art', src: 'img/logo.svg', alt: '' }),
            h('h2', null, t('catalog.empty.title')),
            h('p', null, t('catalog.empty.text')),
            h('a', { class: 'btn btn-primary', href: '#/new' }, S.icon('camera'), t('catalog.new'))
          ),
          hasKeys ? null : setupNotice()
        );
        return;
      }

      paintChips();
      const q = search.value.trim().toLowerCase();
      let list = activeCollection ? all.filter((sp) => inCollection(sp, activeCollection)) : all.slice();
      if (toxFor) list = list.filter((sp) => S.toxicFor(sp, toxFor));
      if (q) {
        list = list.filter((sp) => {
          const names = Object.values(sp.commonNames || {}).flat().join(' ');
          const type = sp.plantType ? t('type.' + sp.plantType) : '';
          const hay = [sp.scientificName, sp.family, names, type, sp.observation && sp.observation.place, S.cardNumber(sp.number)].join(' ').toLowerCase();
          return hay.includes(q);
        });
      }
      list.sort(SORTS[cfg.catalogSort] || SORTS.newest);

      S.fill(
        results,
        list.length
          ? groups(list).map((g) => [
              g.title ? h('h2', { class: 'group-title' }, g.title, h('span', { class: 'group-count' }, g.items.length)) : null,
              h('div', { class: 'grid' }, g.items.map(tile)),
            ])
          : h('p', { class: 'noresults' }, t('catalog.noresults'))
      );
      if (!body.contains(controls)) S.fill(body, hasKeys ? null : setupNotice(), pendingBlock(), studyBar, controls, chips, results);
    }

    Promise.all([S.db.listSpecimens(), S.db.getCovers(), S.db.listCollections()])
      .then(([list, cov, cols]) => {
        all = list.filter((sp) => !sp.pending);
        pending = list.filter((sp) => sp.pending);
        covers = cov;
        collections = cols;
        loaded = true;
        paint();
      })
      .catch(() => {
        S.fill(body, h('p', { class: 'notice notice-error' }, t('err.storage')));
      });

    return root;
  };

  /* ---------- Raccolte ---------- */

  S.views.collections = function () {
    const list = h('div', { class: 'collection-list' });
    let collections = [];
    let specimens = [];

    const nameInput = h('input', { type: 'text', class: 'input', id: 'col-new', placeholder: t('collections.new.hint'), maxlength: '60' });
    const add = async () => {
      const name = nameInput.value.trim();
      if (!name) return;
      if (collections.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
        S.toast(t('collections.exists'), 'error');
        return;
      }
      try {
        await S.db.saveCollection({ id: S.uuid(), name, createdAt: new Date().toISOString(), deleted: false });
        nameInput.value = '';
        await load();
      } catch (e) {
        S.toast(t('err.storage'), 'error');
      }
    };
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') add();
    });

    function row(col) {
      const n = specimens.filter((sp) => Array.isArray(sp.collections) && sp.collections.includes(col.id)).length;
      const input = h('input', {
        type: 'text',
        class: 'input',
        value: col.name,
        maxlength: '60',
        'aria-label': t('collections.name'),
        onchange: async () => {
          const name = input.value.trim();
          if (!name) {
            input.value = col.name;
            return;
          }
          col.name = name;
          try {
            await S.db.saveCollection(col);
            S.toast(t('card.saved'));
          } catch (e) {
            S.toast(t('err.storage'), 'error');
          }
        },
      });
      return h(
        'div',
        { class: 'collection-row' },
        input,
        h('span', { class: 'collection-count' }, n === 1 ? t('catalog.count.one') : t('catalog.count.many', { n })),
        h(
          'button',
          {
            type: 'button',
            class: 'btn btn-danger btn-small',
            'aria-label': t('card.delete') + ' — ' + col.name,
            title: t('card.delete'),
            onclick: async () => {
              if (!window.confirm(t('collections.delete.confirm', { name: col.name }))) return;
              try {
                await S.db.deleteCollection(col.id);
                await load();
              } catch (e) {
                S.toast(t('err.storage'), 'error');
              }
            },
          },
          S.icon('trash')
        )
      );
    }

    async function load() {
      [collections, specimens] = await Promise.all([S.db.listCollections(), S.db.listSpecimens()]);
      S.fill(list, collections.length ? collections.map(row) : h('p', { class: 'help' }, t('collections.empty')));
    }
    load().catch(() => S.fill(list, h('p', { class: 'notice notice-error' }, t('err.storage'))));

    return h(
      'section',
      { class: 'view view-collections' },
      h('div', { class: 'toolbar' }, h('a', { class: 'btn btn-ghost', href: '#/' }, S.icon('back'), t('nav.catalog'))),
      h('div', { class: 'view-head' }, h('div', null, h('h1', null, t('collections.title')), h('p', { class: 'lead' }, t('collections.lead')))),
      h(
        'div',
        { class: 'panel' },
        h('div', { class: 'field' }, h('label', { for: 'col-new' }, t('collections.new')), h('div', { class: 'field-row' }, nameInput, h('button', { type: 'button', class: 'btn btn-primary', onclick: add }, S.icon('plus'), t('collections.add'))))
      ),
      h('div', { class: 'panel' }, list)
    );
  };

  /* Campo per una chiave personale, con «mostra» e «prova»: usato nelle impostazioni e nella guida. */
  function keyField(opts) {
    const store = (value) => {
      const next = S.settings.set({ [opts.prop]: value });
      if (opts.onset) opts.onset(next);
    };
    const status = h('p', { class: 'field-status', role: 'status' });
    const input = h('input', {
      type: 'password',
      class: 'input',
      id: opts.id,
      value: S.settings.get()[opts.prop],
      autocomplete: 'off',
      spellcheck: 'false',
      onchange: () => {
        store(input.value.trim());
        status.textContent = '';
        status.className = 'field-status';
      },
    });
    const toggle = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-small',
        onclick: () => {
          const show = input.type === 'password';
          input.type = show ? 'text' : 'password';
          toggle.textContent = show ? t('settings.hide') : t('settings.show');
        },
      },
      t('settings.show')
    );
    const test = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-small',
        onclick: async () => {
          const key = input.value.trim();
          store(key);
          if (!key) {
            status.textContent = t('settings.test.empty');
            status.className = 'field-status bad';
            return;
          }
          test.disabled = true;
          status.textContent = '…';
          status.className = 'field-status';
          try {
            await opts.test(key);
            status.textContent = t('settings.test.ok');
            status.className = 'field-status good';
          } catch (e) {
            status.textContent = S.errorText(e);
            status.className = 'field-status bad';
          }
          test.disabled = false;
        },
      },
      t('settings.test')
    );
    return h(
      'div',
      { class: 'field' },
      h('label', { for: opts.id }, opts.label),
      h('div', { class: 'field-row' }, input, toggle, test),
      status,
      opts.help ? h('p', { class: 'help' }, opts.help, ' ', h('a', { href: opts.url, target: '_blank', rel: 'noopener' }, opts.linkText)) : null
    );
  }

  /* ---------- Guida alle chiavi ---------- */

  S.views.guide = function () {
    const done = h('div', { class: 'guide-done' });
    const check = () => {
      const c = S.settings.get();
      S.fill(done, c.plantnetKey && c.geminiKey ? h('div', { class: 'verdict verdict-good', role: 'status' }, S.icon('verified'), h('div', null, h('strong', null, t('guide.done')), h('p', null, h('a', { class: 'btn btn-primary', href: '#/new' }, S.icon('camera'), t('catalog.new'))))) : null);
    };
    const steps = (keys, extra) =>
      h(
        'ol',
        { class: 'guide-steps' },
        keys.map((k, i) => h('li', null, h('span', { class: 'guide-num', 'aria-hidden': 'true' }, String(i + 1)), h('div', { class: 'guide-step' }, h('p', null, t(k)), extra[i] || null)))
      );
    const open = (url, label) => h('a', { class: 'btn btn-small', href: url, target: '_blank', rel: 'noopener' }, label);
    const root = h(
      'section',
      { class: 'view view-guide' },
      h('div', { class: 'toolbar' }, h('a', { class: 'btn btn-ghost', href: '#/settings' }, S.icon('back'), t('nav.settings'))),
      h('div', { class: 'view-head' }, h('div', null, h('h1', null, t('guide.title')), h('p', { class: 'lead' }, t('guide.lead')))),
      h(
        'div',
        { class: 'panel' },
        h('h2', null, t('guide.pn.title')),
        steps(['guide.pn.1', 'guide.pn.2', 'guide.pn.3', 'guide.pn.4'], {
          0: open('https://my.plantnet.org/', t('settings.plantnet.link')),
          3: keyField({ id: 'guide-plantnet', prop: 'plantnetKey', label: t('settings.plantnet'), test: (k) => S.plantnet.test(k), onset: check }),
        })
      ),
      h(
        'div',
        { class: 'panel' },
        h('h2', null, t('guide.gm.title')),
        steps(['guide.gm.1', 'guide.gm.2', 'guide.gm.3'], {
          0: open('https://aistudio.google.com/', t('settings.gemini.link')),
          2: keyField({ id: 'guide-gemini', prop: 'geminiKey', label: t('settings.gemini'), test: (k) => S.gemini.listModels(k), onset: check }),
        })
      ),
      h('p', { class: 'help' }, t('guide.note')),
      done
    );
    check();
    return root;
  };

  /* ---------- Impostazioni ---------- */

  S.views.settings = function () {
    let cfg = S.settings.get();

    /* Sincronizzazione Wi-Fi: il PC ospita, il telefono si collega. */
    function syncPanel() {
      const status = h('p', { class: 'field-status', role: 'status' });
      const say = (text, kind) => {
        status.textContent = text;
        status.className = 'field-status' + (kind ? ' ' + kind : '');
      };

      if (window.specimenNative && window.specimenNative.syncStart) {
        const box = h('div', { class: 'sync-box' });
        const onSync = (e) => {
          if (!box.isConnected) {
            window.removeEventListener('specimen-sync', onSync);
            return;
          }
          const d = e.detail || {};
          if (d.stage === 'stopped') {
            idle();
            say(t(d.reason === 'locked' ? 'settings.sync.host.locked' : 'settings.sync.host.expired'), d.reason === 'locked' ? 'bad' : '');
          } else if (d.stage === 'done') say(t('settings.sync.host.done', { n: d.received }), 'good');
          else if (d.stage === 'manifest') say(t('settings.sync.host.working', { n: d.sending }));
        };
        const idle = () => {
          S.fill(
            box,
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-primary',
                onclick: async () => {
                  const r = await window.specimenNative.syncStart();
                  if (!r || r.error) {
                    say(t(r && r.error === 'busy' ? 'err.syncBusy' : 'err.syncStart'), 'bad');
                    return;
                  }
                  say('');
                  window.addEventListener('specimen-sync', onSync);
                  S.fill(
                    box,
                    h(
                      'dl',
                      { class: 'sync-info' },
                      h('dt', null, t('settings.sync.address')),
                      h('dd', null, r.addresses.length ? r.addresses.map((a) => h('span', { class: 'sync-value' }, a + (r.port === S.sync.PORT ? '' : ':' + r.port))) : t('settings.sync.noaddress')),
                      h('dt', null, t('settings.sync.code')),
                      h('dd', null, h('span', { class: 'sync-value sync-code' }, r.code.slice(0, 3) + ' ' + r.code.slice(3)))
                    ),
                    h('p', { class: 'help' }, t('settings.sync.host.help', { minutes: r.minutes })),
                    h(
                      'button',
                      {
                        type: 'button',
                        class: 'btn',
                        onclick: async () => {
                          await window.specimenNative.syncStop();
                          idle();
                        },
                      },
                      t('settings.sync.stop')
                    )
                  );
                },
              },
              t('settings.sync.start')
            )
          );
        };
        idle();
        return h('div', { class: 'panel' }, h('h2', null, t('settings.sync')), h('p', { class: 'panel-lead' }, t('settings.sync.host.text')), box, status);
      }

      const address = h('input', { type: 'text', class: 'input', id: 'sync-address', value: cfg.syncAddress || '', placeholder: '192.168.1.20', inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false' });
      const code = h('input', { type: 'text', class: 'input', id: 'sync-code', placeholder: '000 000', inputmode: 'numeric', autocomplete: 'off', maxlength: '7' });
      const go = h(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary',
          onclick: async () => {
            go.disabled = true;
            say(t('settings.sync.client.working'));
            cfg = S.settings.set({ syncAddress: address.value.trim() });
            try {
              const r = await S.sync.run(address.value, code.value);
              say(t('settings.sync.client.done', r), 'good');
              code.value = '';
            } catch (e) {
              say(S.errorText(e), 'bad');
            }
            go.disabled = false;
          },
        },
        t('settings.sync.client.go')
      );
      return h(
        'div',
        { class: 'panel' },
        h('h2', null, t('settings.sync')),
        h('p', { class: 'panel-lead' }, t('settings.sync.client.text')),
        h('div', { class: 'edit-grid' }, h('div', { class: 'field' }, h('label', { for: 'sync-address' }, t('settings.sync.address')), address), h('div', { class: 'field' }, h('label', { for: 'sync-code' }, t('settings.sync.code')), code)),
        h('div', { class: 'export-go' }, go),
        status
      );
    }

    /* Backup */
    function backupPanel() {
      const status = h('p', { class: 'field-status', role: 'status' });
      const say = (text, kind) => {
        status.textContent = text;
        status.className = 'field-status' + (kind ? ' ' + kind : '');
      };
      const exportBtn = h(
        'button',
        {
          type: 'button',
          class: 'btn',
          onclick: async () => {
            exportBtn.disabled = true;
            say('…');
            try {
              const n = await S.backup.export();
              say(t('settings.backup.exported', { n }), 'good');
            } catch (e) {
              say(S.errorText(e), 'bad');
            }
            exportBtn.disabled = false;
          },
        },
        t('settings.backup.export')
      );
      const file = h('input', {
        type: 'file',
        accept: '.json,application/json',
        class: 'visually-hidden',
        onchange: async () => {
          const f = file.files && file.files[0];
          file.value = '';
          if (!f) return;
          say('…');
          try {
            const r = await S.backup.import(f);
            say(t('settings.backup.imported', r), 'good');
          } catch (e) {
            say(S.errorText(e), 'bad');
          }
        },
      });
      return h(
        'div',
        { class: 'panel' },
        h('h2', null, t('settings.backup')),
        h('p', { class: 'panel-lead' }, t('settings.backup.text')),
        h('div', { class: 'field-row' }, exportBtn, h('label', { class: 'btn' }, file, t('settings.backup.import'))),
        status,
        h('p', { class: 'panel-lead csv-lead' }, t('export.csv.help')),
        h(
          'div',
          { class: 'field-row' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn',
              id: 'csv-export',
              onclick: async () => {
                try {
                  const n = await S.table.export();
                  say(t('export.csv.done', { n }), 'good');
                } catch (e) {
                  say(S.errorText(e), 'bad');
                }
              },
            },
            t('export.csv')
          )
        )
      );
    }

    /* Lingua */
    const langSelect = h(
      'select',
      {
        class: 'input',
        id: 'set-lang',
        onchange: () => {
          S.settings.set({ lang: langSelect.value });
          S.i18n.set(langSelect.value);
          S.app.render();
        },
      },
      S.i18n.languages.map((l) => h('option', { value: l.code, selected: l.code === S.i18n.lang }, l.name))
    );

    /* Modello */
    const modelList = h('datalist', { id: 'model-list' });
    const modelStatus = h('p', { class: 'field-status', role: 'status' });
    const modelInput = h('input', {
      type: 'text',
      class: 'input',
      id: 'set-model',
      list: 'model-list',
      value: cfg.geminiModel,
      spellcheck: 'false',
      autocomplete: 'off',
      onchange: () => {
        cfg = S.settings.set({ geminiModel: modelInput.value.trim() });
      },
    });
    const refresh = h(
      'button',
      {
        type: 'button',
        class: 'btn btn-small',
        onclick: async () => {
          cfg = S.settings.get();
          if (!cfg.geminiKey) {
            modelStatus.textContent = t('settings.test.empty');
            modelStatus.className = 'field-status bad';
            return;
          }
          refresh.disabled = true;
          modelStatus.textContent = '…';
          modelStatus.className = 'field-status';
          try {
            const models = await S.gemini.listModels(cfg.geminiKey);
            modelList.replaceChildren(...models.map((m) => h('option', { value: m })));
            modelStatus.textContent = t('settings.models.ok', { n: models.length });
            modelStatus.className = 'field-status good';
          } catch (e) {
            modelStatus.textContent = S.errorText(e);
            modelStatus.className = 'field-status bad';
          }
          refresh.disabled = false;
        },
      },
      t('settings.model.refresh')
    );

    return h(
      'section',
      { class: 'view view-settings' },
      h('div', { class: 'view-head' }, h('h1', null, t('settings.title'))),

      h(
        'div',
        { class: 'panel' },
        h('h2', null, t('settings.language')),
        h('div', { class: 'field' }, h('label', { for: 'set-lang' }, t('settings.language')), langSelect, h('p', { class: 'help' }, t('settings.language.text')))
      ),

      h(
        'div',
        { class: 'panel' },
        h('h2', null, t('settings.keys')),
        h('p', { class: 'panel-lead' }, t('settings.keys.text')),
        h('p', null, h('a', { class: 'btn btn-small', href: '#/guide' }, t('guide.action'))),
        keyField({
          onset: (c) => (cfg = c),
          id: 'set-plantnet',
          prop: 'plantnetKey',
          label: t('settings.plantnet'),
          help: t('settings.plantnet.help'),
          url: 'https://my.plantnet.org/',
          linkText: t('settings.plantnet.link'),
          test: (k) => S.plantnet.test(k),
        }),
        keyField({
          onset: (c) => (cfg = c),
          id: 'set-gemini',
          prop: 'geminiKey',
          label: t('settings.gemini'),
          help: t('settings.gemini.help'),
          url: 'https://aistudio.google.com/',
          linkText: t('settings.gemini.link'),
          test: (k) => S.gemini.listModels(k),
        }),
        h(
          'div',
          { class: 'field' },
          h('label', { for: 'set-model' }, t('settings.model')),
          h('div', { class: 'field-row' }, modelInput, refresh),
          modelList,
          modelStatus,
          h('p', { class: 'help' }, t('settings.model.help'))
        )
      ),

      syncPanel(),

      backupPanel(),

      h('div', { class: 'panel' }, h('h2', null, t('settings.privacy')), h('p', { class: 'panel-lead' }, t('settings.privacy.text'))),
      h('div', { class: 'panel' }, h('h2', null, t('settings.about')), h('p', { class: 'panel-lead' }, t('settings.about.text', { version: S.version })), h('p', { class: 'help' }, t('settings.about.tox')), h('p', { class: 'help' }, t('card.footer')))
    );
  };
})();
