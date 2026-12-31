// Interface: thin-line icons (inline SVG, 24 x 24) and small components of the left menu (dials, keyboard groups).
// No image, no dependency. Visible texts come from textes.js; here we only build buttons.
const P = (d, extra = '') => `<path d="${d}" ${extra}/>`, SVG = c => `<svg viewBox="0 0 24 24" width="100%" height="100%" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${c}</svg>`;
const RAYS = (L, cx, cy, r1, r2) => L.map(d => { const a = d*Math.PI/180, c = Math.cos(a), s = Math.sin(a); return `M${(cx+c*r1).toFixed(2)} ${(cy+s*r1).toFixed(2)}L${(cx+c*r2).toFixed(2)} ${(cy+s*r2).toFixed(2)}`; }).join(''), NUAGE = 'M7.5 17.5h9a3.75 3.75 0 0 0 .4-7.48A5.25 5.25 0 0 0 7.1 9.1 4.2 4.2 0 0 0 7.5 17.5z', RAYONS = (cx, cy, r1, r2, n, a0 = 0) => Array.from({ length: n }, (_, i) => { const a = a0+i*2*Math.PI/n, c = Math.cos(a), s = Math.sin(a); return `M${(cx+c*r1).toFixed(2)} ${(cy+s*r1).toFixed(2)}L${(cx+c*r2).toFixed(2)} ${(cy+s*r2).toFixed(2)}`; }).join('');
export const ICONES = {
  // saisons
  Spring: SVG(P('M12 21v-9') + P('M12 14c-5 0-7.500-3-7.500-6.500 4.500 0 7.500 2.200 7.500 6.500z') + P('M12 11.500c0-4.300 3-7 7.500-7 0 4.300-3 7-7.500 7z')),
  Summer: SVG(`<circle cx="12" cy="12" r="4.600" fill="currentColor" fill-opacity=".85"/>` + P(RAYONS(12, 12, 7.400, 10, 12))),
  Autumn: SVG(P('M12 2.5L14 7L18.5 5.5L16.8 10.5L21 13L15.5 14.5L16 17.5L12.7 16.5L12.4 19.5L11.3 16.5L8 17.5L8.5 14.5L3 13L7.2 10.5L5.5 5.5L10 7z') + P('M12.400 19.500L12 21.500M12 18.500V7M12 13.500l-3.500-3M12 13.500l3.500-3')),
  Winter: SVG(P('M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9') + P('M9.700 4.800L12 7l2.300-2.200M9.700 19.200L12 17l2.300 2.200') + P('M4.100 11l3.100-.8-.8-3.100M19.900 13l-3.100.8.8 3.100M4.100 13l3.100.8-.8 3.100M19.900 11l-3.100-.8.8-3.100')),
  // moments
  Dawn: SVG(P('M3 17.500h18') + P('M7 17.500a5 5 0 0 1 10 0') + P(RAYS([-150, -120, -90, -60, -30], 12, 17.500, 7.600, 10.200)) + P('M8 21h8', 'stroke-opacity=".55"')),
  Day: SVG(`<circle cx="12" cy="12" r="4"/>` + P(RAYONS(12, 12, 6.800, 9.400, 8))),
  Dusk: SVG(P('M3 14h18') + P('M7.500 14a4.500 4.500 0 0 1 9 0') + P('M6 17.500h12M8.500 21h7') + P('M12 5.500v3M4.800 8.500l2 1.800M19.200 8.500l-2 1.800', 'stroke-opacity=".8"')),
  Night: SVG(P('M19.500 14.500A8 8 0 0 1 9.500 4.500a8 8 0 1 0 10 10z') + P('M16.500 4v3M15 5.500h3', 'stroke-width="1.100"') + P('M20 9.300v1.800M19.100 10.200h1.800', 'stroke-width="1"')),
  // temps
  Clear: SVG(`<circle cx="12" cy="12" r="3.600"/>` + P(RAYONS(12, 12, 6, 8.800, 12))),
  Showers: SVG(P(NUAGE.replace('h9', 'h9').replace(/17\.5/, '15')) + P('M9 17.800l-.8 2.200M13 17.800l-.8 2.200M17 17.800l-.8 2.200')),
  Cloudy: SVG(P('M8.500 8.200A3.700 3.700 0 0 1 15.600 7M5 7.500l-1.400-1M7.300 4.300l-.6-1.600M11.800 3.700v-1.700') + P('M7.500 19h9.500a3.500 3.500 0 0 0 .3-7 4.900 4.900 0 0 0-9.200.8A3.100 3.100 0 0 0 7.500 19z')),
  Thunderstorm: SVG(P(NUAGE.replace(/17\.5/, '14.5')) + P('M12.800 14.500l-2.600 4h3.600l-2.600 4.200')),
  Rain: SVG(P(NUAGE.replace(/17\.5/, '14.500')) + P('M8.500 17l-1.200 3.200M12.500 17l-1.200 3.200M16.500 17l-1.200 3.200')),
  Windy: SVG(P('M3 9h10.500a2.800 2.800 0 1 0-2.800-2.800') + P('M3 13h14.500a2.800 2.800 0 1 1-2.800 2.800') + P('M3 17h6.500a2.300 2.300 0 1 1-2.300 2.300')),
  Snowfall: SVG(P(NUAGE.replace(/17\.5/, '14.500')) + P('M8.500 17.500v3M7.200 18.200l2.600 1.600M9.800 18.200l-2.600 1.600M15.500 17.500v3M14.200 18.200l2.600 1.600M16.800 18.200l-2.600 1.600')),
  Overcast: SVG(P('M9.500 7.200A3.700 3.700 0 0 1 16.600 6.500') + P('M6.500 18.500h11a3.500 3.500 0 0 0 .3-7 4.900 4.900 0 0 0-9.200.8A3.100 3.100 0 0 0 6.500 18.500z') + P('M4 21.500h16', 'stroke-opacity=".6"')),
  // mondes : chapeau de sorcier, chapeau melon
  Wizard: SVG(P('M3 19c0-1.300 4-2.300 9-2.300s9 1 9 2.300-4 2-9 2-9-.7-9-2z') + P('M6.800 17.100L10.800 6.300c.6-1.700 2.500-3 5.400-3.300-1.300 1.200-1.600 2.300-1.200 3.800l2.300 10.300') + P('M7.900 14.200c2.500 1 6.100 1 8.700 0', 'stroke-opacity=".75"')),
  Muggle: SVG(P('M2.800 15.600c1.200 2.400 5 3.600 9.200 3.600s8-1.200 9.200-3.600c-1 .5-2 .7-3.200.8-3.700.7-8.300.7-12 0-1.200-.1-2.200-.3-3.200-.8z') + P('M6 16.400v-4.900a6 5.700 0 0 1 12 0v4.900') + P('M6 13.600c3.600.9 8.400.9 12 0', 'stroke-opacity=".75"')),
  chevron: SVG(P('M6 9l6 6 6-6')),
  croix: SVG(P('M7 7l10 10M17 7L7 17'))
};
// a round button of a dial: placed on the circle, at the desired angle (in degrees, 0 = top, clockwise)
export function rond(hote, nom, icone, angle, rayon = 36) {
  const b = document.createElement('button'), a = angle*Math.PI/180; b.type = 'button'; b.className = 'rd'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.title = nom; b.setAttribute('aria-label', nom); b.dataset.nom = nom;
  b.style.setProperty('--x', (50+rayon*Math.sin(a)).toFixed(2)+'%'); b.style.setProperty('--y', (50-rayon*Math.cos(a)).toFixed(2)+'%'); b.innerHTML = ICONES[icone] ?? ''; hote.append(b); return b;
}
// state of a group of round buttons: i = lit cell (or -1); a single button in the tab order
export function allume(hote, i) { [...hote.children].forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-checked', k === i); b.tabIndex = k === (i < 0 ? 0 : i) ? 0 : -1; }); }
// arrows: move from one button to the next (and choose, for the dials). The key does not go as far as moving the camera.
export function clavier(hote, choisit = true) {
  hote.addEventListener('keydown', e => {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || e.metaKey || e.ctrlKey || e.altKey) return; const L = [...hote.querySelectorAll('button:not([disabled])')], i = L.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); e.stopPropagation(); const n = L[(i+d+L.length)%L.length]; n.focus(); if (choisit) n.click();
  });
}
// after a mouse or finger click, the button gives the keyboard back to the camera (arrows, space); with the keyboard (detail 0), it keeps it
export function rendLeClavier(racine) { racine.addEventListener('click', e => { if (e.detail > 0) e.target.closest('button')?.blur(); }); }
