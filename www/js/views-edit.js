/* Specimen — modifica della scheda: nomi, tipo, testi nella lingua corrente e foto. */
(function () {
  'use strict';
  const S = window.Specimen;
  const h = S.h;
  const t = (k, v) => S.t(k, v);

  const ORGANS = ['habit', 'leaf', 'flower', 'fruit', 'bark'];
  const TEXT_FIELDS = ['description', 'habit', 'height', 'leaves', 'flowers', 'fruits', 'bark', 'habitat', 'distribution', 'flowering', 'uses'];
  const LONG_FIELDS = new Set(['description', 'leaves', 'flowers', 'fruits', 'habitat', 'distribution', 'uses']);
  const MAX_PHOTOS = 10;

  S.views.edit = function (id) {
    const root = h('section', { class: 'view view-edit' });
    const lang = S.i18n.lang;
    let sp = null;
    let photos = []; // { id, organ, blob }
    const back = '#/card/' + encodeURIComponent(id);

    const field = (key, label, value, opts) => {
      const o = opts || {};
      const input = o.long
        ? h('textarea', { class: 'input', id: 'ed-' + key, rows: '3' })
        : h('input', { type: 'text', class: 'input', id: 'ed-' + key, spellcheck: o.latin ? 'false' : null, autocomplete: 'off' });
      input.value = value || '';
      return { key, input, node: h('div', { class: 'field' + (o.long ? ' field-wide' : '') }, h('label', { for: 'ed-' + key }, label), input) };
    };

    function photoGrid(container) {
      const tile = (p, i) => {
        const organ = h(
          'select',
          { class: 'input input-compact', 'aria-label': t('edit.photo.organ'), onchange: () => (p.organ = organ.value) },
          ORGANS.map((o) => h('option', { value: o, selected: o === p.organ }, t('organ.' + o)))
        );
        return h(
          'div',
          { class: 'edit-photo' + (i === 0 ? ' cover' : '') },
          h('div', { class: 'edit-photo-img' }, h('img', { src: S.objUrl(p.blob), alt: t('organ.' + p.organ) }), i === 0 ? h('span', { class: 'edit-photo-flag' }, t('edit.photo.cover')) : null),
          organ,
          h(
            'div',
            { class: 'edit-photo-actions' },
            i > 0
              ? h(
                  'button',
                  {
                    type: 'button',
                    class: 'btn btn-small',
                    onclick: () => {
                      photos.splice(i, 1);
                      photos.unshift(p);
                      photoGrid(container);
                    },
                  },
                  t('edit.photo.makecover')
                )
              : null,
            h(
              'button',
              {
                type: 'button',
                class: 'btn btn-small btn-danger',
                'aria-label': t('scan.remove') + ' ' + (i + 1),
                title: t('scan.remove'),
                onclick: () => {
                  photos.splice(i, 1);
                  photoGrid(container);
                },
              },
              S.icon('trash')
            )
          )
        );
      };

      const file = h('input', {
        type: 'file',
        accept: 'image/*',
        class: 'visually-hidden',
        onchange: async () => {
          const f = file.files && file.files[0];
          if (!f) return;
          try {
            photos.push({ id: S.uuid(), organ: 'habit', blob: await S.images.resize(f, 1600, 0.86) });
          } catch (e) {
            S.toast(S.errorText(e), 'error');
          }
          if (root.isConnected) photoGrid(container);
        },
      });
      const adder = photos.length < MAX_PHOTOS ? h('label', { class: 'edit-photo edit-photo-add' }, file, S.icon('plus', 'slot-icon'), h('span', null, t('scan.add'))) : null;
      S.fill(container, photos.map(tile), adder);
    }

    function paint() {
      if (!sp) {
        S.fill(root, h('p', { class: 'notice' }, t('card.missing')), h('p', null, h('a', { class: 'btn', href: '#/' }, S.icon('back'), t('nav.catalog'))));
        return;
      }
      const tx = (sp.texts && sp.texts[lang]) || {};
      const names = (sp.commonNames && sp.commonNames[lang]) || [];

      const fName = field('name', t('result.manual.label'), sp.scientificName, { latin: true });
      const fAuthor = field('author', t('edit.author'), sp.author, { latin: true });
      const fFamily = field('family', t('card.family'), sp.family, { latin: true });
      const fCommon = field('common', t('edit.common'), names[0] || tx.commonName || '');
      const type = h(
        'select',
        { class: 'input', id: 'ed-type' },
        h('option', { value: '' }, t('edit.type.none')),
        S.PLANT_TYPES.map((k) => h('option', { value: k, selected: k === sp.plantType }, t('type.' + k)))
      );
      const textFields = TEXT_FIELDS.map((k) => field(k, t(k === 'description' ? 'card.section.description' : k === 'uses' ? 'card.section.uses' : 'card.' + k), tx[k], { long: LONG_FIELDS.has(k) }));
      const photoBox = h('div', { class: 'edit-photos' });
      photoGrid(photoBox);

      async function save() {
        const name = fName.input.value.replace(/\s+/g, ' ').trim();
        if (name.length < 3) {
          S.toast(t('result.choose'), 'error');
          fName.input.focus();
          return;
        }
        const renamed = !S.sameSpecies(name, sp.scientificName);
        if (renamed) {
          sp.identification = sp.identification || {};
          sp.identification.previousName = sp.identification.previousName || sp.scientificName;
          sp.identification.manual = true;
          sp.identification.source = 'manual';
        }
        sp.scientificName = S.capitalize(name);
        sp.genus = sp.scientificName.split(' ')[0];
        sp.author = fAuthor.input.value.trim();
        sp.family = fFamily.input.value.trim();
        sp.plantType = type.value;

        const common = fCommon.input.value.trim();
        sp.commonNames = sp.commonNames || {};
        sp.commonNames[lang] = common ? [common].concat(names.filter((n) => n.toLowerCase() !== common.toLowerCase())) : [];

        const next = Object.assign({}, tx);
        let changed = false;
        let any = false;
        textFields.forEach((f) => {
          const v = f.input.value.trim();
          if (v !== (tx[f.key] || '')) changed = true;
          if (v) any = true;
          next[f.key] = v;
        });
        next.commonName = common;
        if (any || sp.texts[lang]) {
          if (changed) {
            next.edited = true;
            next.editedAt = new Date().toISOString();
          }
          sp.texts = sp.texts || {};
          sp.texts[lang] = next;
        }

        try {
          await S.db.replacePhotos(sp.id, photos.map((p, i) => ({ id: p.id, specimenId: sp.id, organ: p.organ, order: i, blob: p.blob })));
          await S.db.saveSpecimen(sp);
        } catch (e) {
          S.toast(t('err.storage'), 'error');
          return;
        }
        S.toast(t('card.saved'));
        location.hash = back;
      }

      S.fill(
        root,
        h('div', { class: 'toolbar' }, h('a', { class: 'btn btn-ghost', href: back }, S.icon('back'), t('scan.cancel'))),
        h('div', { class: 'view-head' }, h('div', null, h('h1', null, t('edit.title')), h('p', { class: 'lead' }, S.cardNumber(sp.number) + ' · ' + sp.scientificName))),
        h(
          'div',
          { class: 'panel' },
          h('h2', null, t('edit.names')),
          h('div', { class: 'edit-grid' }, fCommon.node, fName.node, fAuthor.node, fFamily.node, h('div', { class: 'field' }, h('label', { for: 'ed-type' }, t('edit.type')), type)),
          h('p', { class: 'help' }, t('edit.names.help'))
        ),
        h('div', { class: 'panel' }, h('h2', null, t('edit.photos')), h('p', { class: 'panel-lead' }, t('edit.photos.help')), photoBox),
        h('div', { class: 'panel' }, h('h2', null, t('edit.texts')), h('p', { class: 'panel-lead' }, t('edit.texts.help')), h('div', { class: 'edit-grid' }, textFields.map((f) => f.node))),
        h(
          'div',
          { class: 'actions' },
          h('a', { class: 'btn btn-ghost', href: back }, t('scan.cancel')),
          h('button', { type: 'button', class: 'btn btn-primary', onclick: save }, S.icon('check'), t('edit.save'))
        )
      );
    }

    Promise.all([S.db.getSpecimen(id), S.db.getPhotos(id)])
      .then(([s, p]) => {
        sp = s;
        if (sp) sp.texts = sp.texts || {};
        photos = (p || []).map((x) => ({ id: x.id, organ: x.organ, blob: x.blob }));
        paint();
      })
      .catch(() => S.fill(root, h('p', { class: 'notice notice-error' }, t('err.storage'))));

    return root;
  };
})();
