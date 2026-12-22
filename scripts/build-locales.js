/* Specimen — genera www/js/locales/<codice>.js dai file di traduzione scripts/locales/<codice>.txt.
   Ogni riga è "numero|testo": il numero è la posizione della chiave nel file inglese.
   Le righe mancanti restano in inglese. Controlla numeri e segnaposto {…}. Uso: node scripts/build-locales.js */
const fs = require('fs');
const path = require('path');

global.window = { Specimen: { locales: {} } };
require('../www/js/locales/en.js');
const en = global.window.Specimen.locales.en;
const keys = Object.keys(en);
const SAME = new Set([52, 103, 234, 242]); // uguali in tutte le lingue
const holes = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');

const dir = path.join(__dirname, 'locales');
let failed = false;
for (const file of fs.readdirSync(dir).filter((f) => f.endsWith('.txt')).sort()) {
  const code = file.replace('.txt', '');
  const table = {};
  const problems = [];
  for (const line of fs.readFileSync(path.join(dir, file), 'utf8').split('\n')) {
    if (!line.trim()) continue;
    const cut = line.indexOf('|');
    const n = Number(line.slice(0, cut));
    const text = line.slice(cut + 1).trim();
    if (!Number.isInteger(n) || n < 1 || n > keys.length) { problems.push('numero non valido: ' + line.slice(0, 30)); continue; }
    const key = keys[n - 1];
    if (table[key] != null) problems.push('doppia: ' + n);
    if (!text) problems.push('vuota: ' + n);
    if (holes(text) !== holes(en[key])) problems.push('segnaposto diversi: ' + n + ' ' + key);
    table[key] = text;
  }
  keys.forEach((k, i) => { if (table[k] == null && !SAME.has(i + 1)) problems.push('manca: ' + (i + 1) + ' ' + k); });
  if (problems.length) { failed = true; console.log(code + ': ' + problems.length + ' problemi\n  ' + problems.slice(0, 12).join('\n  ')); continue; }
  const body = keys.filter((k) => table[k] != null).map((k) => `    ${JSON.stringify(k)}: ${JSON.stringify(table[k])},`).join('\n');
  fs.writeFileSync(path.join(__dirname, '..', 'www', 'js', 'locales', code + '.js'),
    `/* Generato da scripts/build-locales.js: modificare scripts/locales/${code}.txt */\n(function () {\n  'use strict';\n  const S = window.Specimen;\n  S.locales = S.locales || {};\n  S.locales[${JSON.stringify(code)}] = {\n${body}\n  };\n})();\n`);
  console.log(code + ': ok, ' + Object.keys(table).length + ' testi');
}
process.exit(failed ? 1 : 0);
