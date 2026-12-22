/* Specimen — lingue dell'interfaccia.
   Italiano e inglese sono scritti a mano in js/locales. Le altre lingue nascono da scripts/locales/<codice>.txt
   con scripts/build-locales.js. Per aggiungerne una: creare il .txt, rigenerare, includere il .js in index.html
   e aggiungere una riga a LANGUAGES. */
(function () {
  'use strict';
  const S = window.Specimen;

  const LANGUAGES = [
    { code: 'it', name: 'Italiano', english: 'Italian' },
    { code: 'en', name: 'English', english: 'English' },
    { code: 'de', name: 'Deutsch', english: 'German' },
    { code: 'es', name: 'Español', english: 'Spanish' },
    { code: 'fr', name: 'Français', english: 'French' },
    { code: 'nl', name: 'Nederlands', english: 'Dutch' },
    { code: 'pl', name: 'Polski', english: 'Polish' },
    { code: 'pt', name: 'Português', english: 'Portuguese' },
    { code: 'ro', name: 'Română', english: 'Romanian' },
    { code: 'tr', name: 'Türkçe', english: 'Turkish' },
    { code: 'ru', name: 'Русский', english: 'Russian' },
    { code: 'uk', name: 'Українська', english: 'Ukrainian' },
    { code: 'zh', name: '简体中文', english: 'Simplified Chinese' },
    { code: 'ja', name: '日本語', english: 'Japanese' },
    { code: 'ko', name: '한국어', english: 'Korean' },
  ];

  S.i18n = {
    languages: LANGUAGES,
    lang: 'en',
    set(code) {
      this.lang = LANGUAGES.some((l) => l.code === code) ? code : 'en';
      document.documentElement.lang = this.lang;
    },
    /* Nome inglese della lingua, usato nelle istruzioni al modello. */
    englishName(code) {
      const l = LANGUAGES.find((x) => x.code === code);
      return l ? l.english : 'English';
    },
    detect() {
      const nav = (navigator.language || 'en').slice(0, 2).toLowerCase();
      return LANGUAGES.some((l) => l.code === nav) ? nav : 'en';
    },
  };

  S.t = function (key, vars) {
    const table = (S.locales && S.locales[S.i18n.lang]) || {};
    let s = table[key];
    if (s == null) s = (S.locales.en && S.locales.en[key]) || key;
    if (vars) s = s.replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? vars[k] : m));
    return s;
  };
})();
