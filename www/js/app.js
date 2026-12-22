/* Specimen — avvio e navigazione (#/, #/new, #/card/<id>, #/settings). */
(function () {
  'use strict';
  const S = window.Specimen;

  function render() {
    S.revokeUrls();
    document.title = 'Specimen';
    const pageStyle = document.getElementById('specimen-page');
    if (pageStyle) pageStyle.remove();
    const parts = location.hash.replace(/^#\/?/, '').split('/');
    const name = parts[0] || '';
    const arg = parts[1] || '';
    let view;
    if (name === 'new') view = S.views.scan(arg ? decodeURIComponent(arg) : '');
    else if (name === 'guide') view = S.views.guide();
    else if (name === 'quiz') view = S.views.quiz();
    else if (name === 'glossary') view = S.views.glossary();
    else if (name === 'compare') view = S.views.compare(arg ? decodeURIComponent(arg) : '', parts[2] ? decodeURIComponent(parts[2]) : '');
    else if (name === 'card' && arg && parts[2] === 'edit') view = S.views.edit(decodeURIComponent(arg));
    else if (name === 'card' && arg) view = S.views.card(decodeURIComponent(arg));
    else if (name === 'collections') view = S.views.collections();
    else if (name === 'export') view = S.views.export(arg ? decodeURIComponent(arg) : '');
    else if (name === 'settings') view = S.views.settings();
    else view = S.views.catalog();
    document.getElementById('app').replaceChildren(S.views.shell(view, ['card', 'new', 'collections', 'export', 'guide', 'quiz', 'glossary', 'compare'].includes(name) ? '' : name));
    window.scrollTo(0, 0);
  }

  S.app = { render };

  S.i18n.set(S.settings.get().lang || S.i18n.detect());
  window.addEventListener('hashchange', render);
  render();
})();
