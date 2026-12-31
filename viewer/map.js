// Marauder's Map: a plan of the castle seen from above, on parchment, over the scene.
// The plan (carte/plan.svg, <250 KB) is drawn by chateau_3d/outils/carte/plan.py: one command to redo it when the castle changes.
// MODE D'EMPLOI (page principale) :
//   import { Carte } from './carte.js';
//   const carte = new Carte({ vers: (x, y, z, d) => pose(300, 26, d, new THREE.Vector3(x, y, z)), onOuvre: () => fiches.ferme?.(true), onFerme: () => {} });
//   -> adds the "Marauder's Map" button in the "hote" element (bottom centre), otherwise at the end of the #cams menu views. Nothing else exists until the map is opened: no image, no loop, no listener.
//   vers(x, y, z, d): x, y, z in scene units (point to aim at), d = camera distance in meters; the page puts its camera flight there.
//   carte.ouvre(), carte.ferme(), carte.ouverte ; carte.dispose().
// Closing: click the button again, Esc, click outside the parchment, or click on a label (which takes the camera to the place). No cross.
// Mouse: drag, wheel. Fingers: drag, pinch. When closed, the map does not hinder the rotation of the scene (display:none).
const ICI = new URL('.', import.meta.url), el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const NS = 'http://www.w3.org/2000/svg', MAXZ = 6, LEGENDE = 'I solemnly swear that I am up to no good.';
// Labels: card id -> [x offset, y offset in screen pixels, class]. Places without an entry are placed above the point.
const PLACES = {
  great_hall: [-78, 6, ''], entrance_hall: [-72, 42, ''], headmaster: [36, 64, ''], ravenclaw: [58, 34, ''], gryffindor: [-76, -4, ''],
  astronomy: [8, -32, ''], charms: [66, 6, ''], courtyard: [0, -26, ''], topiary: [-74, -10, ''], quidditch: [0, 0, 'grand'], flying: [0, 0, 'grand'],
  hagrid: [-22, -24, ''], lake: [0, 0, 'grand eau'], forest: [0, 0, 'grand bois'], greenhouses: [0, 40, '']
};
// Phone : names in this order of importance ; each one is written only where it hides neither another name nor another place, close to its point. The last ones (DETAIL) wait until the plan is at least LARGE_DETAIL pixels wide on the screen (pinch).
const ORDRE = ['great_hall', 'quidditch', 'gryffindor', 'astronomy', 'ravenclaw', 'forest', 'flying', 'lake', 'hagrid', 'greenhouses', 'owlery', 'courtyard', 'entrance_hall', 'headmaster', 'topiary', 'charms'], DETAIL = new Set(['courtyard', 'entrance_hall', 'headmaster', 'topiary', 'charms']), LARGE_DETAIL = 900;
const GRAND = new Set(['quidditch', 'flying', 'lake', 'forest']);

export class Carte {
  constructor({ vers = null, onOuvre = () => {}, onFerme = () => {}, apres = null, hote = null, texte = "Marauder's Map", aide = '' } = {}) {
    Object.assign(this, { vers, onOuvre, onFerme, ouverte: false, mort: false, pret: null, s: 1, x: 0, y: 0 });
    this.bouton = el('button', '', texte); this.bouton.id = 'v_carte'; this.bouton.type = 'button'; this.bouton.setAttribute('aria-haspopup', 'dialog'); this.bouton.setAttribute('aria-expanded', 'false');
    this.bouton.onclick = () => (this.ouverte ? this.ferme() : this.ouvre());
    if (aide) { this.bouton.title = aide; this.bouton.setAttribute('aria-label', texte); }
    if (hote) { hote.append(this.bouton); return; }          // button placed in the given element (current page: at the bottom, center)
    const vues = [...document.querySelectorAll('#cams > button[id^="v_"]')], ancre = apres || vues[vues.length-1] || document.getElementById('camLibre');
    if (ancre) ancre.after(this.bouton); else document.body.append(this.bouton);
  }
  // ---------- lazy construction, on first opening ----------
  async prepare() {
    if (this.pret) return this.pret;
    return this.pret = (async () => {
      if (!document.querySelector('link[href*="parchment/parchment.css"]')) { const k = el('link'); k.rel = 'stylesheet'; k.href = new URL('parchment/parchment.css', ICI).href; document.head.append(k); }
      if (!document.querySelector('link[href$="carte.css"]')) { const k = el('link'); k.rel = 'stylesheet'; k.href = new URL('map.css?v=cbcc90791d', ICI).href; document.head.append(k); }
      const [P, F] = await Promise.all([fetch(new URL('map/plan.json', ICI)).then(r => r.json()), fetch(new URL('map_places.json', ICI)).then(r => r.json()).catch(() => ({ lieux: [] }))]);
      this.P = P; this.AR = P.largeur/P.hauteur;
      const R = this.racine = el('div'); R.id = 'carte'; R.hidden = true; R.setAttribute('role', 'dialog'); R.setAttribute('aria-label', "Marauder's Map"); R.setAttribute('aria-modal', 'true');
      const pc = this.pc = el('div', 'cpc parchemin'), vue = this.vue = el('div', 'cvue'), toile = this.toile = el('div', 'ctoile');
      const img = this.img = el('img'); img.alt = 'Map of the castle and its grounds, seen from above'; img.decoding = 'async'; img.draggable = false;
      const cv = this.cv = el('canvas', 'cpas'); cv.setAttribute('aria-hidden', 'true');
      toile.append(img, cv); vue.append(toile); pc.append(vue); R.append(pc); document.body.append(R);
      this.etiquettes(F.lieux || [], P.lieux_extra || []); this.decor(); this.pistes = (P.pistes || []).map(p => this.piste(p.pts));
      this.ecrit = el('div', 'cecrit'); this.ecrit.setAttribute('aria-hidden', 'true'); this.ecrit.append(...[...LEGENDE].map(c => el('span', '', c))); pc.append(this.ecrit);
      this.ecoute(); img.src = new URL('map/plan.svg?v=2faeb6960a', ICI).href;
    })();
  }
  piste(pts) { const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i-1]+Math.hypot(pts[i][0]-pts[i-1][0], pts[i][1]-pts[i-1][1])); return { pts, L, long: L[L.length-1] }; }
  etiquettes(lieux, extra) {
    const P = this.P, K = 293, L = [];
    for (const l of lieux) if (l.actif !== false && l.ancre) { const b = l.boite, d = b ? Math.hypot(b[1][0]-b[0][0], b[1][2]-b[0][2])*K : 40; L.push({ id: l.id, nom: l.nom, a: l.ancre, d: Math.min(260, Math.max(48, d*1.5)) }); }
    for (const l of extra) L.push({ id: l.id, nom: l.nom, a: l.ancre, d: l.dist });
    this.lieux = L; this.et = [];
    for (const l of L) {
      const [dx, dy, c] = PLACES[l.id] || [0, -22, GRAND.has(l.id) ? 'grand' : ''], u = (l.a[0]-P.x0)/(P.x1-P.x0), v = (l.a[2]-P.z0)/(P.z1-P.z0);
      if (u < 0 || u > 1 || v < 0 || v > 1) continue;
      const e = el('div', 'cet '+c); e.style.left = u*100+'%'; e.style.top = v*100+'%';
      if (!c.includes('grand')) { const s = document.createElementNS(NS, 'svg'), ln = document.createElementNS(NS, 'line'); ln.setAttribute('x2', dx*.82); ln.setAttribute('y2', dy*.82); s.append(ln); e.append(s, el('i')); }
      const b = el('button', '', l.nom); b.type = 'button'; b.style.left = dx+'px'; b.style.top = dy+'px'; this.et.push({ id: l.id, e, b, ln: e.querySelector('line'), dx, dy, u, v, grand: c.includes('grand') }); b.onclick = ev => { if (this.dep > 5) { ev.preventDefault(); return; } this.va(l); }; e.append(b); this.toile.append(e);
    }
  }
  decor() {          // compass rose and scale (100 m), drawn in the plan: they follow the zoom
    const P = this.P, rose = el('div', 'crose'), s = P.metres_par_unite;
    rose.style.cssText = 'left:3%;bottom:3%;width:8.2%';
    rose.innerHTML = `<svg viewBox="-50 -62 100 118" aria-hidden="true"><g fill="none" stroke="#4b3320" stroke-linejoin="round"><circle r="23" stroke-width="1"/><circle r="27.5" stroke-width=".6"/>
      <path d="M0-46L5-5 46 0 5 5 0 46-5 5-46 0-5-5z" fill="#d9c79a" fill-opacity=".55" stroke-width="1.1"/><path d="M0-46L5-5 0 0z M46 0L5 5 0 0z M0 46L-5 5 0 0z M-46 0L-5-5 0 0z" fill="#4b3320" fill-opacity=".8" stroke="none"/>
      <path d="M0-34L16-16 34 0 16 16 0 34-16 16-34 0-16-16z" stroke-width=".7" stroke-opacity=".7"/></g>
      <text y="-51" text-anchor="middle" font-family="Cinzel,serif" font-weight="700" font-size="15" fill="#3b2a1a">N</text></svg>`;
    const ech = el('div', 'cech'), px = 100/(s*P.largeur)*100; ech.style.cssText = `right:4.5%;bottom:3.2%;width:${px}%`; ech.innerHTML = '<b></b>100 m'; this.toile.append(rose, ech);
  }
  // ---------- ouverture, fermeture ----------
  async ouvre() {
    if (this.ouverte || this.mort) return; this.ouverte = true; document.body.classList.add('carte-ouverte'); this.bouton.classList.add('on'); this.bouton.setAttribute('aria-expanded', 'true'); this.onOuvre();
    try { await this.prepare(); } catch (e) { console.warn('carte', e); this.ouverte = false; document.body.classList.remove('carte-ouverte'); this.bouton.classList.remove('on'); this.bouton.setAttribute('aria-expanded', 'false'); return; }
    if (!this.ouverte) return;
    const R = this.racine; R.hidden = false; this.vers0 = document.activeElement; this.mise(true); void R.offsetWidth; R.classList.add('vue');
    addEventListener('keydown', this.touche = e => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); this.ferme(); } }, true);
    addEventListener('resize', this.redim = () => this.mise(false)); this.ecriture(); this.anime();
    this.pc.tabIndex = -1; this.pc.focus({ preventScroll: true });
  }
  ferme() {
    if (!this.ouverte) return; this.ouverte = false; document.body.classList.remove('carte-ouverte'); this.bouton.classList.remove('on'); this.bouton.setAttribute('aria-expanded', 'false');
    removeEventListener('keydown', this.touche, true); removeEventListener('resize', this.redim); cancelAnimationFrame(this.raf); this.raf = 0; clearTimeout(this.tf); this.tec?.forEach(clearTimeout);
    const R = this.racine; if (!R) return; R.classList.remove('vue'); this.tf = setTimeout(() => { if (!this.ouverte) R.hidden = true; }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 240);
    if (this.vers0?.isConnected && this.vers0 !== document.body) this.vers0.focus?.({ preventScroll: true }); this.onFerme();
  }
  va(l) { this.ferme(); this.vers?.(l.a[0], l.a[1], l.a[2], l.d); }
  dispose() { this.ferme(); this.mort = true; this.racine?.remove(); this.bouton.remove(); }
  // ---------- layout: parchment at window size, plan contained within ----------
  mise(init) {
    const vw = innerWidth, vh = innerHeight, mob = vw <= 700 || (matchMedia('(pointer:coarse)').matches && vh <= 520), AR = this.AR, pc = this.pc.style, vu = this.vue.style;
    let pw, ph, p;
    if (mob) { pw = vw; ph = vh; p = 12; } else { p = Math.round(Math.min(vw, vh)*.05)+6; const mh = Math.min(vh*.94-2*p, (vw*.96-2*p)/AR); ph = mh+2*p; pw = mh*AR+2*p; }
    pc.width = pw+'px'; pc.height = ph+'px'; pc.borderRadius = mob ? '0' : ''; Object.assign(vu, { left: p+'px', top: p+'px', width: pw-2*p+'px', height: ph-2*p+'px' });
    this.mob = mob; this.vw = pw-2*p; this.vh = ph-2*p; const tw = this.tw = Math.min(this.vw, this.vh*AR), th = this.th = tw/AR; Object.assign(this.toile.style, { width: tw+'px', height: th+'px' });
    if (init) { this.s = mob ? Math.min(1.7, Math.max(1, this.vh/th)) : 1; this.centre(.5, .55); } else this.cadre(); this.pose(); if (document.fonts?.ready) document.fonts.ready.then(() => this.evite());
    const k = Math.min(2, devicePixelRatio || 1); if (this.cv.width !== Math.round(tw*k)) { this.cv.width = Math.round(tw*k); this.cv.height = Math.round(th*k); }
  }
  centre(u, v) { this.x = this.vw/2-u*this.tw*this.s; this.y = this.vh/2-v*this.th*this.s; this.cadre(); }
  cadre() { const a = this.tw*this.s, b = this.th*this.s; this.x = a <= this.vw ? (this.vw-a)/2 : Math.min(0, Math.max(this.vw-a, this.x)); this.y = b <= this.vh ? (this.vh-b)/2 : Math.min(0, Math.max(this.vh-b, this.y)); }
  pose() { const t = this.toile.style; t.transform = `translate(${this.x}px,${this.y}px) scale(${this.s})`; t.setProperty('--z', this.s); this.evite(); }
  // labels: constant size on screen, so they overlap when the plan is small. Greedy pass: the large ones first (fixed), then each label keeps its place
  // of origin if it is free, otherwise takes the nearest free place around its point (the leader line follows). Redone at each zoom or move, at most once per frame.
  evite() {
    if (!this.et || this.ev) return; this.ev = requestAnimationFrame(() => {
      this.ev = 0; if (!this.ouverte) return; const T = this.toile, k = this.s, X = this.x, Y = this.y, W = this.tw, H = this.th, vw = this.vw, vh = this.vh, pris = [], pad = 4;
      const libre = (x, y, w, h) => x-w/2 > -2 && x+w/2 < vw+2 && y-h/2 > -2 && y+h/2 < vh+2 && pris.every(q => Math.abs(q[0]-x) > (q[2]+w)/2+pad || Math.abs(q[1]-y) > (q[3]+h)/2+pad);
      if (this.mob) return this.eviteMob(); for (const t of this.et) t.e.classList.remove('tu');
      const ordre = [...this.et].sort((a, b) => b.grand - a.grand);
      for (const t of ordre) {
        const ax = X+t.u*W*k, ay = Y+t.v*H*k, w = t.b.offsetWidth || 80, h = t.b.offsetHeight || 20; let dx = t.dx, dy = t.dy;
        if (!t.grand && !libre(ax+dx, ay+dy, w, h)) {
          let meilleur = null; for (const r of [1, 1.5, 2, 2.6, 3.3]) { for (let a = 0; a < 12; a++) { const an = (a*30+ (t.dy < 0 ? 270 : 90) - 90)*Math.PI/180, x = Math.cos(an)*(w/2+10)*r, y = Math.sin(an)*(h+8)*r; if (libre(ax+x, ay+y, w, h)) { meilleur = [x, y]; break; } } if (meilleur) break; }
          if (meilleur) [dx, dy] = meilleur;
        }
        t.b.style.left = dx+'px'; t.b.style.top = dy+'px'; if (t.ln) { const f = dx === t.dx && dy === t.dy ? .82 : .9; t.ln.setAttribute('x2', dx*f); t.ln.setAttribute('y2', dy*f); }
        pris.push([ax+dx, ay+dy, w, h]);
      }
    });
  }
  eviteMob() {
    const k = this.s, X = this.x, Y = this.y, W = this.tw, H = this.th, vw = this.vw, vh = this.vh, bord = 16, pad = 5, pris = [], V = this.vue.getBoundingClientRect(), rang = t => { const i = ORDRE.indexOf(t.id); return i < 0 ? 99 : i; };
    for (const q of [this.bouton, document.getElementById('fermeCarte')]) { const r = q?.getBoundingClientRect(); if (r?.width) pris.push([r.left+r.width/2-V.left, r.top+r.height/2-V.top, r.width, r.height]); }
    const L = this.et.map(t => ({ t, ax: X+t.u*W*k, ay: Y+t.v*H*k, w: t.b.offsetWidth || 80, h: t.b.offsetHeight || 20 })).sort((a, b) => rang(a.t)-rang(b.t)), pts = L.filter(q => !q.t.grand && !(DETAIL.has(q.t.id) && W*k < LARGE_DETAIL));
    for (const q of L) {
      const { t, ax, ay, w, h } = q, dedans = ax > 0 && ax < vw && ay > 0 && ay < vh; let pose = null;
      const libre = (dx, dy) => { const x = ax+dx, y = ay+dy; return x-w/2 > bord && x+w/2 < vw-bord && y-h/2 > bord && y+h/2 < vh-bord && pris.every(p => Math.abs(p[0]-x) > (p[2]+w)/2+pad || Math.abs(p[1]-y) > (p[3]+h)/2+pad) && pts.every(p => p === q || Math.abs(p.ax-x) > w/2+5 || Math.abs(p.ay-y) > h/2+3); };
      if (t.grand) {          // written over its place ; pushed in from the edge when the place itself is on the screen
        const dx = Math.min(vw-bord-1-w/2, Math.max(bord+1+w/2, ax))-ax, dy = Math.min(vh-bord-1-h/2, Math.max(bord+1+h/2, ay))-ay; if (Math.abs(dx) < w/2+20 && Math.abs(dy) < h) for (const v of [0, -1, 1, -2, 2]) if (libre(dx, dy+v*(h+2))) { pose = [dx, dy+v*(h+2)]; break; }
      } else if (dedans && !(DETAIL.has(t.id) && W*k < LARGE_DETAIL)) {
        const a0 = Math.atan2(t.dy, t.dx), C = []; if (t.la) C.push(t.la);          // keeps its side while the plan slides
        for (const r of [1, 1.6, 2.3]) for (let a = 0; a < 16; a++) { const an = a0+(a % 2 ? 1 : -1)*Math.ceil(a/2)*Math.PI/8; C.push([Math.cos(an)*(w/2+9), Math.sin(an)*(h/2+8)*r]); }
        for (const c of C) if (Math.hypot(Math.max(0, Math.abs(c[0])-w/2), c[1]) > 6 && libre(...c)) { pose = c; break; }
      }
      t.la = t.grand ? null : pose; t.e.classList.toggle('tu', !pose); if (!pose) continue;
      const [dx, dy] = pose; t.b.style.left = dx+'px'; t.b.style.top = dy+'px'; pris.push([ax+dx, ay+dy, w, h]);
      if (t.ln) { t.ln.setAttribute('x2', Math.max(-1, Math.min(1, dx/(w/2+9)))*Math.max(0, Math.abs(dx)-w/2)); t.ln.setAttribute('y2', dy-Math.sign(dy)*Math.min(Math.abs(dy), h/2-4)); }
    }
  }
  zoom(f, cx, cy) { const s = Math.min(MAXZ, Math.max(1, this.s*f)), r = s/this.s; this.x = cx-(cx-this.x)*r; this.y = cy-(cy-this.y)*r; this.s = s; this.cadre(); this.pose(); }
  // ---------- gestes : glisser, molette, pincer ----------
  ecoute() {
    const V = this.vue, ptr = new Map(); let pinch = null; this.dep = 0;
    const loc = e => { const r = V.getBoundingClientRect(); return [e.clientX-r.left, e.clientY-r.top]; };
    V.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse' && e.button !== 0) return; ptr.set(e.pointerId, loc(e)); if (ptr.size === 1) this.dep = 0; if (ptr.size === 2) { const [a, b] = [...ptr.values()]; pinch = { d: Math.hypot(a[0]-b[0], a[1]-b[1]) || 1 }; this.dep = 99; } });
    V.addEventListener('pointermove', e => {
      if (!ptr.has(e.pointerId)) return; const q = loc(e), o = ptr.get(e.pointerId); ptr.set(e.pointerId, q);
      if (ptr.size >= 2 && pinch) { const [a, b] = [...ptr.values()], d = Math.hypot(a[0]-b[0], a[1]-b[1]) || 1, m = [(a[0]+b[0])/2, (a[1]+b[1])/2]; const ant = m; this.zoom(d/pinch.d, m[0], m[1]); pinch.d = d; this.x += (q[0]-o[0])/2; this.y += (q[1]-o[1])/2; this.cadre(); this.pose(); return; }
      this.dep += Math.hypot(q[0]-o[0], q[1]-o[1]); if (this.dep < 6) return;
      if (!V.hasPointerCapture(e.pointerId)) { try { V.setPointerCapture(e.pointerId); } catch {} V.classList.add('tire'); }
      this.x += q[0]-o[0]; this.y += q[1]-o[1]; this.cadre(); this.pose();
    });
    const fin = e => { ptr.delete(e.pointerId); if (ptr.size < 2) pinch = null; if (!ptr.size) { V.classList.remove('tire'); setTimeout(() => { this.dep = 0; }, 0); } };
    V.addEventListener('pointerup', fin); V.addEventListener('pointercancel', fin);
    V.addEventListener('wheel', e => { e.preventDefault(); const [cx, cy] = loc(e); this.zoom(Math.exp(-Math.max(-120, Math.min(120, e.deltaY))*(e.ctrlKey ? .01 : .0018)), cx, cy); }, { passive: false });
    this.racine.addEventListener('pointerdown', e => { this.dehors = e.target === this.racine; });
    this.racine.addEventListener('click', e => { if (this.dehors && e.target === this.racine) this.ferme(); this.dehors = false; });
  }
  // ---------- the sentence that writes itself, then fades ----------
  ecriture() {
    const E = this.ecrit, S = [...E.children]; E.classList.remove('fond'); S.forEach(s => s.classList.remove('o')); this.tec = [];
    const calme = matchMedia('(prefers-reduced-motion: reduce)').matches;
    S.forEach((s, i) => this.tec.push(setTimeout(() => s.classList.add('o'), calme ? 0 : 350+i*42)));
    this.tec.push(setTimeout(() => E.classList.add('fond'), calme ? 2200 : 350+S.length*42+1500));
  }
  // ---------- footprints: walkers follow the real student paths (records in etudiants/trajets.bin) ----------
  anime() {
    const cv = this.cv, g = cv.getContext('2d'), P = this.pistes, W = this.P.largeur, calme = matchMedia('(prefers-reduced-motion: reduce)').matches; if (!P.length) return;
    if (!this.march) this.march = P.length ? Array.from({ length: Math.min(14, P.length) }, (_, i) => { const p = P[(i*7+3) % P.length]; return { p, sens: Math.random() < .5 ? 1 : -1, s: Math.random()*p.long, v: 15+Math.random()*7, cote: i & 1, prochain: 0, pas: [] }; }) : [];
    let t0 = performance.now(), dernier = t0;
    const empreinte = (x, y, a, al) => { const k = cv.width/W; g.save(); g.translate(x*k, y*k); g.rotate(a); g.fillStyle = `rgba(59,42,26,${al})`; g.beginPath(); g.ellipse(0, -3.2*k*1.1, 2.1*k*1.1, 3.4*k*1.1, 0, 0, 7); g.fill(); g.beginPath(); g.ellipse(0, 2.1*k*1.1, 1.5*k*1.1, 1.7*k*1.1, 0, 0, 7); g.fill(); g.restore(); };
    const place = (p, s) => { const L = p.L; let i = 1; while (i < L.length-1 && L[i] < s) i++; const f = (s-L[i-1])/((L[i]-L[i-1]) || 1), a = p.pts[i-1], b = p.pts[i]; return [a[0]+(b[0]-a[0])*f, a[1]+(b[1]-a[1])*f, Math.atan2(b[0]-a[0], -(b[1]-a[1]))]; };
    const VIE = 9000, dessine = now => {
      if (!this.ouverte) return; const dt = Math.min(.1, (now-dernier)/1000); dernier = now; g.clearRect(0, 0, cv.width, cv.height);
      for (const m of this.march) {
        if (!calme) { m.s += m.sens*m.v*dt; if (m.s > m.p.long) { m.s = m.p.long; m.sens = -1; } if (m.s < 0) { m.s = 0; m.sens = 1; } }
        if (Math.abs(m.s-m.prochain) >= 11 || !m.pas.length && !calme) { m.prochain = m.s; const [x, y, a] = place(m.p, m.s), ang = m.sens > 0 ? a : a+Math.PI; m.cote ^= 1; const c = (m.cote ? 1 : -1)*2.4; m.pas.push([x+Math.cos(ang)*c, y+Math.sin(ang)*c, ang, now]); }
        while (m.pas.length && now-m.pas[0][3] > VIE) m.pas.shift();
        for (const q of m.pas) { const age = (now-q[3])/VIE; empreinte(q[0], q[1], q[2], Math.max(0, .62*(1-age)*(1-age)*(age < .04 ? age/.04 : 1))); }
      }
      if (!calme) this.raf = requestAnimationFrame(dessine);
    };
    if (calme) { for (const m of this.march) { for (let k = 0; k < 7; k++) { const s = (m.s+k*8) % m.p.long, [x, y, a] = place(m.p, s); m.pas.push([x+Math.cos(a)*(k & 1 ? 2.4 : -2.4), y+Math.sin(a)*(k & 1 ? 2.4 : -2.4), a, t0-k*800]); } } dessine(t0); return; }
    this.raf = requestAnimationFrame(dessine);
  }
}
