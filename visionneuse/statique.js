// statique.js : version publique (hébergement statique). Chargé avant app.js, ajouté par publication/build.py.
// - ne garde que les paramètres d'URL publics (les modes de capture, bancs et mesures restent ceux du serveur de dev) ;
// - aucun appel au serveur de dev (/api/…) : réponse vide sur place, sans requête ;
// - caméras : fichiers du site au lieu des chemins absolus du serveur de dev ;
// - état du château et du terrain : lus une fois, puis servis de mémoire (la version publiée ne change pas).
(() => {
  const PUBLICS = ["qualite", "saison", "moment", "heure", "weather", "vue", "cam"], q = new URLSearchParams(location.search), garde = new URLSearchParams();
  for (const [k, v] of q) if (PUBLICS.includes(k)) garde.append(k, v);
  if (garde.toString() !== q.toString()) history.replaceState(history.state, '', location.pathname + (garde.size ? '?' + garde : '') + location.hash);
  const RENVOIS = { '/profondeur_mono/modele.json': '../donnees/modele.json', '/quidditch_3d/cameras_teaser.json': '../donnees/cameras_teaser.json' };
  const FIXES = /\/sorties\/(web|terrain)\/etat\.json$/, memoire = new Map(), f0 = window.fetch.bind(window);
  window.fetch = (entree, init) => {
    const u = typeof entree === 'string' ? entree : entree instanceof URL ? entree.href : entree.url, p = new URL(u, location.href);
    if (p.origin === location.origin) {
      if (p.pathname.startsWith('/api/') || p.pathname.startsWith('/terrain_3d/')) return Promise.resolve(new Response(null, { status: 404 }));
      const r = RENVOIS[p.pathname]; if (r) return f0(new URL(r, location.href), init);
      if (FIXES.test(p.pathname)) { const c = p.pathname; if (!memoire.has(c)) memoire.set(c, f0(c, { cache: 'no-cache' }).then(x => x.ok ? x.text() : Promise.reject(x.status)).catch(e => (memoire.delete(c), Promise.reject(e))));
        return memoire.get(c).then(t => new Response(t, { status: 200, headers: { 'Content-Type': 'application/json' } }), () => new Response(null, { status: 404 })); }
    }
    return f0(entree, init);
  };
})();
