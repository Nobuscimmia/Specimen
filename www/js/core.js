/* Specimen — nucleo comune: spazio dei nomi, utilità, icone. */
(function () {
  'use strict';

  const S = (window.Specimen = { version: '0.8.1', views: {} });

  /* Crea un elemento DOM. I figli testuali sono sempre inseriti come testo. */
  S.h = function (tag, attrs, ...kids) {
    const el = document.createElement(tag);
    if (attrs) {
      for (const k in attrs) {
        const v = attrs[k];
        if (v == null || v === false) continue;
        if (k === 'class') el.className = v;
        else if (k === 'value') el.value = v;
        else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
        else if (v === true) el.setAttribute(k, '');
        else el.setAttribute(k, v);
      }
    }
    for (const c of kids.flat(Infinity)) {
      if (c == null || c === false) continue;
      el.append(c.nodeType ? c : document.createTextNode(String(c)));
    }
    return el;
  };

  /* Sostituisce il contenuto di un elemento, ignorando i valori vuoti. */
  S.fill = function (el, ...kids) {
    el.replaceChildren(...kids.flat(Infinity).filter((c) => c != null && c !== false));
  };

  /* Errore con codice traducibile (chiave i18n "err.<code>"). */
  S.AppError = class extends Error {
    constructor(code, detail) {
      super(code);
      this.code = code;
      this.detail = detail || '';
    }
  };

  S.errorText = function (e) {
    if (e instanceof S.AppError) return S.t('err.' + e.code) + (e.detail ? ' [' + e.detail + ']' : '');
    return S.t('err.unknown');
  };

  S.uuid = function () {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    const b = crypto.getRandomValues(new Uint8Array(16));
    b[6] = (b[6] & 0x0f) | 0x40;
    b[8] = (b[8] & 0x3f) | 0x80;
    const x = [...b].map((n) => n.toString(16).padStart(2, '0')).join('');
    return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20)}`;
  };

  S.today = function () {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  S.formatDate = function (iso) {
    if (!iso) return '';
    const d = new Date(iso.length === 10 ? iso + 'T12:00:00' : iso);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString(S.i18n.lang, { year: 'numeric', month: 'long', day: 'numeric' });
  };

  S.cardNumber = function (n) {
    return 'N° ' + String(n).padStart(4, '0');
  };

  S.capitalize = function (s) {
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  };

  S.percent = function (x) {
    return Math.round((x || 0) * 100) + '%';
  };

  /* Confronta due nomi scientifici su genere + epiteto, ignorando autore e maiuscole. */
  S.sameSpecies = function (a, b) {
    const norm = (s) => String(s || '').toLowerCase().replace(/[×x]\s+/g, '').split(/\s+/).slice(0, 2).join(' ');
    return !!a && !!b && norm(a) === norm(b);
  };

  /* App impacchettata con Capacitor (Android)? */
  S.isNativeMobile = function () {
    return !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  };

  /* URL temporanei per le immagini: vengono rilasciati a ogni cambio di vista. */
  /* Ogni immagine riceve un solo URL, riusato a ogni ridisegno della vista. */
  let urls = new Map();
  S.objUrl = function (blob) {
    let u = urls.get(blob);
    if (!u) {
      u = URL.createObjectURL(blob);
      urls.set(blob, u);
    }
    return u;
  };
  S.revokeUrls = function () {
    const old = urls;
    urls = new Map();
    /* Rilascio differito: le immagini della vista precedente finiscono di caricarsi. */
    setTimeout(() => old.forEach((u) => URL.revokeObjectURL(u)), 1500);
  };

  S.toast = function (text, kind) {
    const box = document.getElementById('toasts');
    const t = S.h('div', { class: 'toast' + (kind ? ' toast-' + kind : ''), role: 'status' }, text);
    box.append(t);
    setTimeout(() => t.classList.add('out'), 4200);
    setTimeout(() => t.remove(), 4700);
  };

  /* Icone: tratti semplici, una sola famiglia. Contenuto statico, mai dati utente. */
  const ICONS = {
    plus: '<path d="M12 5v14M5 12h14"/>',
    pin: '<path d="M12 21s-6.5-6.2-6.5-11a6.5 6.5 0 0 1 13 0c0 4.8-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.3"/>',
    clock: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
    search: '<circle cx="10.5" cy="10.5" r="6"/><path d="M15 15l5 5"/>',
    settings: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
    print: '<path d="M7 8V4h10v4"/><path d="M7 17H5a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><path d="M7 14h10v6H7z"/>',
    trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
    alert: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5M12 17.4v.2"/>',
    leaf: '<path d="M5 19C5 10 10 5 19 5c0 9-5 14-14 14z"/><path d="M5 19l9-9"/>',
    habit: '<path d="M12 21v-9"/><path d="M12 12c0-4-3-6-7-6 0 4 3 6 7 6z"/><path d="M12 16c0-3.2 2.6-5 7-5 0 3.4-2.6 5-7 5z"/>',
    flower: '<circle cx="12" cy="12" r="2.2"/><circle cx="12" cy="6.4" r="2.4"/><circle cx="17.3" cy="10.3" r="2.4"/><circle cx="15.3" cy="16.5" r="2.4"/><circle cx="8.7" cy="16.5" r="2.4"/><circle cx="6.7" cy="10.3" r="2.4"/>',
    fruit: '<circle cx="12" cy="14" r="6"/><path d="M12 8c0-2 1-3.6 3.2-4.2"/>',
    bark: '<path d="M8 3c1 6 1 12 0 18M16 3c-1 6-1 12 0 18"/><path d="M11 7v3M13 12.5v4M10.6 15.5v2"/>',
    camera: '<path d="M4 8h3l2-2.5h6L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    verified: '<path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z"/><path d="M9 12l2.2 2.2 4.3-4.4"/>',
    spark: '<path d="M12 4l1.8 5.2L19 11l-5.2 1.8L12 18l-1.8-5.2L5 11l5.2-1.8z"/>',
    pen: '<path d="M5 19l1-4L16.5 4.5l3 3L9 18z"/><path d="M14.5 6.5l3 3"/>',
    human: '<circle cx="12" cy="6.5" r="2.5"/><path d="M7 21v-6.5a5 5 0 0 1 10 0V21"/>',
    paw: '<circle cx="7" cy="10" r="1.8"/><circle cx="11" cy="6.5" r="1.8"/><circle cx="15.5" cy="7.5" r="1.8"/><circle cx="18" cy="12" r="1.8"/><path d="M8.5 18c0-3 2-5 4.5-5s4 2 4 4.5c0 1.5-1.2 2.2-2.6 1.8-1.2-.4-2.2-.4-3.4 0-1.4.5-2.5-.1-2.5-1.3z"/>',
  };

  S.icon = function (name, cls) {
    const span = document.createElement('span');
    span.className = 'icon' + (cls ? ' ' + cls : '');
    span.setAttribute('aria-hidden', 'true');
    span.innerHTML =
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      (ICONS[name] || '') +
      '</svg>';
    return span;
  };

  /* Campi rapidi dell'osservazione: ambiente, altezza, in fiore, con frutti. onchange riceve { campo: valore }. */
  S.quickFields = function (o, onchange, prefix) {
    const t = S.t;
    const habitat = S.h(
      'select',
      { class: 'input', id: prefix + '-habitat', onchange: () => onchange({ habitat: habitat.value }) },
      S.h('option', { value: '' }, t('edit.type.none')),
      S.HABITATS.map((k) => S.h('option', { value: k, selected: o.habitat === k }, t('obs.habitat.' + k)))
    );
    const height = S.h('input', { type: 'text', class: 'input', id: prefix + '-height', value: o.height || '', maxlength: '30', placeholder: t('obs.height.hint'), onchange: () => onchange({ height: height.value.trim() }) });
    const check = (key, label) => {
      const input = S.h('input', { type: 'checkbox', checked: !!o[key], onchange: () => onchange({ [key]: input.checked }) });
      return S.h('label', { class: 'check' }, input, label);
    };
    return S.h(
      'div',
      { class: 'quick-fields' },
      S.h('div', { class: 'field' }, S.h('label', { for: prefix + '-habitat' }, t('obs.habitat')), habitat),
      S.h('div', { class: 'field' }, S.h('label', { for: prefix + '-height' }, t('obs.height')), height),
      S.h('div', { class: 'checks' }, check('flowering', t('obs.flowering')), check('fruiting', t('obs.fruiting')))
    );
  };

  /* Le stesse informazioni come righe per la stampa. */
  S.quickRows = function (o) {
    const t = S.t;
    return [
      [t('obs.habitat'), o.habitat && S.HABITATS.includes(o.habitat) ? t('obs.habitat.' + o.habitat) : ''],
      [t('obs.height'), o.height],
      [t('obs.quick'), [o.flowering ? t('obs.flowering') : '', o.fruiting ? t('obs.fruiting') : ''].filter(Boolean).join(', ')],
    ];
  };

  /* Posizione del dispositivo. Sul PC non è disponibile: l'app per computer non ha un servizio di localizzazione. */
  S.geo = {
    available() {
      return !!(navigator.geolocation && !window.specimenNative);
    },
    locate() {
      return new Promise((resolve, reject) => {
        if (!this.available()) return reject(new S.AppError('gps'));
        navigator.geolocation.getCurrentPosition(
          (p) => resolve({ lat: Math.round(p.coords.latitude * 1e5) / 1e5, lon: Math.round(p.coords.longitude * 1e5) / 1e5, accuracy: Math.round(p.coords.accuracy || 0) }),
          (e) => reject(new S.AppError('gps', e && e.message ? String(e.message).slice(0, 80) : '')),
          { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 }
        );
      });
    },
    has(o) {
      return !!o && typeof o.lat === 'number' && typeof o.lon === 'number' && Math.abs(o.lat) <= 90 && Math.abs(o.lon) <= 180;
    },
    text(o) {
      return this.has(o) ? o.lat.toFixed(5) + ', ' + o.lon.toFixed(5) : '';
    },
    mapUrl(o) {
      return 'https://www.openstreetmap.org/?mlat=' + o.lat.toFixed(5) + '&mlon=' + o.lon.toFixed(5) + '#map=16/' + o.lat.toFixed(5) + '/' + o.lon.toFixed(5);
    },
  };
})();
