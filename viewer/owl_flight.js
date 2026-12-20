// "Fly": you become an owl, wherever you are. It always moves forward; arrows, ZQSD or WASD to turn, dive (up) or pitch up (down); Space, tapped again and again, to flap its wings: each flap gives momentum, which gradually fades back to gliding; Escape to exit; on touch, drag to steer and tap to flap. It passes through nothing (vol/physique.js), and the screen stays bare.
// Interface: const v = new VolChouette({ scene, camera, dom, hauteur, arbres, reveil, fin }); await v.prepare() (optional, for example on hovering the button); v.entre(cible); v.sort(); v.maj(dt) every frame while v.actif; v.oublie() when the terrain changes; v.libere().
//   hauteur(x, z): terrain relief, in castle units; rendu: the WebGLRenderer (optional, prepares the shader ahead of time); arbres: the object returned by plante(), or a function that returns it; reveil(): called when a frame is needed; fin(cible): the camera is back, normal controls resume; cible: point looked at before the entry.
// During the flight, the caller must neither call OrbitControls.update() nor move the camera. Keys, mouse and fingers are taken before all the other listeners of the page.
import { THREE, M, U } from './common.js';
import { Espace, Vol, Suiveuse, K, CENTRE, BORD, FOND, PLAFOND } from './flight/physics.js';
import { Oiseau } from './flight/bird.js';
const va = (x, a, b) => Math.min(b, Math.max(a, x)), liss = x => (x = va(x, 0, 1), x*x*x*(x*(6*x-15)+10)), ICI = new URL('.', import.meta.url), souffle = () => new Promise(r => setTimeout(r, 0));
// up = dive, down = pull up, like a joystick; letters read as written: ZQSD on a French keyboard, WASD elsewhere
const TOUCHES = { ArrowLeft: 'g', ArrowRight: 'd', ArrowUp: 'b', ArrowDown: 'h', KeyA: 'g', KeyD: 'd', KeyW: 'b', KeyS: 'h', Space: 'e' }, LETTRES = { q: 'g', a: 'g', d: 'd', z: 'b', w: 'b', s: 'h' };
const TEXTE = { clavier: 'Arrow keys to steer · Tap Space repeatedly to flap and speed up · Esc to leave', doigt: 'Drag to steer · Tap repeatedly to flap and speed up', sortir: 'Leave' };
const UI = '#volSort,.ui,#aideP,#aide,#toast';          // the interface stays visible and clickable during the flight; its clicks do not flap the wings
const STYLE = `body.en-vol #nom{opacity:0!important;pointer-events:none!important}body .ui,#titre{transition:opacity .5s}body.en-vol canvas{touch-action:none;cursor:none}
#volAide{position:fixed;left:50%;bottom:74px;transform:translateX(-50%);color:#fdfcf9;font:15px/1.4 -apple-system,"Segoe UI",system-ui,sans-serif;text-shadow:0 1px 3px rgba(20,18,16,.75),0 0 14px rgba(20,18,16,.45);white-space:nowrap;opacity:0;transition:opacity .9s;pointer-events:none;z-index:3}#volAide.on{opacity:1}
#volVoile{position:fixed;inset:0;pointer-events:none;opacity:0;z-index:2}
#volSort{position:fixed;right:14px;top:84px;min-width:44px;min-height:44px;padding:0 14px;color:#f5e8cd;background:rgba(28,26,24,.55);border:0;border-radius:4px;font:14px/1 -apple-system,"Segoe UI",system-ui,sans-serif;z-index:3}`;
export class VolChouette {
  constructor({ scene, camera, dom, hauteur, arbres = null, rendu = null, reveil = () => {}, fin = () => {}, obstacles = new URL('flight/obstacles.bin', ICI).href }) {
    Object.assign(this, { scene, cam: camera, dom, hauteur, arbres, rendu, reveil, finir: fin, url: obstacles, actif: false, etat: 'repos', esp: new Set(), doigt: null, doigts: new Map(), ms: 0 }); this.calme = matchMedia('(prefers-reduced-motion: reduce)');
    if (!document.getElementById('volStyle')) { const s = document.createElement('style'); s.id = 'volStyle'; s.textContent = STYLE; document.head.append(s); } const a = this.aide = document.createElement('div'); a.id = 'volAide'; a.setAttribute('role', 'status'); const w = this.voileB = document.createElement('div'); w.id = 'volVoile'; document.body.append(a, w);
    this.ecoute = [['keydown', e => this.clavier(e, true)], ['keyup', e => this.clavier(e, false)], ['blur', () => this.lache()], ['pointerdown', e => this.pointe(e, 0)], ['pointermove', e => this.pointe(e, 1)], ['pointerup', e => this.pointe(e, 2)], ['pointercancel', e => this.pointe(e, 2)], ...['wheel', 'click', 'dblclick', 'contextmenu', 'touchmove'].map(n => [n, e => { if (this.actif && !e.target?.closest?.(UI)) { e.preventDefault(); e.stopImmediatePropagation(); } }])];
    for (const [n, f] of this.ecoute) addEventListener(n, f, { capture: true, passive: false });
  }
  // obstacle grid, terrain, treetops and model: only once, at the first entry
  prepare() { return this.pret ??= (async () => {
    const r = await fetch(this.url); if (!r.ok) throw new Error(`${this.url} : ${r.status}`); const z = typeof DecompressionStream !== 'undefined' ? new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()) : (await import('./lib/addons/libs/fflate.module.js')).unzlibSync(new Uint8Array(await r.arrayBuffer()));
    const E = new Espace(z); await souffle(); await E.sol(this.hauteur, this.cimes(), souffle); this.E = E; this.vol ??= new Vol(E); this.vol.E = E; this.vol.arches = await this.portes(); this.suit ??= new Suiveuse(E); this.suit.E = E; if (!this.oiseau) { this.oiseau = new Oiseau(); this.scene.add(this.oiseau.o); const o = this.oiseau.o; o.visible = true; await this.rendu?.compileAsync?.(o, this.cam, this.scene).catch(() => {}); o.visible = false; } return this;          // shader ready before the first frame: no hitch
  })().catch(e => { this.pret = null; throw e; }); }
  // openings the owl is steered through when aimed at them (vol/arches.json, made by vol/arches.py); none if the file is missing
  async portes() { try { const r = await fetch(new URL('flight/arches.json', ICI).href); return r.ok ? (await r.json()).filter(a => a.but).map(a => ({ c: a.but, u: a.axe, h: a.demi, l0: a.l0, l1: a.l1, y0: a.y0, y1: a.y1 })) : []; } catch { return []; } }
  // trees actually displayed, with their displayed size
  *cimes() { const A = typeof this.arbres === 'function' ? this.arbres() : this.arbres; for (const o of A?.V_ ?? []) { const g = o.geometry.attributes, P = g.aP.array, R = g.aR.array, I = g.aI.array; for (let i = 0; i < o.userData.n; i++) yield [P[4*i], P[4*i+1], P[4*i+2], P[4*i+3]*1.12, R[4*i]*1.1, I[4*i+2]]; } }
  oublie() { if (!this.actif) this.pret = null; }
  // the owl appears where you are, slightly in front and below, turned like the camera; if the spot is taken, the nearest free spot, without changing heading
  async entre(cible = null) {
    if (this.actif || this.attend) return; this.attend = true; try { await this.prepare(); } finally { this.attend = false; } const { cam, vol, suit, E } = this; document.activeElement?.blur?.(); this.lache(); this.doux = this.calme.matches;
    this.avant = { p: cam.position.clone(), q: cam.quaternion.clone(), up: cam.up.clone(), fov: cam.fov, near: cam.near, c: cible?.clone() ?? cam.getWorldDirection(new THREE.Vector3()).multiplyScalar(.3).add(cam.position) };
    const d = cam.getWorldDirection(new THREE.Vector3()), l = Math.atan2(d.x, d.z), P = cam.position.clone().multiplyScalar(K), f = [Math.sin(l), 0, Math.cos(l)]; let o = [P.x+f[0]*suit.recul, P.y-suit.haut, P.z+f[2]*suit.recul];
    const dx = o[0]-CENTRE[0], dz = o[2]-CENTRE[1], r = Math.hypot(dx, dz), R = BORD-FOND-20; if (r > R) { o[0] = CENTRE[0]+dx*R/r; o[2] = CENTRE[1]+dz*R/r; } o[1] = Math.min(o[1], PLAFOND-8); o = this.libre(o); this.ecart = Math.hypot(o[0]-P.x-f[0]*suit.recul, o[1]-P.y+suit.haut, o[2]-P.z-f[2]*suit.recul);
    vol.place(o[0], o[1], o[2], l); vol.battre = true; suit.pose(vol); this.D = this.doux ? .5 : va(.8+this.ecart/120, .8, 2); this.L0 = this.avant.c.clone().multiplyScalar(K);
    this.oiseau.repos(); this.oiseau.u.uFondu.value = 0; this.oiseau.o.visible = true; this.oiseau.maj(vol, 0, 0, this.doux); this.actif = true; this.etat = 'entre'; this.t = 0; this.vole = 0; document.body.classList.add('en-vol');
    const tactile = matchMedia('(pointer: coarse)').matches; this.aide.textContent = tactile ? TEXTE.doigt : TEXTE.clavier; this.fAide = setTimeout(() => this.aide.classList.add('on'), 700); if (tactile) { const b = this.bouton = document.createElement('button'); b.id = 'volSort'; b.textContent = TEXTE.sortir; b.onclick = () => this.sort(); document.body.append(b); } this.reveil();
  }
  libre(o) { const E = this.E, ok = (x, y, z) => E.libre(x, y, z) > .4 && E.libre(x, y-1.2, z) > 0; if (ok(...o)) return o; for (let r = .5; r < 60; r += .5) { const n = Math.ceil(r*5); let m = null, b = 1e9; for (let i = 0; i < n; i++) for (const u of [-.8, -.4, 0, .4, .8]) { const a = i/n*6.2832, c = Math.sqrt(1-u*u), q = [o[0]+Math.cos(a)*c*r, o[1]+u*r, o[2]+Math.sin(a)*c*r], s = -u*.3; if (ok(...q) && s < b) { b = s; m = q; } } if (m) return m; } return [o[0], E.h(o[0], o[2])+6, o[2]]; }
  sort() { if (!this.actif || this.etat === 'sort') return; const { cam } = this; this.etat = 'sort'; this.t = 0; this.lache(); this.efface(); this.dep2 = { p: cam.position.clone().multiplyScalar(K), q: cam.quaternion.clone(), fov: cam.fov }; const A = this.dep2.p, B = this.avant.p.clone().multiplyScalar(K), P = new THREE.Vector3(), t = new THREE.Vector3(B.z-A.z, 0, A.x-B.x).normalize(); this.Ds = this.doux ? .9 : va(1.5+A.distanceTo(B)/300, 1.6, 2.6); let m = null, b = -1e9; for (const h of [3, 12, 28, 60, 100]) for (const l of [0, 25, -25, 60, -60]) { const p1 = A.clone().lerp(B, .25).addScaledVector(t, l), p2 = A.clone().lerp(B, .7).addScaledVector(t, l*.6); p1.y = Math.max(A.y, p1.y)+h; p2.y += h*.6; let d = 9; for (let i = 1; i < 56; i++) { this.bez(A, p1, p2, B, i/60, P); d = Math.min(d, this.E.libre(P.x, P.y, P.z, .6, .2)+(i < 4 ? 1 : 0)); } const s = Math.min(d, 1.5)*60-h*.35-Math.abs(l)*.3; if (s > b) { b = s; m = { p1, p2, d }; } } Object.assign(this.dep2, m); this.reveil(); }
  bez(a, b, c, d, t, o) { const s = 1-t; return o.set(0, 0, 0).addScaledVector(a, s*s*s).addScaledVector(b, 3*s*s*t).addScaledVector(c, 3*s*t*t).addScaledVector(d, t*t*t); }
  efface() { clearTimeout(this.fAide); this.aide.classList.remove('on'); this.bouton?.remove(); this.bouton = null; this.voileB.style.opacity = 0; }
  termine() { const { cam, avant: a } = this; cam.position.copy(a.p); cam.quaternion.copy(a.q); cam.up.copy(a.up); cam.fov = a.fov; cam.near = a.near; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.voile(1); this.oiseau.o.visible = false; this.actif = false; this.etat = 'repos'; document.body.classList.remove('en-vol'); this.finir(a.c.clone()); this.reveil(); }
  voile(x) { this.dom.style.opacity = x >= 1 ? '' : x.toFixed(3); }          // reduced motion: fade instead of the large movement
  champ() { return this.cam.aspect < .8 ? 62 : 50; }
  // world limit: a sky-coloured veil that gently thickens
  brume(b) { const w = this.voileB; if (b < .01) { if (w.style.opacity !== '0') w.style.opacity = 0; return; } const h = U.uHorizon.value, m = Math.max(1, h.x, h.y, h.z), c = [h.x, h.y, h.z].map(x => Math.round(255*Math.pow(va(x/m, 0, 1), 1/2.2))); w.style.background = `rgb(${c})`; w.style.opacity = (.55*b*b).toFixed(3); }
  maj(dt) {
    if (!this.actif) return; const js = performance.now(), { cam, vol, suit, oiseau } = this; dt = Math.min(dt, .1); this.t += dt; const g = this.esp, d = this.doigt; let ix = g.has('d')-g.has('g'), iy = g.has('h')-g.has('b'); const coups = this.coups || 0; this.coups = 0; if (d?.actif) { ix = d.x; iy = d.y; }
    const regarde = (p, c, r = 0) => { cam.up.set(0, 1, 0); cam.position.set(p[0]*M, p[1]*M, p[2]*M); cam.lookAt(c[0]*M, c[1]*M, c[2]*M); if (r) cam.rotateZ(r); };
    if (this.etat !== 'sort') {
      vol.battre = this.etat === 'entre' && this.t < 1; vol.pas(dt, ix, iy, coups); suit.maj(vol, dt, this.doux); oiseau.maj(vol, dt, 0, this.doux); cam.fov = this.champ(); this.brume(vol.bord);
      if (this.etat === 'entre') { const k = liss(this.t/this.D); oiseau.u.uFondu.value = Math.min(1, this.t/.4); const A = this.avant.p.clone().multiplyScalar(K), P = A.lerp(new THREE.Vector3(...suit.p), k), C = this.L0.clone().lerp(new THREE.Vector3(...suit.c), liss(this.t/this.D*1.15)); regarde(P.toArray(), C.toArray(), suit.rou*k); cam.fov = this.avant.fov+(this.champ()-this.avant.fov)*k; if (this.t >= this.D) this.etat = 'vol'; }
      else regarde(suit.p, suit.c, suit.rou);
      if (ix || iy || coups || vol.aBattre > 0) { this.vole += dt; if (this.vole > .5) this.aide.classList.remove('on'), clearTimeout(this.fAide); }
    } else {
      vol.battre = false; vol.pas(dt, 0, 0, false); oiseau.maj(vol, dt, 0, this.doux); const D = this.dep2, f = this.t/this.Ds, k = liss(f); oiseau.u.uFondu.value = Math.max(0, 1-f*1.6); if (this.doux) { this.voile(Math.abs(2*f-1)); if (f >= .5) { cam.position.copy(this.avant.p); cam.quaternion.copy(this.avant.q); cam.fov = this.avant.fov; } }
      else { this.bez(D.p, D.p1, D.p2, this.avant.p.clone().multiplyScalar(K), k, cam.position).multiplyScalar(M); cam.quaternion.slerpQuaternions(D.q, this.avant.q, liss(f*1.05)); cam.fov = D.fov+(this.avant.fov-D.fov)*k; }
      if (f >= 1) { this.ms = performance.now()-js; return this.termine(); }
    }
    cam.near = .0006; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); this.ms = performance.now()-js; this.reveil();
  }
  lache() { this.tenues?.clear(); this.esp = new Set(); this.doigt = null; this.doigts.clear(); this.coups = 0; }
  clavier(e, bas) { if (!this.actif) return; if (e.metaKey || e.ctrlKey || e.altKey || /^F\d/.test(e.key) || e.key === 'Tab') { if (e.metaKey || e.ctrlKey) this.lache(); return; } e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape' || e.key === 'Escape') { if (bas && !e.repeat) this.sort(); return; } const t = LETTRES[e.key?.toLowerCase()] ?? TOUCHES[e.code] ?? (e.key === ' ' ? 'e' : null); if (!t) return; if (t === 'e') { if (bas && !e.repeat) this.coups = (this.coups || 0)+1; return; } const k = e.code || e.key; this.tenues ??= new Map(); if (bas) this.tenues.set(k, t); else this.tenues.delete(k); this.esp = new Set(this.tenues.values()); }
  // the finger placed serves as the centre: dragging steers (upwards: dive); a short touch: a wing beat (tapping fast speeds up)
  pointe(e, q) {
    if (!this.actif || e.target?.closest?.(UI)) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.pointerType === 'mouse' && !(e.buttons & 1) && q < 2) return; if (q === 0) this.doigts.set(e.pointerId, 1); else if (q === 2) this.doigts.delete(e.pointerId);
    if (q === 0 && this.doigt) { this.coups = (this.coups || 0)+1; return; } if (q === 0) { if (!this.doigt) this.doigt = { id: e.pointerId, X: e.clientX, Y: e.clientY, x: 0, y: 0, t: performance.now(), actif: false, long: false }; return; } const d = this.doigt; if (!d || d.id !== e.pointerId) return;
    if (q === 2) { if (!d.actif && performance.now()-d.t < 350) this.coups = (this.coups || 0)+1; this.doigt = null; return; } const R = 85, f = v => { const a = Math.abs(v); return a < 8 ? 0 : Math.sign(v)*Math.min(1, (a-8)/(R-8)); }; let x = e.clientX-d.X, y = e.clientY-d.Y; const l = Math.hypot(x, y); if (l > 8) d.actif = true; if (l > R*1.3) { d.X += x*(1-R*1.3/l); d.Y += y*(1-R*1.3/l); x *= R*1.3/l; y *= R*1.3/l; } d.x = f(x); d.y = f(y);
  }
  libere() { for (const [n, f] of this.ecoute) removeEventListener(n, f, { capture: true }); this.efface(); this.aide.remove(); this.voileB.remove(); this.oiseau?.libere(); if (this.actif) document.body.classList.remove('en-vol'); this.actif = false; }
}
