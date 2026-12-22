/* Specimen — modello visivo (Gemini API).
   Due compiti: controllare in modo indipendente i candidati di Pl@ntNet
   e scrivere i testi descrittivi della scheda.
   Non assegna mai livelli di tossicità: quelli arrivano da banche dati verificate. */
(function () {
  'use strict';
  const S = window.Specimen;
  const BASE = 'https://generativelanguage.googleapis.com/v1beta';

  const ORGAN_LABEL = { habit: 'whole plant', leaf: 'leaf', flower: 'flower', fruit: 'fruit', bark: 'bark' };

  function fail(res) {
    const body = S.net.parse(res);
    const reason = JSON.stringify((body && body.error) || '');
    if (res.status === 401 || res.status === 403 || /API_KEY_INVALID|API key not valid/i.test(reason)) {
      return new S.AppError('geminiKey');
    }
    const message = String((body && body.error && body.error.message) || '').replace(/\s+/g, ' ').slice(0, 180);
    const detail = res.status + (message ? ' — ' + message : '');
    if (/User location is not supported/i.test(reason)) return new S.AppError('geminiRegion', detail);
    if (res.status === 404) return new S.AppError('geminiModel', detail);
    if (res.status === 429) return new S.AppError('geminiQuota', detail);
    if (res.status === 503) return new S.AppError('geminiBusy', detail);
    return new S.AppError('geminiServer', detail);
  }

  /* Estrae un oggetto JSON dalla risposta, anche se racchiuso in un blocco di codice. */
  function extractJson(text) {
    let s = String(text || '').trim();
    const fence = s.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) s = fence[1].trim();
    const a = s.indexOf('{');
    const b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    try {
      return JSON.parse(s.slice(a, b + 1));
    } catch (e) {
      return null;
    }
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  /* Una chiamata a un modello, con un solo nuovo tentativo se il servizio è sovraccarico. */
  async function attempt(model, key, parts, temperature, retry) {
    const url = `${BASE}/models/${encodeURIComponent(model)}:generateContent`;
    const send = (json) =>
      S.net.request({
        url,
        method: 'POST',
        headers: { 'x-goog-api-key': key },
        json: {
          contents: [{ role: 'user', parts }],
          generationConfig: json ? { temperature, responseMimeType: 'application/json' } : { temperature },
        },
      });

    let json = true;
    let res = await send(json);
    /* Alcuni modelli non accettano la risposta forzata in JSON: si ripete senza. */
    if (res.status === 400 && fail(res).code === 'geminiServer') {
      json = false;
      res = await send(json);
    }
    if (retry && (res.status === 500 || res.status === 503)) {
      await sleep(1500);
      res = await send(json);
    }
    return res;
  }

  /* Modelli di riserva quando quello scelto è sovraccarico: prima gli altri "flash",
     poi i "flash-lite", che sul livello gratuito reggono meglio il carico. */
  const RESERVE = ['gemini-3.6-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];

  async function reserveModels(key, current) {
    let names = [];
    try {
      names = (await S.gemini.listModels(key)).filter((n) => /flash/i.test(n) && !/image|tts|live|audio|native|embedding|preview|latest|exp/i.test(n));
    } catch (e) {
      names = [];
    }
    if (!names.length) names = RESERVE.slice();
    const newestFirst = (list) => list.sort().reverse();
    const full = newestFirst(names.filter((n) => !/lite/i.test(n)));
    const lite = newestFirst(names.filter((n) => /lite/i.test(n)));
    return full.slice(0, 2).concat(lite.slice(0, 2)).filter((n) => n !== current);
  }

  /* Modello di riserva che ha appena funzionato: per un quarto d'ora si parte da quello. */
  let working = { model: '', until: 0 };

  async function generate(parts, temperature) {
    const cfg = S.settings.get();
    if (!cfg.geminiKey) throw new S.AppError('geminiKey');
    const chosen = (cfg.geminiModel || '').trim().replace(/^models\//, '');
    if (!chosen) throw new S.AppError('geminiModel');

    /* Una chiamata che cade o non risponde in tempo vale come modello non disponibile. */
    const tryModel = async (name, retry) => {
      try {
        return await attempt(name, cfg.geminiKey, parts, temperature, retry);
      } catch (e) {
        if (e instanceof S.AppError && (e.code === 'network' || e.code === 'timeout')) return { status: 0, ok: false, text: '', lost: e };
        throw e;
      }
    };

    let model = working.model && Date.now() < working.until ? working.model : chosen;
    let res = await tryModel(model, true);

    if (res.status === 0 || res.status === 503 || res.status === 500 || res.status === 404) {
      for (const other of await reserveModels(cfg.geminiKey, model)) {
        const r = await tryModel(other, false);
        if (r.ok) {
          res = r;
          model = other;
          working = { model: other, until: Date.now() + 15 * 60 * 1000 };
          break;
        }
      }
    }
    if (res.lost) throw res.lost;
    if (!res.ok) throw fail(res);

    const data = S.net.parse(res);
    const cand = data && data.candidates && data.candidates[0];
    const text = cand && cand.content && Array.isArray(cand.content.parts)
      ? cand.content.parts.map((p) => p.text || '').join('')
      : '';
    const obj = extractJson(text);
    if (!obj) throw new S.AppError('geminiAnswer', cand && cand.finishReason ? String(cand.finishReason) : '');
    return { obj, model };
  }

  const str = (v) => (typeof v === 'string' ? v.trim() : '');

  S.gemini = {
    /* Controllo indipendente dei candidati. photos: [{ organ, blob }]. */
    async verify(photos, candidates, lang) {
      const language = S.i18n.englishName(lang);
      const parts = [];
      for (const p of photos.slice(0, 5)) {
        const small = await S.images.resize(p.blob, 1024, 0.82);
        parts.push({ text: `Photo — ${ORGAN_LABEL[p.organ] || 'plant'}:` });
        parts.push({ inline_data: { mime_type: 'image/jpeg', data: await S.images.toBase64(small) } });
      }
      const list = candidates.length
        ? candidates.slice(0, 5).map((c, i) => `${i + 1}. ${c.scientificName} (${c.family || 'family unknown'}) — score ${c.score.toFixed(2)}`).join('\n')
        : '(the recognition service returned no candidate)';

      parts.push({
        text:
          'You are a careful field botanist. All photos show the same single plant.\n' +
          'An image-recognition service proposed these candidate species:\n' + list + '\n\n' +
          'Examine the photos yourself, independently of the scores, and decide which species the plant most likely is. ' +
          'Do not guess: when the photos do not show enough diagnostic features, keep the confidence low and say what is missing.\n\n' +
          'Answer with one JSON object only, with exactly these fields:\n' +
          '{\n' +
          '  "is_plant": boolean,\n' +
          '  "best_match": "scientific name, genus and species, without author",\n' +
          '  "agrees_with_top": boolean (true only if best_match is candidate 1),\n' +
          '  "confidence": number from 0 to 1,\n' +
          `  "features": "the diagnostic features you can actually see, one or two sentences in ${language}",\n` +
          `  "doubts": "look-alike species and which extra photo would settle it, one or two sentences in ${language}; empty string if none"\n` +
          '}',
      });

      const { obj, model } = await generate(parts, 0.1);
      let confidence = Number(obj.confidence);
      if (!isFinite(confidence)) confidence = 0;
      return {
        isPlant: obj.is_plant !== false,
        bestMatch: str(obj.best_match),
        agreesWithTop: obj.agrees_with_top === true,
        confidence: Math.max(0, Math.min(1, confidence)),
        features: str(obj.features),
        doubts: str(obj.doubts),
        model,
      };
    },

    /* Testi descrittivi della scheda nella lingua richiesta. */
    async describe(specimen, lang) {
      const language = S.i18n.englishName(lang);
      const name = [specimen.scientificName, specimen.author].filter(Boolean).join(' ');
      const parts = [
        {
          text:
            `Write the reference-card texts for the plant species ${name}` +
            (specimen.family ? ` (family ${specimen.family})` : '') + `, in ${language}.\n` +
            'Audience: a printed botanical card index. Style: precise, neutral, concise, like a field guide. ' +
            'Use only well-established botanical knowledge about this species; when you are not sure of a field, return an empty string for it instead of inventing.\n' +
            'Do NOT write anything about toxicity, poisoning, edibility, safety for people or animals, or medicinal dosage: that information is handled separately from verified databases.\n\n' +
            'Answer with one JSON object only, with exactly these fields (all strings, taxonomy values in Latin):\n' +
            '{\n' +
            '  "common_name": "most used common name in ' + language + ', or empty string",\n' +
            '  "description": "2-3 sentences that introduce the species",\n' +
            '  "plant_type": "exactly one of: tree, shrub, herb, climber, succulent, fern, grass, aquatic, other",\n' +
            '  "habit": "growth form, e.g. deciduous tree, perennial herb",\n' +
            '  "height": "typical height range with units",\n' +
            '  "leaves": "1-2 sentences",\n' +
            '  "flowers": "1-2 sentences",\n' +
            '  "fruits": "1-2 sentences",\n' +
            '  "bark": "1 sentence, or empty string for herbaceous plants",\n' +
            '  "habitat": "1-2 sentences",\n' +
            '  "distribution": "native range and where it is introduced, 1-2 sentences",\n' +
            '  "flowering": "flowering period, stating the hemisphere or region it refers to",\n' +
            '  "uses": "ornamental, timber, culinary or traditional uses, 1-2 sentences, informative only",\n' +
            '  "taxonomy": { "kingdom": "", "class": "", "order": "", "family": "", "genus": "" }\n' +
            '}',
        },
      ];

      const { obj, model } = await generate(parts, 0.2);
      const tax = obj.taxonomy && typeof obj.taxonomy === 'object' ? obj.taxonomy : {};
      return {
        text: {
          commonName: str(obj.common_name),
          description: str(obj.description),
          habit: str(obj.habit),
          height: str(obj.height),
          leaves: str(obj.leaves),
          flowers: str(obj.flowers),
          fruits: str(obj.fruits),
          bark: str(obj.bark),
          habitat: str(obj.habitat),
          distribution: str(obj.distribution),
          flowering: str(obj.flowering),
          uses: str(obj.uses),
          model,
          generatedAt: new Date().toISOString(),
        },
        plantType: ['tree', 'shrub', 'herb', 'climber', 'succulent', 'fern', 'grass', 'aquatic', 'other'].includes(str(obj.plant_type).toLowerCase()) ? str(obj.plant_type).toLowerCase() : '',
        taxonomy: {
          kingdom: str(tax.kingdom),
          class: str(tax.class),
          order: str(tax.order),
          family: str(tax.family),
          genus: str(tax.genus),
        },
      };
    },

    /* Elenco dei modelli utilizzabili con la chiave data; serve anche da prova della chiave. */
    async listModels(key) {
      const res = await S.net.request({ url: `${BASE}/models?pageSize=200`, headers: { 'x-goog-api-key': key } });
      if (!res.ok) throw fail(res);
      const data = S.net.parse(res);
      const models = (data && data.models) || [];
      return models
        .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
        .map((m) => String(m.name || '').replace(/^models\//, ''))
        .filter((n) => /^gemini/i.test(n))
        .sort();
    },
  };
})();
