# Specimen

Schedario botanico gratuito per Windows e Android: fotografi una pianta, due sistemi indipendenti la riconoscono, tu confermi e l'app crea la scheda.

Versione 0.8.0 — fasi 1–4 del progetto (base comune, catalogo, tossicità, PDF).

## Cosa fa questa versione

- Foto guidate: pianta intera, foglia, fiore, frutto, corteccia.
- Doppio riconoscimento: Pl@ntNet propone le specie, Gemini le controlla sulle stesse foto. Se non concordano, l'app lo dice e non sceglie al posto tuo.
- Se Gemini è sovraccarico o non risponde, l'app passa da sola a un modello di riserva.
- Conferma dell'utente prima di creare la scheda; inserimento a mano sempre possibile.
- Scheda con foto, nome comune e latino, tipo di pianta, classificazione, descrizione, morfologia, ecologia, usi, osservazione e affidabilità.
- Tossicità per uomo e animali dal database TPPT di Agroscope: livello, nota della fonte su che cosa è tossico, parti tossiche, tossine con classe chimica e ruolo, fonte citata. L'IA non partecipa.
- Modifica della scheda: nomi, tipo, testi e foto.
- Catalogo con ricerca, raggruppamento per famiglia, tipo, luogo, raccolta o tossicità, e ordinamento.
- Raccolte create dall'utente; una scheda può stare in più raccolte.
- Backup del catalogo in un file e importazione, con unione per data di modifica.
- Esportazione PDF per lo schedario: A4 (scheda su una pagina), A5 (compatta), A6 (cartoncino fronte e retro), con copertina, indice per nome comune e latino e divisori fra i gruppi; di una scheda, di una raccolta o di tutto il catalogo.
- Italiano e inglese, tema chiaro e scuro.

## Cosa non c'è ancora

- Tossicità: TPPT copre 837 specie dell'Europa centrale; per le altre la scheda mostra «dati insufficienti». Mancano i sintomi e, quasi sempre, il dettaglio per specie animale.
- Sincronizzazione automatica PC–Android (fase 5); per ora si passa dal file di backup.
- Le altre lingue (fase 6).

## Chiavi personali

L'app non ha server: ogni utente usa le proprie chiavi gratuite, da inserire in Impostazioni.

- Pl@ntNet: account gratuito su my.plantnet.org.
- Gemini: chiave API da Google AI Studio. Modello predefinito: `gemini-3.8-flash`.

Le chiavi restano sul dispositivo, in chiaro nell'archivio locale dell'app.

## Dati di tossicità

Fonte: Toxic Plants – PhytoToxins (TPPT) Database, Agroscope (Günthardt et al., 2018, doi:10.1021/acs.jafc.8b01639).
Condizioni: uso libero con citazione della fonte; l'uso commerciale richiede il permesso di Agroscope.
Il file `www/data/tppt.js` si rigenera con `python3 scripts/build-tppt.py TPPT_database.xlsx`.
Le note per genere e le classi chimiche sono tradotte in italiano in `scripts/tppt-remarks-it.json` e `scripts/tppt-classes-it.json`; in inglese l'app mostra il testo originale.

## Struttura

```
www/         interfaccia comune (HTML, CSS, JavaScript senza framework)
electron/    involucro per PC
scripts/     server di prova e preparazione del progetto Android
native/      codice nativo Android (stampa di sistema per i PDF)
build/       icona e risorse Android
```

Le chiamate di rete stanno in `www/js/net.js`: su PC passano dal processo principale di Electron, altrove usano `fetch`.

## Avvio e build

Serve Node.js 24 o più recente (richiesto dagli strumenti Android).

```
npm install
npm start            avvia l'app su PC
npm run serve        prova l'interfaccia nel browser (http://127.0.0.1:5173)
npm run dist:win     crea dist/Specimen-<versione>-portable.exe e il programma di installazione
```

### Android

Servono JDK 21 e Android SDK (basta Android Studio), con la variabile `ANDROID_HOME` impostata.

```
npm run android:add     crea il progetto Android, aggiunge permesso fotocamera, icone, versione e codice nativo (una volta sola)
npm run android:apk     crea android/app/build/outputs/apk/debug/app-debug.apk
```

Se su Android le chiamate a Pl@ntNet falliscono, provare a mettere `"enabled": false` per `CapacitorHttp` in `capacitor.config.json` e rieseguire `npm run android:sync`.

## Stato delle prove

- Interfaccia, flusso completo, catalogo, modifica e backup provati in Chrome con risposte simulate dei due servizi.
- App per PC avviata su Linux: il ponte di rete raggiunge i servizi reali e ne gestisce gli errori.
- Esportazione PDF provata in Chrome e nell'app per PC su Linux (formati e numero di pagine verificati); su Android usa la stampa di sistema e non è ancora provata su telefono.
- EXE per Windows compilato ma non ancora avviato su Windows.
- APK Android compilato (firma di debug); il riconoscimento funziona su telefono, l'esportazione del backup su Android non è ancora provata.
- Riconoscimento con chiavi vere non ancora provato.

## Avvertenza

Identificazione assistita da software: non sostituisce il parere di un botanico, di un medico, di un veterinario o di un centro antiveleni.

## Sincronizzazione Wi-Fi (dalla 0.8.0)

PC e telefono uniscono i cataloghi direttamente sulla rete locale, senza server né account.

1. Sul PC: Impostazioni, Sincronizzazione, «Avvia». Compaiono indirizzo e codice a sei cifre.
2. Sul telefono: Impostazioni, Sincronizzazione, inserire indirizzo e codice.

Regola: per ogni scheda e raccolta vince la modifica più recente; le eliminazioni si propagano. Viaggiano solo le schede cambiate, con le loro foto. Le chiavi personali non vengono mai trasmesse.

Sicurezza: il servizio (porta 47800) esiste solo dopo «Avvia», si spegne dopo dieci minuti o cinque codici sbagliati, e accetta solo richieste con il codice. Il traffico sulla rete locale non è cifrato: usarla su una rete di casa, non su Wi-Fi pubblici.

Limiti: provata fra l'app PC su Linux e un browser al posto del telefono; non ancora su Windows e Android reali. Windows può chiedere di consentire l'accesso alla rete al primo avvio. Uno scambio molto grande (centinaia di schede nuove in una volta) non è stato provato sul telefono.

## Lingue (dalla 0.8.0)

15 lingue dell'interfaccia: italiano, inglese, tedesco, spagnolo, francese, olandese, polacco, portoghese, romeno, turco, russo, ucraino, cinese semplificato, giapponese, coreano. I testi descrittivi delle schede vengono generati nella lingua scelta.

Italiano e inglese sono scritti a mano in `www/js/locales`. Le altre 13 nascono da `scripts/locales/<codice>.txt` (una riga per testo, `numero|testo`) con `npm run locales`, che controlla numeri e segnaposto. Per correggere una traduzione: modificare il `.txt` e rigenerare.

Limiti: le 13 traduzioni sono automatiche e non riviste da madrelingua. Le note di tossicità della fonte (che cosa è tossico, parti, classi chimiche) esistono solo in italiano e in inglese: nelle altre lingue compaiono in inglese. Mancano le lingue da destra a sinistra (arabo, ebraico), che richiedono un adattamento dell'impaginazione. L'export PDF è stato provato solo in italiano.

## Salva per dopo, posizione, guida alle chiavi (dalla 0.8.0)

- **Salva per dopo**: nella schermata delle foto, «Salva per dopo» conserva foto, luogo, data e posizione senza identificare. Le piante restano nel catalogo sotto «Da identificare», passano con backup e sincronizzazione, e si identificano quando c'è rete, anche dall'altro dispositivo. Non compaiono nei PDF.
- **Posizione**: sul telefono «Usa la mia posizione» registra le coordinate GPS; la scheda le mostra, le stampa e apre il punto su OpenStreetMap nel browser. Sul PC le coordinate si leggono ma non si rilevano. Non c'è una mappa interna con tutte le osservazioni: richiederebbe un servizio di mappe esterno.
- **Guida alle chiavi**: pagina passo passo (`#/guide`) raggiungibile dal catalogo e dalle impostazioni, con prova immediata delle due chiavi.

Limiti: la posizione è provata solo con un GPS simulato nel browser, non su un telefono reale. I nomi delle voci di menu sui siti Pl@ntNet e Google AI Studio possono cambiare: la guida li descrive in modo generico.

## Studio e consegna (dalla 0.8.0)

- **Quiz** (`#/quiz`): fino a 10 domande dalle proprie schede — che pianta è (dalla foto), a quale famiglia appartiene, quanto è tossica per l'uomo secondo la fonte. Servono almeno 4 schede. Funziona senza rete.
- **Confronto** (`#/compare`): due schede affiancate, con le righe diverse evidenziate.
- **Glossario** (`#/glossary`): 56 termini botanici in italiano e 56 in inglese (`www/data/glossary.js`). Nelle schede in italiano e in inglese i termini sono toccabili e mostrano la definizione. Le altre lingue vedono il glossario in inglese e non hanno i termini toccabili.
- **Fonti e citazione**: ogni scheda ha i link a GBIF, Plants of the World Online e Wikipedia, e una citazione pronta da copiare con metodo di identificazione e fonte della tossicità.
- **Relazione**: quarto formato dell'esportazione PDF, con riepilogo (specie, famiglie, tossiche, periodo) e tabella delle osservazioni.
- **Tabella CSV**: in Impostazioni, Backup. Separatore scelto in base alle abitudini locali; le celle che iniziano con `=`, `+`, `-`, `@` sono rese testo.
- **Tossica per**: filtro del catalogo per uomo, gatto, cane, cavallo, bovini, suini. Per un animale conta anche il dato generico «animali» quando la fonte non lo limita ad altre specie.
- **Note di campo**: ambiente, altezza stimata, in fiore, con frutti, nella nuova pianta e nella scheda.

Non fatti: sintomi clinici e primo intervento (serve il permesso di una fonte come CliniTox); note vocali.
Limiti: le definizioni del glossario sono scritte per l'app e non riviste da un botanico. I link alle fonti aprono una ricerca per nome, tranne GBIF quando il riconoscimento ne ha fornito l'identificativo.
