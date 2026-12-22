/* Specimen — riconoscimento con Pl@ntNet (https://my.plantnet.org/doc/api/identify). */
(function () {
  'use strict';
  const S = window.Specimen;
  const BASE = 'https://my-api.plantnet.org/v2';

  /* Pl@ntNet accetta: leaf, flower, fruit, bark, auto. */
  const ORGAN = { habit: 'auto', leaf: 'leaf', flower: 'flower', fruit: 'fruit', bark: 'bark' };

  function fail(status) {
    if (status === 401 || status === 403) return new S.AppError('plantnetKey');
    if (status === 429) return new S.AppError('plantnetQuota');
    if (status === 413) return new S.AppError('image');
    return new S.AppError('plantnetServer', String(status));
  }

  S.plantnet = {
    /* photos: [{ organ, blob }], al massimo 5. Risolve con { results, version, remaining }. */
    async identify(photos, lang) {
      const key = S.settings.get().plantnetKey;
      if (!key) throw new S.AppError('plantnetKey');
      const list = photos.slice(0, 5);

      const call = (language) => {
        const qs = new URLSearchParams({
          'api-key': key,
          lang: language,
          'nb-results': '5',
          'include-related-images': 'false',
        });
        const multipart = [];
        list.forEach((p, i) => {
          multipart.push({ name: 'images', blob: p.blob, filename: `photo-${i + 1}.jpg` });
          multipart.push({ name: 'organs', value: ORGAN[p.organ] || 'auto' });
        });
        return S.net.request({ url: `${BASE}/identify/all?${qs}`, method: 'POST', multipart });
      };

      let res = await call(lang);
      /* Lingua non gestita dal servizio: si ripete in inglese. */
      if (res.status === 400 && lang !== 'en') res = await call('en');
      /* 404 = nessuna specie riconosciuta o soggetto non vegetale. */
      if (res.status === 404) return { results: [], version: '', remaining: null };
      if (!res.ok) throw fail(res.status);

      const data = S.net.parse(res);
      if (!data || !Array.isArray(data.results)) throw new S.AppError('plantnetServer');

      const results = data.results.map((r) => {
        const sp = r.species || {};
        return {
          score: Number(r.score) || 0,
          scientificName: sp.scientificNameWithoutAuthor || '',
          author: sp.scientificNameAuthorship || '',
          genus: (sp.genus && sp.genus.scientificNameWithoutAuthor) || '',
          family: (sp.family && sp.family.scientificNameWithoutAuthor) || '',
          commonNames: Array.isArray(sp.commonNames) ? sp.commonNames.filter(Boolean) : [],
          gbif: (r.gbif && r.gbif.id) || '',
          powo: (r.powo && r.powo.id) || '',
        };
      }).filter((r) => r.scientificName);

      return {
        results,
        version: data.version || '',
        remaining: data.remainingIdentificationRequests != null ? data.remainingIdentificationRequests : null,
      };
    },

    /* Controllo della chiave dalle impostazioni. */
    async test(key) {
      const res = await S.net.request({ url: `${BASE}/languages?api-key=${encodeURIComponent(key)}` });
      if (res.ok) return true;
      throw fail(res.status);
    },
  };
})();
