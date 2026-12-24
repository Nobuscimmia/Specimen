<div align="center">

<img src="build/icon.png" width="96" alt="Icona di Specimen">

# Specimen

**Il tuo schedario botanico.**
Fotografi una pianta, due sistemi indipendenti la riconoscono, tu confermi e la scheda è pronta.

[English](README.md) · **Italiano**

[**⬇ Scarica per Windows e Android**](../../releases/latest) · [Come si usa](#come-si-usa)

![Versione](https://img.shields.io/badge/versione-0.8.1-22452F)
![Windows](https://img.shields.io/badge/Windows-Electron-47848F?logo=electron&logoColor=white)
![Android](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![Lingue](https://img.shields.io/badge/lingue-15-22452F)
![Prezzo](https://img.shields.io/badge/prezzo-gratis-22452F)

<img src="docs/screenshots/catalogue_it.jpg" width="860" alt="Il catalogo, con il livello di tossicità su ogni scheda">

</div>

---

## Che cos'è

Specimen conserva il catalogo personale delle piante che incontri, come le schede di carta di un erbario.
Scatti foto guidate (pianta intera, foglia, fiore, frutto, corteccia). **Pl@ntNet** propone le specie e
**Gemini** le controlla sulle stesse foto. Se non concordano, l'app te lo dice e non sceglie al posto tuo.

Non c'è un server né un account Specimen: schede e foto restano sul tuo dispositivo.

> [!WARNING]
> L'identificazione è assistita da software. Non sostituisce un botanico, un medico, un veterinario o un
> centro antiveleni. Non mangiare e non usare mai una pianta in base a ciò che dice l'app. Una pianta che
> manca dai dati di tossicità **non** è per questo sicura.

## Funzioni

| | |
|---|---|
| 📷 **Doppio riconoscimento** | Pl@ntNet e Gemini sulle stesse foto, con punteggi e alternative. Confermi sempre tu. L'inserimento a mano funziona anche senza chiavi. |
| 🗂️ **Schede complete** | Classificazione, descrizione, morfologia, ecologia, usi, la tua osservazione, affidabilità, fonti e citazione pronta da copiare. |
| ☠️ **Tossicità da fonte scientifica** | Livello per uomo e animali, parti tossiche e tossine, solo dal database TPPT di Agroscope (837 specie). L'IA non scrive mai questa parte. |
| 🔎 **Catalogo** | Ricerca, gruppi, ordinamento, raccolte tue e filtro *Tossica per*: uomo, gatto, cane, cavallo, bovini, suini. |
| 🖨️ **PDF da stampare** | A4, A5, cartoncini A6 fronte e retro, oppure una relazione delle osservazioni. Copertina, indice e divisori. |
| 🎓 **Studio** | Quiz sulle tue schede, confronto fra due piante, glossario di 56 termini. |
| 🌲 **All'aperto** | *Salva per dopo* conserva le foto quando manca la rete. Sul telefono può registrare la posizione GPS. |
| 🔄 **PC ↔ telefono** | Sincronizzazione diretta sul Wi-Fi di casa con un codice a sei cifre. Anche backup su file e tabella CSV. |
| 🌍 **15 lingue** | Italiano, inglese, tedesco, spagnolo, francese, olandese, polacco, portoghese, romeno, turco, russo, ucraino, cinese, giapponese, coreano. Tema chiaro e scuro. |

<p align="center">
<img src="docs/screenshots/card_it.jpg" width="430" alt="La scheda di una pianta"> <img src="docs/screenshots/toxicity_it.jpg" width="430" alt="La tossicità con la fonte">
<img src="docs/screenshots/compare_it.jpg" width="430" alt="Confronto fra due piante"> <img src="docs/screenshots/quiz_it.jpg" width="430" alt="Quiz">
</p>

<p align="center">
<img src="docs/screenshots/phone_photos_it.jpg" width="205" alt="Foto guidate sul telefono"> <img src="docs/screenshots/phone_result_it.jpg" width="205" alt="Risultato del riconoscimento"> <img src="docs/screenshots/phone_catalogue_it.jpg" width="205" alt="Catalogo sul telefono"> <img src="docs/screenshots/phone_toxicity_it.jpg" width="205" alt="Tossicità sul telefono">
</p>

<p align="center"><img src="docs/screenshots/pdf_it.jpg" width="860" alt="PDF: scheda A4 e cartoncino A6 fronte e retro"></p>

<p align="center"><sub>Le piante in queste immagini sono disegni fatti per questa pagina, con dati di esempio e riconoscimento simulato.</sub></p>

## Scaricare e installare

### Windows

1. Apri la pagina **[Releases](../../releases/latest)** e scarica **`Specimen-0.8.1-setup.exe`**.
2. Fai doppio clic. Il file non ha una firma digitale, quindi può comparire *«PC protetto da Windows»*:
   clicca **Ulteriori informazioni → Esegui comunque**.
3. Scegli per chi installarlo e la cartella, poi **Installa**.
4. Apri **Specimen** dal menu Start.

### Android (8.0 o successivo)

1. Dal telefono apri la pagina **[Releases](../../releases/latest)** e scarica **`Specimen-0.8.0.apk`**
   (la 0.8.1 corregge solo i PDF su Windows, quindi l'app Android è ancora la 0.8.0; le due versioni si sincronizzano fra loro).
2. Tocca il file scaricato. Se Android lo chiede, permetti al browser di *installare app sconosciute*, poi torna indietro e tocca **Installa**.
3. Se Play Protect avvisa che non conosce l'app, scegli di installarla comunque: non arriva dal Play Store.
4. Consenti la fotocamera quando lo chiede. La posizione è facoltativa.

### Le due chiavi gratuite (una volta sola, circa cinque minuti)

Il riconoscimento usa chiavi personali tue. Nell'app apri **Impostazioni → Guida passo passo**.

1. **Pl@ntNet**: crea un account gratuito su [my.plantnet.org](https://my.plantnet.org), copia la chiave dalla
   sezione delle chiavi API, incollala nell'app e premi **Prova**. Il piano gratuito consente 500 identificazioni al giorno.
2. **Gemini**: entra in [Google AI Studio](https://aistudio.google.com/) con un account Google (almeno 18 anni),
   crea una chiave API, incollala e premi **Prova**. Il livello gratuito ha limiti giornalieri.

Senza chiavi puoi comunque creare schede a mano e usare tutto il resto.

## Come si usa

1. Premi **Nuova pianta** e aggiungi almeno una foto. Fiore e frutto aiutano di più.
2. Scrivi luogo e data, poi premi **Identifica**. Non c'è rete? Premi **Salva per dopo**.
3. Confronta le specie proposte con le tue foto, scegli quella giusta e premi **Conferma e crea la scheda**.
4. La ritrovi nel **Catalogo**: aprila per modificarla, aggiungere note o metterla in una raccolta.
5. **PDF** stampa una scheda, una raccolta o tutto il catalogo.

**Sincronizzare PC e telefono.** Stessa rete Wi-Fi per tutti e due. Sul PC: **Impostazioni → Avvia la
sincronizzazione**: compaiono indirizzo e codice. Sul telefono: **Impostazioni → Sincronizzazione**, scrivili e premi
**Sincronizza con il PC**. Per ogni scheda vince la modifica più recente, e passano anche le eliminazioni.

**Backup.** **Impostazioni → Esporta il catalogo** salva schede, foto e raccolte in un file, senza le chiavi.
Fallo ogni tanto: non esiste un'altra copia.

| Problema | Che cosa fare |
|---|---|
| «Prima configura il riconoscimento» | Mancano le due chiavi: vedi [sopra](#le-due-chiavi-gratuite-una-volta-sola-circa-cinque-minuti). |
| Gemini è sovraccarico | L'app prova da sola un modello di riserva. Altrimenti riprova fra qualche minuto. |
| Il telefono non raggiunge il PC | Stesso Wi-Fi per tutti e due, e consenti Specimen sulle reti private quando Windows lo chiede. |
| La sincronizzazione si è fermata | Si spegne dopo 10 minuti o 5 codici sbagliati: riavviala per avere un codice nuovo. |
| «Dati insufficienti» sulla tossicità | La specie non è nella fonte. **Non** vuol dire che la pianta sia sicura. |

## Privacy

- Per identificare una pianta, le foto vengono inviate a **Pl@ntNet** e a **Google Gemini** con le tue chiavi. Nel
  livello gratuito di Gemini Google può usare i dati per migliorare i suoi prodotti: evita foto con persone.
- Le chiavi sono salvate in chiaro sul dispositivo e non entrano mai nei backup né nella sincronizzazione.
- Il traffico della sincronizzazione non è cifrato: usala in casa, non su Wi-Fi pubblici.

## Limiti noti

- Le 13 lingue diverse da italiano e inglese sono tradotte in automatico; le note di tossicità esistono solo in italiano e inglese.
- Il TPPT copre soprattutto le piante dell'Europa centrale e dà di rado il dettaglio per singola specie animale.
- Provati su Windows con dati di esempio: catalogo, PDF, sincronizzazione e riconoscimento simulato. Stampa PDF, GPS e
  sincronizzazione non sono ancora stati provati su un telefono Android vero.

## Compilare dai sorgenti

Serve **Node.js 24 o più recente**.

```powershell
npm install
npm start
```

| Comando | Risultato |
|---|---|
| `npm run serve` | L'interfaccia nel browser, su <http://127.0.0.1:5173> |
| `npm run dist:win` | Installer ed exe portatile in `dist/` |
| `npm run android:add` | Crea il progetto Android (una volta sola). Servono JDK 21 e Android SDK, con `ANDROID_HOME` impostata |
| `npm run android:apk` | APK di debug in `android/app/build/outputs/apk/debug/` |
| `npm run locales` | Rigenera le 13 traduzioni da `scripts/locales/*.txt` |

Un APK compilato da te ha una firma diversa: prima esporta un backup e disinstalla quello pubblicato.

```
www/        interfaccia comune (HTML, CSS, JavaScript senza framework)
electron/   involucro per Windows: ponte di rete, PDF, servizio di sincronizzazione
native/     codice Android per la stampa
scripts/    server di prova, preparazione Android, traduzioni, dati di tossicità
build/      icona e risorse Android
docs/       immagini e note di sviluppo
```

Altri dettagli nelle [note di sviluppo](docs/SVILUPPO.it.md).

## Fonti e crediti

- **Tossicità**: *Toxic Plants – PhytoToxins (TPPT) Database*, Agroscope. Günthardt et al., 2018,
  [doi:10.1021/acs.jafc.8b01639](https://doi.org/10.1021/acs.jafc.8b01639). Uso libero citando la fonte;
  **l'uso commerciale richiede il permesso di Agroscope**, e vale anche per `www/data/tppt.js`.
- **Riconoscimento**: [Pl@ntNet](https://plantnet.org) e Google Gemini, ciascuno con le proprie condizioni. Specimen non è affiliato a loro.

Fatto da **Nobuscimmia / artianova**.
