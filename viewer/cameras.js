// List of cameras, entirely drawn from the files: no number is written here. A missing file is ignored.
const lis = u => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
import { GROUPES, GROUPE_AUTRE, camera, CATEGORIES } from './texts.js';
export async function camerasDonnees(poses) {
  const [m, t, eau, cor, tea, amb, sc] = await Promise.all(['/profondeur_mono/model.json', '/terrain_3d/cameras_terrain.json', './cameras_water.json', '../cameras_corrected.json', '/quidditch_3d/cameras_teaser.json', './cameras_ambience.json', './scene_cameras.json'].map(lis)), C = {};
  const ajoute = (d, rang, neuves = true) => { for (const c in d ?? {}) if (C[c] || neuves) C[c] = { rang, ...C[c], ...d[c] }; };
  ajoute(m?.cams, 0); if (poses === 'terrain') ajoute(t?.cams, 0, false); if (poses !== 'modele') ajoute(eau, 0, false);          // water: poses the model places under the lake, readjusted just above
  ajoute(cor, 1); ajoute(tea, 2); ajoute(sc, 3); for (const c in C) { const k = C[c]; if (!k.R || !k.C || !k.f || !k.W || !k.image) { delete C[c]; continue; } k.ambiance = amb?.[c] ?? k.ambiance; k.label = camera(c); k.groupe = GROUPES[k.image.split('/').find(x => x !== '..')] ?? GROUPE_AUTRE; }
  return C;
}
// Thumbnail grid, one tab per category (CATEGORIES); the name stays as tooltip and for screen readers. Thumbnails are film stills (black bars removed), loaded only when shown.
// They stay direct children of the host (app.js marks the current one with .on): when a shot of the other tab becomes current, that tab opens.
export function listeCameras(C, hote, choisit) {
  const cle = 'scenesTab', cats = CATEGORIES.map(([t, l]) => [t, l.filter(c => C[c])]).filter(x => x[1].length), barre = document.createElement('div'); listeCameras.obs?.disconnect(); hote.replaceChildren(barre); barre.className = 'onglets'; barre.setAttribute('role', 'tablist');
  const ouvre = (n, garde) => { [...barre.children].forEach((b, i) => { b.classList.toggle('on', i === n); b.setAttribute('aria-selected', i === n); b.tabIndex = i === n ? 0 : -1; }); for (const v of hote.querySelectorAll('.vig')) v.hidden = +v.dataset.n !== n; hote.scrollLeft = 0; if (garde) try { localStorage.setItem(cle, n); } catch {} };
  cats.forEach(([titre, liste], n) => {
    const o = document.createElement('button'); o.type = 'button'; o.setAttribute('role', 'tab'); o.textContent = titre; o.onclick = () => ouvre(n, true); barre.append(o);
    for (const c of liste) { const nom = C[c].label ?? camera(c), b = document.createElement('button'), i = new Image(224, 126); b.type = 'button'; b.className = 'vig'; b.dataset.c = c; b.dataset.n = n; b.title = nom; b.setAttribute('aria-label', nom); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = `thumbnails/${c}.webp`; b.append(i); b.onclick = () => choisit(c); hote.append(b); }
  });
  barre.onkeydown = e => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const l = [...barre.children], n = (l.indexOf(document.activeElement)+d+l.length)%l.length; ouvre(n, true); l[n].focus(); };
  let n0 = 0; try { n0 = Math.min(+localStorage.getItem(cle) || 0, cats.length-1); } catch {} ouvre(n0);
  let der = null; listeCameras.obs = new MutationObserver(() => { const l = [...hote.querySelectorAll('.vig.on')], c = l[0]?.dataset.c; if (c !== der) { der = c; if (l.length && l.every(v => v.hidden)) ouvre(+l[0].dataset.n, true); }          /* a scene may stand in two tabs : the open tab stays if it holds it */ }); listeCameras.obs.observe(hote, { subtree: true, attributes: true, attributeFilter: ['class'] });
}
// black bars of the film (top and bottom, same height): removed from the overlay
export const imageFilm = k => k.film ?? (k.image ? '/editeur_chateau/' + k.image : '');
export function sansBandes(im) {
  im.style.clipPath = ''; const h = 270, c = document.createElement('canvas'); c.width = 48; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(im, 0, 0, 48, h); } catch { return; } const d = x.getImageData(0, 0, 48, h).data;
  const noire = y => { let m = 0; for (let i = 0; i < 48; i++) m += Math.max(d[4*(y*48+i)], d[4*(y*48+i)+1], d[4*(y*48+i)+2]) > 14; return m <= 2; }; let a = 0, b = 0; while (a < h/3 && noire(a)) a++; while (b < h/3 && noire(h-1-b)) b++;
  if (a > h*.03 && a < h*.25 && Math.abs(a-b) <= 3) im.style.clipPath = `inset(${((a+1)/h*100).toFixed(2)}% 0 ${((b+1)/h*100).toFixed(2)}% 0)`;
}
