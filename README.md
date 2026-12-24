<div align="center">

<img src="build/icon.png" width="96" alt="Specimen icon">

# Specimen

**Your botanical card index.**
Photograph a plant, two independent systems recognise it, you confirm, and the card is ready.

**English** · [Italiano](README.it.md)

[**⬇ Download for Windows and Android**](../../releases/latest) · [How to use it](#how-to-use-it)

![Version](https://img.shields.io/badge/version-0.8.1-22452F)
![Windows](https://img.shields.io/badge/Windows-Electron-47848F?logo=electron&logoColor=white)
![Android](https://img.shields.io/badge/Android-8.0%2B-3DDC84?logo=android&logoColor=white)
![Languages](https://img.shields.io/badge/languages-15-22452F)
![Price](https://img.shields.io/badge/price-free-22452F)

<img src="docs/screenshots/catalogue_en.jpg" width="860" alt="The catalogue, with toxicity levels on each card">

</div>

---

## What it is

Specimen keeps a personal catalogue of the plants you meet, like the paper cards of a herbarium.
You take guided photos (whole plant, leaf, flower, fruit, bark). **Pl@ntNet** proposes the species and
**Gemini** checks them on the same photos. If the two disagree, the app says so and does not choose for you.

There is no server and no Specimen account: cards and photos stay on your device.

> [!WARNING]
> Identification is software-assisted. It does not replace a botanist, a doctor, a vet or a poison
> control centre. Never eat or use a plant because of what this app says. A plant missing from the
> toxicity data is **not** therefore safe.

## Features

| | |
|---|---|
| 📷 **Double recognition** | Pl@ntNet and Gemini on the same photos, with scores and alternatives. You always confirm. Entering a plant by hand works without keys. |
| 🗂️ **Complete cards** | Classification, description, morphology, ecology, uses, your observation, reliability, sources and a citation ready to copy. |
| ☠️ **Toxicity from a scientific source** | Level for humans and animals, toxic parts and toxins, only from the Agroscope TPPT database (837 species). AI never writes this part. |
| 🔎 **Catalogue** | Search, grouping, sorting, your own collections, and a *Toxic for* filter: humans, cat, dog, horse, cattle, pigs. |
| 🖨️ **PDF to print** | A4, A5, A6 index cards front and back, or an observation report. Cover, index and dividers. |
| 🎓 **Study** | Quiz drawn from your own cards, side-by-side comparison, glossary of 56 terms. |
| 🌲 **In the field** | *Save for later* keeps photos when there is no network. On the phone it can record the GPS position. |
| 🔄 **PC ↔ phone** | Direct sync over your home Wi-Fi with a six-digit code. Backup to a file and CSV table too. |
| 🌍 **15 languages** | Italian, English, German, Spanish, French, Dutch, Polish, Portuguese, Romanian, Turkish, Russian, Ukrainian, Chinese, Japanese, Korean. Light and dark theme. |

<p align="center">
<img src="docs/screenshots/card_en.jpg" width="430" alt="A plant card"> <img src="docs/screenshots/toxicity_en.jpg" width="430" alt="Toxicity section with source">
<img src="docs/screenshots/compare_en.jpg" width="430" alt="Two plants compared"> <img src="docs/screenshots/quiz_en.jpg" width="430" alt="Quiz">
</p>

<p align="center">
<img src="docs/screenshots/phone_photos_en.jpg" width="205" alt="Guided photos on the phone"> <img src="docs/screenshots/phone_result_en.jpg" width="205" alt="Recognition result"> <img src="docs/screenshots/phone_catalogue_en.jpg" width="205" alt="Catalogue on the phone"> <img src="docs/screenshots/phone_dark_en.jpg" width="205" alt="Dark theme">
</p>

<p align="center"><img src="docs/screenshots/pdf_en.jpg" width="860" alt="PDF: A4 card and A6 index card, front and back"></p>

<p align="center"><sub>The plants in these pictures are drawings made for this page, with sample data and simulated recognition results.</sub></p>

## Download & install

### Windows

1. Open the **[Releases](../../releases/latest)** page and download **`Specimen-0.8.1-setup.exe`**.
2. Double-click it. The file is not code-signed, so Windows may show *"Windows protected your PC"*:
   click **More info → Run anyway**.
3. Choose who to install it for and the folder, then **Install**.
4. Open **Specimen** from the Start menu.

### Android (8.0 or newer)

1. On the phone, open the **[Releases](../../releases/latest)** page and download **`Specimen-0.8.0.apk`**
   (0.8.1 only fixes PDFs on Windows, so the Android app is still 0.8.0; the two versions sync with each other).
2. Tap the downloaded file. If Android asks, allow your browser to *install unknown apps*, then go back and tap **Install**.
3. If Play Protect warns that it doesn't know the app, choose to install it anyway: it does not come from the Play Store.
4. Allow the camera when asked. The position is optional.

### The two free keys (once, about five minutes)

Recognition uses your own personal keys. In the app open **Settings → Step-by-step guide**.

1. **Pl@ntNet**: create a free account on [my.plantnet.org](https://my.plantnet.org), copy the key from
   the API keys section, paste it into the app and press **Test**. The free plan allows 500 identifications a day.
2. **Gemini**: sign in to [Google AI Studio](https://aistudio.google.com/) with a Google account (18 or over),
   create an API key, paste it and press **Test**. The free tier has daily limits.

Without keys you can still create cards by hand and use everything else.

## How to use it

1. Press **New plant** and add at least one photo. A flower or a fruit helps most.
2. Fill in place and date, then press **Identify**. No network? Press **Save for later**.
3. Compare the proposed species with your photos, pick the right one and press **Confirm and create the card**.
4. Find it in the **Catalogue**: open it to edit it, add notes or put it in a collection.
5. **PDF** prints one card, a collection or the whole catalogue.

**Sync PC and phone.** Same Wi-Fi network on both. On the PC: **Settings → Start synchronisation**, which shows
an address and a code. On the phone: **Settings → Synchronisation**, type them and press **Synchronise with the PC**.
For each card the most recent change wins, and deletions are passed on too.

**Backup.** **Settings → Export the catalogue** saves cards, photos and collections in one file, without the keys.
Do it now and then: there is no copy anywhere else.

| Problem | What to do |
|---|---|
| "Set up recognition first" | The two keys are missing: see [above](#the-two-free-keys-once-about-five-minutes). |
| Gemini is overloaded | The app tries a backup model by itself. Otherwise retry in a few minutes. |
| The phone can't reach the PC | Same Wi-Fi on both, and allow Specimen on private networks when Windows asks. |
| Synchronisation stopped | It switches off after 10 minutes or 5 wrong codes: start it again for a new code. |
| "Insufficient data" on toxicity | The species is not in the source. It does **not** mean the plant is safe. |

## Privacy

- To identify a plant, its photos are sent to **Pl@ntNet** and to **Google Gemini** with your keys. On Gemini's
  free tier Google may use the data to improve its products: avoid photos with people in them.
- Your keys are stored unencrypted on the device, and are never included in backups or sync.
- Sync traffic is not encrypted: use it at home, not on public Wi-Fi.

## Known limits

- The 13 languages other than Italian and English are machine-translated; toxicity notes exist only in Italian and English.
- TPPT mainly covers plants of Central Europe, and rarely gives details for each animal species.
- Tested on Windows with sample data: catalogue, PDF export, sync and simulated recognition. PDF printing, GPS and sync
  have not been tested on a real Android phone yet.

## Build from source

You need **Node.js 24 or newer**.

```powershell
npm install
npm start
```

| Command | Result |
|---|---|
| `npm run serve` | The interface in the browser, at <http://127.0.0.1:5173> |
| `npm run dist:win` | Installer and portable exe in `dist/` |
| `npm run android:add` | Creates the Android project (once). Needs JDK 21 and the Android SDK, with `ANDROID_HOME` set |
| `npm run android:apk` | Debug APK in `android/app/build/outputs/apk/debug/` |
| `npm run locales` | Rebuilds the 13 translations from `scripts/locales/*.txt` |

An APK you build yourself has a different signature: uninstall the published one first, after exporting a backup.

```
www/        shared interface (HTML, CSS, JavaScript, no framework)
electron/   Windows shell: network bridge, PDF, sync service
native/     Android code for printing
scripts/    test server, Android setup, translations, toxicity data
build/      icon and Android resources
docs/       screenshots and development notes (Italian)
```

More detail in the [development notes](docs/SVILUPPO.it.md) (Italian).

## Sources and credits

- **Toxicity**: *Toxic Plants – PhytoToxins (TPPT) Database*, Agroscope. Günthardt et al., 2018,
  [doi:10.1021/acs.jafc.8b01639](https://doi.org/10.1021/acs.jafc.8b01639). Free to use with citation;
  **commercial use needs Agroscope's permission**, and this applies to `www/data/tppt.js` too.
- **Recognition**: [Pl@ntNet](https://plantnet.org) and Google Gemini, each under its own terms. Specimen is not affiliated with them.

Made by **Nobuscimmia / artianova**.
