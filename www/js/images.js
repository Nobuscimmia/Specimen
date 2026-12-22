/* Specimen — preparazione delle foto: ridimensiona e converte in JPEG. */
(function () {
  'use strict';
  const S = window.Specimen;

  async function decode(blob) {
    if (window.createImageBitmap) {
      try {
        return await createImageBitmap(blob, { imageOrientation: 'from-image' });
      } catch (e) {
        /* si ripiega sull'elemento <img> */
      }
    }
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new S.AppError('image'));
      };
      img.src = url;
    });
  }

  S.images = {
    /* Restituisce un JPEG con lato lungo al massimo maxSide. */
    async resize(blob, maxSide, quality) {
      let src;
      try {
        src = await decode(blob);
      } catch (e) {
        throw new S.AppError('image');
      }
      const w = src.width;
      const h = src.height;
      if (!w || !h) throw new S.AppError('image');
      const k = Math.min(1, maxSide / Math.max(w, h));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
      if (src.close) src.close();
      return new Promise((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new S.AppError('image'))), 'image/jpeg', quality || 0.86);
      });
    },

    toBase64(blob) {
      return new Promise((resolve, reject) => {
        const r = new FileReader();
        r.onload = () => resolve(String(r.result).split(',')[1] || '');
        r.onerror = () => reject(new S.AppError('image'));
        r.readAsDataURL(blob);
      });
    },
  };
})();
