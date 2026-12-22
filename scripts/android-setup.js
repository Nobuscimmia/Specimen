/* Prepara il progetto Android dopo "npx cap add android":
   aggiunge il permesso della fotocamera e copia icone e schermata di avvio di Specimen.
   Viene eseguito da "npm run android:add". */
const fs = require('fs');
const path = require('path');

const main = path.join(__dirname, '..', 'android', 'app', 'src', 'main');
const manifest = path.join(main, 'AndroidManifest.xml');

if (!fs.existsSync(manifest)) {
  console.error('AndroidManifest.xml non trovato: eseguire prima "npx cap add android".');
  process.exit(1);
}

let xml = fs.readFileSync(manifest, 'utf8');
if (xml.includes('android.permission.CAMERA')) {
  console.log('Permesso fotocamera già presente.');
} else {
  xml = xml.replace(/<\/manifest>\s*$/, '    <uses-permission android:name="android.permission.CAMERA" />\n</manifest>\n');
  fs.writeFileSync(manifest, xml);
  console.log('Permesso fotocamera aggiunto.');
}

/* Posizione GPS delle osservazioni. */
xml = fs.readFileSync(manifest, 'utf8');
if (!xml.includes('ACCESS_FINE_LOCATION')) {
  fs.writeFileSync(manifest, xml.replace('</manifest>', '    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />\n    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />\n    <uses-feature android:name="android.hardware.location.gps" android:required="false" />\n</manifest>'));
  console.log('Permesso posizione aggiunto.');
}

/* La sincronizzazione parla con il PC sulla rete locale in HTTP semplice: va permesso esplicitamente. */
xml = fs.readFileSync(manifest, 'utf8');
if (!xml.includes('usesCleartextTraffic')) {
  fs.writeFileSync(manifest, xml.replace('<application', '<application\n        android:usesCleartextTraffic="true"'));
  console.log('Traffico locale in chiaro permesso (sincronizzazione Wi-Fi).');
}

/* Versione dell'app uguale a quella di package.json. */
const gradle = path.join(main, '..', '..', 'build.gradle');
const version = require('../package.json').version;
if (fs.existsSync(gradle)) {
  const g = fs.readFileSync(gradle, 'utf8').replace(/versionName\s+"[^"]*"/, `versionName "${version}"`);
  fs.writeFileSync(gradle, g);
  console.log('Versione Android: ' + version);
}

/* Codice nativo dell'app: stampa di sistema per l'esportazione PDF. */
const nativeFrom = path.join(__dirname, '..', 'native', 'android');
const nativeTo = path.join(main, 'java', 'com', 'artianova', 'specimen');
if (fs.existsSync(nativeFrom) && fs.existsSync(nativeTo)) {
  fs.cpSync(nativeFrom, nativeTo, { recursive: true });
  console.log('Codice nativo copiato.');
}

const from = path.join(__dirname, '..', 'build', 'android-res');
if (fs.existsSync(from)) {
  fs.cpSync(from, path.join(main, 'res'), { recursive: true });
  console.log('Icone e schermata di avvio copiate.');
}
