// Phones and tablets : bar of icons, round buttons, touch gestures the engine does not have, stick and speed button for the owl. Layout : mobile.css.
// Loaded before app.js. Does nothing when the main pointer is a mouse. window.__mob tells app.js and vol_chouette.js that the screen is touched.
const $ = i => document.getElementById(i), svg = d => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  tour: svg('<circle cx="12" cy="12" r="8.500"/><path d="M15.500 8.500l-2 5-5 2 2-5z"/>'), libre: svg('<ellipse cx="12" cy="12" rx="9" ry="3.800"/><path d="M12 3v18M9.500 5.500L12 3l2.500 2.500M9.500 18.500L12 21l2.500-2.500"/>'),
  vol: svg('<path d="M12 11c-2-4-5.500-5.500-9.500-5 .5 4 3 7 7 7.500L12 18l2.500-4.500c4-.5 6.500-3.500 7-7.500-4-.5-7.500 1-9.500 5z"/>'), poi: svg('<path d="M12 21c-4-5-6.500-8-6.500-11.500a6.500 6.500 0 0 1 13 0C18.500 13 16 16 12 21z"/><circle cx="12" cy="9.500" r="2.300"/>'),
  promo: svg('<rect x="3" y="5.500" width="18" height="13" rx="1.500"/><path d="M7 5.500v13M17 5.500v13M3 10h4M3 14h4M17 10h4M17 14h4"/>'), reglages: svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  carte: svg('<path d="M3.500 6l5.500-2 6 2 5.500-2v14l-5.500 2-6-2-5.500 2zM9 4v14M15 6v14"/>'), croix: svg('<path d="M6 6l12 12M18 6L6 18"/>')
};
const NOMS = { tour: 'Tour', libre: 'Free view', vol: 'Owl fly', poi: 'Places', promo: 'Scenes' };
const GESTES = [['One finger', 'turn around what you are looking at'], ['Two fingers', 'pinch to go closer or back, slide to move sideways'], ['Double tap', 'fly to that spot'], ['Owl fly', 'drag to steer, hold “Faster” to speed up']];
if (matchMedia('(pointer:coarse)').matches) {
  window.__mob = true; document.documentElement.classList.add('mob');
  const quand = (f, n = 0) => { const x = f(); if (x) return Promise.resolve(x); return n > 3000 ? Promise.reject(new Error('mobile')) : new Promise(r => setTimeout(r, 30)).then(() => quand(f, n+1)); };
  const B = document.body, paysage = () => innerHeight <= 500 && innerWidth > innerHeight;
  // ---------- round buttons and panels : one open at a time
  const reg = document.createElement('button'); reg.id = 'mobReg'; reg.type = 'button'; reg.className = 'ui'; reg.innerHTML = IC.reglages; reg.setAttribute('aria-label', 'Season, time of day and weather'); B.append(reg);
  const reglages = v => { B.classList.toggle('reglages', v); reg.classList.toggle('on', v); reg.setAttribute('aria-expanded', v); }, aide = v => { $('aideP').hidden = !v; $('aide').classList.toggle('on', v); }; reglages(false);
  reg.onclick = () => { aide(false); reglages(!B.classList.contains('reglages')); };
  quand(() => $('v_carte')).then(b => { b.innerHTML = `<span class="c">${IC.carte}</span><span class="x">${IC.croix}</span>`; b.setAttribute('aria-label', 'Marauder’s Map'); b.addEventListener('click', () => { reglages(false); aide(false); }); });
  quand(() => $('aideP').querySelector('dl')).then(d => { d.innerHTML = GESTES.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join(''); $('aide').addEventListener('click', () => { reglages(false); $('aide').classList.toggle('on', !$('aideP').hidden); }); });
  quand(() => $('modes').children.length === 5).then(() => { for (const b of $('modes').children) { b.setAttribute('aria-label', b.textContent); b.innerHTML = IC[b.dataset.m]+`<span>${NOMS[b.dataset.m]}</span>`; } $('modes').addEventListener('click', () => { reglages(false); aide(false); }); });
  // phone held sideways : the sheet folds once a scene or a place is chosen, the view stays clear (the mode button opens it again)
  for (const i of ['camListe', 'poi']) $(i).addEventListener('click', e => { if (paysage() && e.target.closest(i === 'poi' ? 'button' : '.vig')) $('vigB').click(); });
  let couche = paysage(); addEventListener('resize', () => { const p = paysage(); if (p && !couche && window.__v?.camF && B.classList.contains('liste')) $('vigB').click(); couche = p; });          // turned sideways on a film view : same thing
  // ---------- gestures on the view
  const doigts = new Map(); let tap = null, dernier = null;
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch' || e.target.id !== 'vue' || !e.isTrusted) return; reglages(false); aide(false); doigts.set(e.pointerId, e); const v = window.__v;
    if (doigts.size === 2 && v?.camF && !B.classList.contains('en-vol')) {          // two fingers on a film view : leave it, and give the controls the first finger too
      const a = doigts.values().next().value; B.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', key: 'Escape', bubbles: true })); v.canvas.dispatchEvent(new PointerEvent('pointerdown', { pointerId: a.pointerId, pointerType: 'touch', button: 0, buttons: 1, clientX: a.clientX, clientY: a.clientY, bubbles: true }));
    }
    tap = doigts.size === 1 ? { x: e.clientX, y: e.clientY, t: e.timeStamp } : null;
  }, true);
  const leve = e => {
    if (!doigts.delete(e.pointerId) || e.type !== 'pointerup' || !tap || B.classList.contains('en-vol')) return;
    const c = { x: e.clientX, y: e.clientY, t: e.timeStamp }, ok = c.t-tap.t < 280 && Math.hypot(c.x-tap.x, c.y-tap.y) < 12; if (!ok) { dernier = null; return; }
    if (dernier && c.t-dernier.t < 380 && Math.hypot(c.x-dernier.x, c.y-dernier.y) < 34) { dernier = null; $('vue').dispatchEvent(new MouseEvent('dblclick', { clientX: c.x, clientY: c.y, bubbles: true })); } else dernier = c;
  };
  addEventListener('pointerup', leve, true); addEventListener('pointercancel', leve, true); addEventListener('blur', () => doigts.clear());
  addEventListener('dblclick', e => { if (e.isTrusted && e.target.id === 'vue') { e.preventDefault(); e.stopImmediatePropagation(); } }, true);          // ours above works the same on every phone
  for (const n of ['gesturestart', 'gesturechange']) addEventListener(n, e => e.preventDefault(), { passive: false });          // Safari : no page zoom
  // ---------- rotation, browser bars : Safari gives the final size late ; a full swipe turns as much sideways as upright
  const vitesse = () => { const c = window.__v?.ctl; if (c) c.rotateSpeed = .55*Math.min(1, innerHeight/700); }, retaille = () => { dispatchEvent(new Event('resize')); vitesse(); };
  addEventListener('orientationchange', () => { for (const t of [120, 400, 900]) setTimeout(retaille, t); }); addEventListener('resize', vitesse); let tv = 0; window.visualViewport?.addEventListener('resize', () => { clearTimeout(tv); tv = setTimeout(retaille, 150); }); quand(() => window.__v?.ctl).then(vitesse);
  // ---------- owl : stick drawn under the finger, button to speed up (same as holding Space)
  const vite = document.createElement('button'), manche = document.createElement('div'); vite.id = 'mobVite'; vite.type = 'button'; vite.className = 'ui'; vite.textContent = 'Faster'; manche.id = 'mobManche'; manche.innerHTML = '<i></i>'; B.append(manche, vite);
  const espace = t => dispatchEvent(new KeyboardEvent(t, { code: 'Space', key: ' ', bubbles: true })), lache = () => { if (vite.classList.contains('on')) { vite.classList.remove('on'); espace('keyup'); } };
  vite.addEventListener('pointerdown', e => { e.preventDefault(); try { vite.setPointerCapture(e.pointerId); } catch {} vite.classList.add('on'); espace('keydown'); }); for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) vite.addEventListener(n, lache); vite.addEventListener('contextmenu', e => e.preventDefault());
  let m = null; const fin = e => { if (m && (!e || e.pointerId === m.id)) { m = null; manche.classList.remove('on'); } };
  document.addEventListener('visibilitychange', () => { lache(); fin(); });
  new MutationObserver(() => { if (!B.classList.contains('en-vol')) { lache(); fin(); } }).observe(B, { attributes: true, attributeFilter: ['class'] });
  // vol_chouette.js stops the pointer events on window during a flight : it calls this instead (type, event, centre of the stick)
  window.__mob = { manche(q, e, d) { if (q === 2) return fin(e); if (!d || d.id !== e.pointerId) return; m = d; const x = e.clientX-d.X, y = e.clientY-d.Y, l = Math.hypot(x, y) || 1, k = Math.min(1, 56/l)*Math.min(1, l/85); manche.style.left = d.X+'px'; manche.style.top = d.Y+'px'; manche.firstChild.style.transform = `translate(${x*k}px,${y*k}px)`; manche.classList.add('on'); } };
}
