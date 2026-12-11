'use strict';
// Keep shared links to the former single-page site working on GitHub Pages.
(() => {
 const params = new URLSearchParams(location.search);
 if (location.pathname?.endsWith('/battle.html')) {
  // Preserve legacy bookmark parameters, including the public custom-deck fragment.
  // An explicit list view remains available as a fallback.
  if (params.get('view') !== 'list') location.replace('battle-demo.html' + location.search + location.hash);
  return;
 }
 const oldSections = new Map([
  ['#learn', 'learn.html'], ['#factions', 'factions.html'],
  ['#cards', 'cards.html'], ['#deck', 'deck.html'],
 ]);
 function redirect() {
  const page = oldSections.get(location.hash) ?? (params.has('deck') ? 'deck.html' : null);
  if (page) location.replace(page + location.search);
 }
 redirect();
 addEventListener('hashchange', redirect);
})();
