// List of cameras, entirely drawn from the files: no number is written here. A missing file is ignored.
const lis = u => fetch(u, { cache: 'no-store' }).then(r => r.ok ? r.json() : null).catch(() => null);
import { GROUPES, GROUPE_AUTRE, camera, ORDRE } from './texts.js';
export async function camerasDonnees(poses) {
  const [m, t, eau, cor, tea, amb] = await Promise.all(['/profondeur_mono/model.json', '/terrain_3d/cameras_terrain.json', './cameras_water.json', '../cameras_corrected.json', '/quidditch_3d/cameras_teaser.json', './cameras_ambience.json'].map(lis)), C = {};
  const ajoute = (d, rang, neuves = true) => { for (const c in d ?? {}) if (C[c] || neuves) C[c] = { rang, ...C[c], ...d[c] }; };
  ajoute(m?.cams, 0); if (poses === 'terrain') ajoute(t?.cams, 0, false); if (poses !== 'modele') ajoute(eau, 0, false);          // water: poses the model places under the lake, readjusted just above
  ajoute(cor, 1); ajoute(tea, 2); for (const c in C) { const k = C[c]; if (!k.R || !k.C || !k.f || !k.W || !k.image) { delete C[c]; continue; } k.ambiance ??= amb?.[c]; k.label = camera(c); k.groupe = GROUPES[k.image.split('/').find(x => x !== '..')] ?? GROUPE_AUTRE; }
  return C;
}
export function listeCameras(C, hote, choisit) {          // thumbnail grid, in the order of ORDRE; the name stays as a tooltip and for screen readers
  hote.replaceChildren(); for (const c of ORDRE) { if (!C[c] && c !== 'cabane') continue; const nom = C[c]?.label ?? camera(c), b = document.createElement('button'), i = new Image(224, 126); b.className = 'vig'; b.dataset.c = c; b.title = nom; b.setAttribute('aria-label', nom); i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.src = `thumbnails/${c}.webp`; b.append(i); b.onclick = () => choisit(c); hote.append(b); }          // thumbnails rendered by our model (outils/vignettes.sh), loaded only when the list is open
}
// black bars of the film (top and bottom, same height): removed from the overlay
export const imageFilm = k => k.film ?? (k.image ? '/editeur_chateau/' + k.image : '');
export function sansBandes(im) {
  im.style.clipPath = ''; const h = 270, c = document.createElement('canvas'); c.width = 48; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); try { x.drawImage(im, 0, 0, 48, h); } catch { return; } const d = x.getImageData(0, 0, 48, h).data;
  const noire = y => { let m = 0; for (let i = 0; i < 48; i++) m += Math.max(d[4*(y*48+i)], d[4*(y*48+i)+1], d[4*(y*48+i)+2]) > 14; return m <= 2; }; let a = 0, b = 0; while (a < h/3 && noire(a)) a++; while (b < h/3 && noire(h-1-b)) b++;
  if (a > h*.03 && a < h*.25 && Math.abs(a-b) <= 3) im.style.clipPath = `inset(${((a+1)/h*100).toFixed(2)}% 0 ${((b+1)/h*100).toFixed(2)}% 0)`;
}
