/* Specimen — nuova pianta: foto guidate, doppio riconoscimento, conferma. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  const ORGANS = ['habit', 'leaf', 'flower', 'fruit', 'bark'];

  /* La bozza sopravvive al cambio di vista finché non viene confermata o annullata. */
  let draft = null;

  function fresh() {
    return {
      stage: 'photos', // photos | working | result
      photos: {}, // organo -> Blob
      place: '',
      coords: null, // { lat, lon } dal GPS
      quick: {}, // ambiente, altezza, in fiore, con frutti
      pending: null, // scheda «da identificare» da cui parte la bozza
      date: S.today(),
      steps: { pn: 'wait', ai: 'wait' },
      candidates: [],
      pnMeta: null,
      pnError: null,
      ai: null,
      aiError: null,
      options: [],
      selected: -1,
      manual: false,
      manualName: '',
    };
  }

  function photoList() {
    return ORGANS.filter((o) => draft.photos[o]).map((o) => ({ organ: o, blob: draft.photos[o] }));
  }

  function cleanName(s) {
    return String(s || '').replace(/["'`*_]/g, '').replace(/\s+/g, ' ').trim().slice(0, 80);
  }

  function verdict() {
    const top = draft.candidates[0];
    const ai = draft.ai;
    const aiPick = ai && ai.isPlant && ai.bestMatch;
    if (top && aiPick) return S.sameSpecies(top.scientificName, ai.bestMatch) ? 'agree' : 'disagree';
    if (top) return 'pnonly';
    if (aiPick) return 'aionly';
    return 'none';
  }

  function buildOptions() {
    const opts = draft.candidates.slice(0, 3).map((c) => Object.assign({ source: 'plantnet' }, c));
    const ai = draft.ai;
    if (ai && ai.isPlant && ai.bestMatch) {
      const hit = opts.find((o) => S.sameSpecies(o.scientificName, ai.bestMatch));
      if (hit) hit.aiPick = true;
      else {
        const lower = draft.candidates.find((c) => S.sameSpecies(c.scientificName, ai.bestMatch));
        if (lower) opts.push(Object.assign({ source: 'plantnet', aiPick: true }, lower));
        else {
          const name = cleanName(ai.bestMatch);
          opts.push({ source: 'ai', aiPick: true, scientificName: name, author: '', genus: name.split(' ')[0] || '', family: '', commonNames: [], score: null, gbif: '', powo: '' });
        }
      }
    }
    draft.options = opts;
    const v = verdict();
    draft.selected = v === 'agree' || (v === 'pnonly' && opts[0] && opts[0].score >= 0.5) ? 0 : -1;
    draft.manual = v === 'none';
  }

  S.views.scan = function (pendingId) {
    const root = h('section', { class: 'view view-scan' });
    let loading = false;
    if (pendingId && !(draft && draft.pending && draft.pending.id === pendingId)) {
      /* Riprende una pianta salvata per dopo: foto, luogo e data tornano nella bozza. */
      loading = true;
      draft = fresh();
      const mine = draft;
      Promise.all([S.db.getSpecimen(pendingId), S.db.getPhotos(pendingId)])
        .then(([sp, list]) => {
          if (draft !== mine) return;
          loading = false;
          if (!sp || sp.deleted || !sp.pending) {
            draft = null;
            location.replace(sp && !sp.deleted ? '#/card/' + encodeURIComponent(pendingId) : '#/');
            return;
          }
          mine.pending = sp;
          const o = sp.observation || {};
          mine.place = o.place || '';
          mine.date = o.date || S.today();
          mine.coords = S.geo.has(o) ? { lat: o.lat, lon: o.lon } : null;
          ['habitat', 'height', 'flowering', 'fruiting'].forEach((k) => {
            if (o[k]) mine.quick[k] = o[k];
          });
          list.forEach((ph) => {
            if (ORGANS.includes(ph.organ) && !mine.photos[ph.organ]) mine.photos[ph.organ] = ph.blob;
          });
          if (root.isConnected) paint();
        })
        .catch(() => {
          loading = false;
          S.fill(root, h('p', { class: 'notice notice-error' }, t('err.storage')));
        });
    } else if (!pendingId && draft && draft.pending) draft = fresh();
    if (!draft) draft = fresh();

    function observationData(notes) {
      const o = { date: draft.date || '', place: draft.place.trim(), notes: notes || '' };
      if (draft.coords) Object.assign(o, { lat: draft.coords.lat, lon: draft.coords.lon });
      Object.assign(o, draft.quick);
      return o;
    }

    /* Salva le foto senza nome: si identificano più tardi, anche dall'altro dispositivo dopo una sincronizzazione. */
    async function saveForLater() {
      const list = photoList();
      if (!list.length) {
        S.toast(t('scan.needphoto'), 'error');
        return;
      }
      const now = new Date().toISOString();
      const old = draft.pending;
      try {
        const id = old ? old.id : S.uuid();
        const specimen = Object.assign(
          { id, number: old ? old.number : await S.db.nextNumber(), createdAt: old ? old.createdAt : now, deleted: false, pending: true, scientificName: '', author: '', genus: '', family: '', commonNames: {}, refs: {}, taxonomy: null, texts: {}, identification: {}, collections: (old && old.collections) || [] },
          { updatedAt: now, observation: observationData(old && old.observation && old.observation.notes) }
        );
        await S.db.replacePhotos(id, list.map((p, i) => ({ id: S.uuid(), specimenId: id, organ: p.organ, order: i, blob: p.blob })));
        await S.db.saveSpecimen(specimen);
      } catch (e) {
        S.toast(t('err.storage'), 'error');
        return;
      }
      draft = null;
      S.toast(t('scan.later.saved'));
      location.hash = '#/';
    }

    function paint() {
      if (!draft || loading) return;
      const stage = draft.stage === 'working' ? working() : draft.stage === 'result' ? result() : photos();
      S.fill(root, stage);
    }

    function cancel() {
      draft = null;
      location.hash = '#/';
    }

    /* ----- 1. Foto ----- */

    function slot(organ) {
      const blob = draft.photos[organ];
      if (blob) {
        return h(
          'div',
          { class: 'slot filled' },
          h('img', { src: S.objUrl(blob), alt: t('organ.' + organ) }),
          h('span', { class: 'slot-label' }, S.icon(organ), t('organ.' + organ)),
          h(
            'button',
            {
              type: 'button',
              class: 'slot-remove',
              'aria-label': t('scan.remove') + ' — ' + t('organ.' + organ),
              title: t('scan.remove'),
              onclick: () => {
                delete draft.photos[organ];
                paint();
              },
            },
            S.icon('x')
          )
        );
      }
      const input = h('input', {
        type: 'file',
        accept: 'image/*',
        class: 'visually-hidden',
        onchange: async () => {
          const file = input.files && input.files[0];
          if (!file) return;
          try {
            draft.photos[organ] = await S.images.resize(file, 1600, 0.86);
          } catch (e) {
            S.toast(S.errorText(e), 'error');
          }
          if (root.isConnected) paint();
        },
      });
      return h('label', { class: 'slot empty' }, input, S.icon(organ, 'slot-icon'), h('span', { class: 'slot-name' }, t('organ.' + organ)), h('span', { class: 'slot-add' }, S.icon('plus'), t('scan.add')));
    }

    function photos() {
      const place = h('input', { type: 'text', class: 'input', id: 'scan-place', value: draft.place, placeholder: t('scan.place.hint'), oninput: () => (draft.place = place.value) });
      const date = h('input', { type: 'date', class: 'input', id: 'scan-date', value: draft.date, oninput: () => (draft.date = date.value) });
      const gpsStatus = h('span', { class: 'gps-text', role: 'status' }, draft.coords ? S.geo.text(draft.coords) : '');
      const gps = S.geo.available()
        ? h(
            'div',
            { class: 'gps-row' },
            draft.coords
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-small',
                    onclick: () => {
                      draft.coords = null;
                      paint();
                    },
                  },
                  S.icon('x'),
                  t('scan.gps.clear')
                )
              : h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-small',
                    onclick: async (ev) => {
                      const mine = draft;
                      ev.currentTarget.disabled = true;
                      gpsStatus.textContent = t('scan.gps.working');
                      try {
                        mine.coords = await S.geo.locate();
                      } catch (e) {
                        S.toast(S.errorText(e), 'error');
                      }
                      if (draft === mine && root.isConnected && draft.stage === 'photos') paint();
                    },
                  },
                  S.icon('pin'),
                  t('scan.gps')
                ),
            gpsStatus
          )
        : null;
      return [
        h('div', { class: 'view-head' }, h('div', null, h('h1', null, draft.pending ? t('pending.title') + ' · ' + S.cardNumber(draft.pending.number) : t('scan.title')), h('p', { class: 'lead' }, t('scan.lead')))),
        h('div', { class: 'slots' }, ORGANS.map(slot)),
        h(
          'div',
          { class: 'panel' },
          h('div', { class: 'form-grid' }, h('div', { class: 'field' }, h('label', { for: 'scan-place' }, t('scan.place')), place), h('div', { class: 'field' }, h('label', { for: 'scan-date' }, t('scan.date')), date)),
          gps,
          h('details', { class: 'quick' }, h('summary', null, t('obs.quick')), S.quickFields(draft.quick, (patch) => Object.assign(draft.quick, patch), 'scan'))
        ),
        h(
          'div',
          { class: 'actions' },
          h('button', { type: 'button', class: 'btn btn-ghost', onclick: cancel }, t('scan.cancel')),
          h(
            'button',
            {
              type: 'button',
              class: 'btn',
              onclick: () => {
                draft.candidates = [];
                draft.ai = null;
                draft.pnError = draft.aiError = null;
                draft.pnMeta = null;
                draft.steps = { pn: 'wait', ai: 'wait' };
                buildOptions();
                draft.manual = true;
                draft.stage = 'result';
                paint();
              },
            },
            S.icon('pen'),
            t('scan.manual')
          ),
          h('button', { type: 'button', class: 'btn', onclick: saveForLater }, S.icon('clock'), t('scan.later')),
          h(
            'button',
            {
              type: 'button',
              class: 'btn btn-primary',
              onclick: () => {
                if (!photoList().length) {
                  S.toast(t('scan.needphoto'), 'error');
                  return;
                }
                if (navigator.onLine === false) {
                  S.toast(t('scan.offline'), 'error');
                  return;
                }
                const cfg = S.settings.get();
                if (!cfg.plantnetKey && !cfg.geminiKey) {
                  S.toast(t('scan.nokeys'), 'error');
                  return;
                }
                identify();
              },
            },
            S.icon('search'),
            t('scan.identify')
          )
        ),
      ];
    }

    /* ----- 2. Riconoscimento ----- */

    async function identify() {
      const mine = draft;
      const list = photoList();
      const cfg = S.settings.get();
      const lang = S.i18n.lang;
      Object.assign(draft, { stage: 'working', candidates: [], pnMeta: null, pnError: null, ai: null, aiError: null });
      draft.steps = { pn: cfg.plantnetKey ? 'run' : 'skip', ai: cfg.geminiKey ? 'wait' : 'skip' };
      paint();

      if (cfg.plantnetKey) {
        try {
          const r = await S.plantnet.identify(list, lang);
          mine.candidates = r.results;
          mine.pnMeta = { version: r.version, remaining: r.remaining };
          mine.steps.pn = 'ok';
        } catch (e) {
          mine.pnError = e;
          mine.steps.pn = 'err';
        }
      }
      if (draft !== mine) return;

      if (cfg.geminiKey) {
        mine.steps.ai = 'run';
        if (root.isConnected) paint();
        try {
          mine.ai = await S.gemini.verify(list, mine.candidates, lang);
          mine.steps.ai = 'ok';
        } catch (e) {
          mine.aiError = e;
          mine.steps.ai = 'err';
        }
      }
      if (draft !== mine) return;

      buildOptions();
      mine.stage = 'result';
      if (root.isConnected) paint();
    }

    function step(state, label) {
      const mark =
        state === 'run' ? h('span', { class: 'spinner' }) : state === 'ok' ? S.icon('check', 'step-ok') : state === 'err' ? S.icon('alert', 'step-err') : h('span', { class: 'step-dot' });
      const note = state === 'skip' ? t('work.skip') : state === 'err' ? t('work.failed') : '';
      return h('li', { class: 'step step-' + state }, mark, h('span', null, label), note ? h('span', { class: 'step-note' }, note) : null);
    }

    function thumbs() {
      return h('div', { class: 'thumbs' }, photoList().map((p) => h('img', { src: S.objUrl(p.blob), alt: t('organ.' + p.organ), title: t('organ.' + p.organ) })));
    }

    function working() {
      return [
        h('div', { class: 'view-head' }, h('h1', null, t('work.title'))),
        thumbs(),
        h('ol', { class: 'steps panel', 'aria-live': 'polite' }, step(draft.steps.pn, t('work.plantnet')), step(draft.steps.ai, t('work.gemini'))),
      ];
    }

    /* ----- 3. Risultato ----- */

    function option(opt, i) {
      const radio = h('input', {
        type: 'radio',
        name: 'species',
        checked: !draft.manual && draft.selected === i,
        onchange: () => {
          draft.selected = i;
          draft.manual = false;
          paint();
        },
      });
      const common = opt.commonNames && opt.commonNames.length ? opt.commonNames.slice(0, 3).map(S.capitalize).join(', ') : '';
      return h(
        'label',
        { class: 'option' + (!draft.manual && draft.selected === i ? ' on' : '') },
        radio,
        h(
          'span',
          { class: 'option-body' },
          h('span', { class: 'option-latin' }, h('i', null, opt.scientificName), opt.author ? h('span', { class: 'author' }, ' ' + opt.author) : null),
          common ? h('span', { class: 'option-common' }, common) : null,
          h(
            'span',
            { class: 'option-meta' },
            opt.family ? h('span', null, opt.family) : null,
            h('span', { class: 'tag' }, opt.source === 'ai' ? t('result.source.ai') : t('result.source.plantnet')),
            opt.aiPick && opt.source !== 'ai' ? h('span', { class: 'tag tag-ai' }, S.icon('spark'), t('result.ai.pick')) : null
          )
        ),
        opt.score != null
          ? h('span', { class: 'score' }, h('span', { class: 'score-value' }, S.percent(opt.score)), h('span', { class: 'meter' }, h('span', { class: 'meter-fill', style: 'width:' + Math.round(opt.score * 100) + '%' })))
          : null
      );
    }

    function banner(v) {
      const kind = v === 'agree' ? 'good' : v === 'disagree' || v === 'none' ? 'warn' : 'neutral';
      const key = { agree: 'agree', disagree: 'disagree', pnonly: 'pnonly', aionly: 'aionly', none: 'none' }[v];
      return h(
        'div',
        { class: 'verdict verdict-' + kind, role: 'status' },
        S.icon(v === 'agree' ? 'verified' : 'alert'),
        h('div', null, h('strong', null, t('result.' + key + '.title')), h('p', null, t('result.' + key + '.text')))
      );
    }

    function aiPanel() {
      const ai = draft.ai;
      if (!ai) return null;
      const row = (label, value) => (value ? [h('dt', null, label), h('dd', null, value)] : null);
      return h(
        'div',
        { class: 'panel ai-panel' },
        h('h2', null, S.icon('spark'), t('result.ai.title')),
        !ai.isPlant ? h('p', { class: 'notice notice-error' }, t('result.notplant')) : null,
        h(
          'dl',
          { class: 'fields' },
          row(t('result.ai.pick'), ai.bestMatch ? h('i', null, cleanName(ai.bestMatch)) : null),
          row(t('result.ai.confidence'), S.percent(ai.confidence)),
          row(t('result.ai.features'), ai.features),
          row(t('result.ai.doubts'), ai.doubts)
        )
      );
    }

    function result() {
      const v = verdict();
      const hasOptions = draft.options.length > 0;
      const manualInput = h('input', {
        type: 'text',
        class: 'input',
        id: 'manual-name',
        value: draft.manualName,
        placeholder: t('result.manual.hint'),
        spellcheck: 'false',
        autocomplete: 'off',
        oninput: () => (draft.manualName = manualInput.value),
      });
      const manualRadio = hasOptions
        ? h(
            'label',
            { class: 'option option-manual' + (draft.manual ? ' on' : '') },
            h('input', {
              type: 'radio',
              name: 'species',
              checked: draft.manual,
              onchange: () => {
                draft.manual = true;
                paint();
                const el = root.querySelector('#manual-name');
                if (el) el.focus();
              },
            }),
            h('span', { class: 'option-body' }, h('span', { class: 'option-latin' }, t('result.other')))
          )
        : null;

      const errors = [draft.pnError, draft.aiError].filter(Boolean).map((e) => h('p', { class: 'notice notice-error' }, S.icon('alert'), S.errorText(e)));
      const usedServices = draft.steps.pn !== 'wait' || draft.steps.ai !== 'wait';

      return [
        h('div', { class: 'view-head' }, h('h1', null, t('result.title'))),
        photoList().length ? thumbs() : null,
        usedServices && (draft.candidates.length || draft.ai || errors.length || draft.steps.pn === 'ok') ? banner(v) : null,
        errors,
        hasOptions ? h('div', { class: 'panel' }, h('h2', null, t('result.candidates')), h('div', { class: 'options' }, draft.options.map(option), manualRadio)) : null,
        draft.manual ? h('div', { class: 'panel' }, h('div', { class: 'field' }, h('label', { for: 'manual-name' }, t('result.manual.label')), manualInput)) : null,
        aiPanel(),
        draft.pnMeta && draft.pnMeta.remaining != null ? h('p', { class: 'help' }, t('result.remaining', { n: draft.pnMeta.remaining })) : null,
        h(
          'div',
          { class: 'actions' },
          h(
            'button',
            {
              type: 'button',
              class: 'btn',
              onclick: () => {
                draft.stage = 'photos';
                paint();
              },
            },
            S.icon('camera'),
            t('result.morephotos')
          ),
          h('button', { type: 'button', class: 'btn btn-primary', onclick: confirm }, S.icon('check'), t('result.confirm'))
        ),
      ];
    }

    async function confirm() {
      let opt;
      if (draft.manual) {
        const name = cleanName(draft.manualName);
        if (name.length < 3) {
          S.toast(t('result.choose'), 'error');
          return;
        }
        opt = { source: 'manual', scientificName: S.capitalize(name), author: '', genus: name.split(' ')[0], family: '', commonNames: [], score: null, gbif: '', powo: '' };
      } else {
        opt = draft.options[draft.selected];
        if (!opt) {
          S.toast(t('result.choose'), 'error');
          return;
        }
      }

      const lang = S.i18n.lang;
      const now = new Date().toISOString();
      const old = draft.pending;
      const id = old ? old.id : S.uuid();
      const ai = draft.ai;
      const list = photoList();

      try {
        const number = old ? old.number : await S.db.nextNumber();
        const specimen = {
          id,
          number,
          createdAt: old ? old.createdAt : now,
          collections: (old && old.collections) || [],
          updatedAt: now,
          deleted: false,
          scientificName: opt.scientificName,
          author: opt.author || '',
          genus: opt.genus || '',
          family: opt.family || '',
          commonNames: { [lang]: opt.commonNames || [] },
          refs: { gbif: opt.gbif || '', powo: opt.powo || '' },
          taxonomy: null,
          texts: {},
          observation: observationData(old && old.observation && old.observation.notes),
          identification: {
            source: opt.source,
            manual: opt.source === 'manual',
            plantnetScore: opt.source === 'plantnet' ? opt.score : null,
            plantnetVersion: (draft.pnMeta && draft.pnMeta.version) || '',
            ai: ai
              ? { model: ai.model, bestMatch: cleanName(ai.bestMatch), agrees: S.sameSpecies(ai.bestMatch, opt.scientificName), confidence: ai.confidence, features: ai.features, doubts: ai.doubts, lang }
              : null,
            alternatives: draft.candidates
              .filter((c) => !S.sameSpecies(c.scientificName, opt.scientificName))
              .slice(0, 3)
              .map((c) => ({ scientificName: c.scientificName, score: c.score })),
            verifiedByUser: true,
            verifiedAt: now,
          },
        };
        await S.db.replacePhotos(id, list.map((p, i) => ({ id: S.uuid(), specimenId: id, organ: p.organ, order: i, blob: p.blob })));
        await S.db.saveSpecimen(specimen);
      } catch (e) {
        S.toast(t('err.storage'), 'error');
        return;
      }
      draft = null;
      location.hash = '#/card/' + encodeURIComponent(id);
    }

    paint();
    return root;
  };
})();
