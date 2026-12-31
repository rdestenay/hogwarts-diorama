// Free camera : what the visitor's gestures do, on top of OrbitControls (which keeps the drag, the right-drag and the touch gestures).
//   drag      turns around what is in the middle of the screen ; seen from afar, around the middle of the castle and the pitch together
//   wheel     goes towards what is under the cursor, never stops short of it, slides along the walls
//   keyboard  free flight ; the speed follows the height above the ground, dragging then looks around
//   const p = new Pilote({ cam, ctl, bornes: () => Bornes|null }) ; p.prise() before a gesture starts ; p.molette(e) ; p.maj(dt, touches) before ctl.update() ; p.fin(dt) after the limits
import { THREE, M, Y_LAC, va, liss } from './common.js';
export const ENSEMBLE = new THREE.Vector3(.42, -.2, -.48);          // middle of the castle and the Quidditch pitch
const LOIN = 220*M, V3 = THREE.Vector3;
// 1 for a place of its own, away from the castle and the pitch (flying lesson lawn, greenhouses, hut, lake) : the view stays on it, turning and pulling back (user, 31/12)
const AXE_E = [[.42, -.12], [.19, -1.03]], ecartE = c => { const [[ax, az], [bx, bz]] = AXE_E, ux = bx-ax, uz = bz-az, t = va(((c.x-ax)*ux+(c.z-az)*uz)/(ux*ux+uz*uz), 0, 1); return liss(75*M, 115*M, Math.hypot(c.x-ax-t*ux, c.z-az-t*uz)); };
export class Pilote {
  constructor(o) { Object.assign(this, o); this.d = new V3(); this.u = new V3(); this.v = new V3(); this.w = new V3(); this.x = new V3(); this.zoom = 0; this.reste = 0; this.tZoom = -1e9; this.roulis = 0; this.foyer = 0; this.libre = false; this.vole = false; }
  // distance to the first surface (ground, lake, roofs, trees) along a ray, from the height maps ; null for the sky. Roofs and trees the ray starts under do not count until it has come out
  portee(o, d, max = 3, arbres = 1) {
    const b = this.bornes(); if (!b) return null; let sort = false, t0 = 0;
    for (let t = 1.5*M; t < max; t += Math.max(.8*M, t*.012)) { const x = o.x+d.x*t, y = o.y+d.y*t, z = o.z+d.z*t, s = Math.max(Y_LAC, b.sol(x, z)); if (y < s) return (t+t0)/2; const h = Math.max(b.toit(x, z), s+arbres*b.arbre(x, z)); if (y > h) sort = true; else if (sort) return (t+t0)/2; if (y > .5 && d.y > 0) return null; t0 = t; }
    return null;
  }
  regard() { return this.cam.getWorldDirection(this.d); }
  // orbit centre put on the view axis (the image does not move)
  centre(D) { this.ctl.target.copy(this.cam.position).addScaledVector(this.regard(), D); }
  prise() {
    this.calme(); if (this.vole) return this.centre(1.5*M);          // keys held : look around
    const b = this.bornes(), p = this.cam.position; if (b && b.toit(p.x, p.z) > p.y) return this.centre(2*M);          // under a roof (tunnel, arch) : look around
    const d = this.regard(), h1 = this.portee(p, d), h2 = h1 === null ? null : this.portee(p, d, 3, 0), h = h2 !== null && h2 < h1+60*M ? h2 : h1 /* the ground or the wall behind the tree tops, when it is near */, bas = b && p.y-Math.max(Y_LAC, b.sol(p.x, p.z)) < 12*M && (h === null || h > 45*M); if (bas) return this.centre(6*M);          // on the ground, nothing near ahead : look around too
    const s = this.x.copy(ENSEMBLE).sub(p).dot(d), pres = this.x.addScaledVector(d, -s).length() < 190*M;
    if (h !== null && h >= LOIN*.5 && h < 700*M && ecartE(this.w.copy(p).addScaledVector(d, h)) > .5) return this.centre(h);          // a place of its own is in the middle of the screen
    this.centre(h !== null && h < LOIN ? Math.max(h, 5*M) : pres && s > LOIN*.8 ? s : h !== null ? Math.min(h, 440*M) : 40*M);
  }
  // drops what is left of the damped movement
  calme() { const { cam, ctl } = this, p = this.w.copy(cam.position), q = cam.quaternion.clone(), t = ctl.target.clone(), k = ctl.enableDamping; ctl.enableDamping = false; ctl.update(); ctl.enableDamping = k; cam.position.copy(p); cam.quaternion.copy(q); ctl.target.copy(t); this.zoom = 0; this.v.set(0, 0, 0); this.vole = false; }
  molette(e, L, H) {
    const n = performance.now(), dy = va(e.deltaY*(e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1)*(e.ctrlKey ? 6 : 1), -240, 240); if (!dy) return;
    this.u.set(e.clientX/L*2-1, 1-e.clientY/H*2, .5).unproject(this.cam).sub(this.cam.position).normalize();
    if (n-this.tZoom > 180 || dy*this.zoom < 0 || this.xy?.[0] !== e.clientX || this.xy?.[1] !== e.clientY) { this.zoom = 0; this.reste = this.portee(this.cam.position, this.u) ?? va(this.cam.position.distanceTo(this.ctl.target), 40*M, 300*M); this.xy = [e.clientX, e.clientY]; }
    this.tZoom = n; this.zoom = va(this.zoom+dy*.0014, -.7, .7);
  }
  maj(dt, k) {
    const { cam, ctl, v } = this, p = cam.position, a = k('w') || k('arrowup'), r = k('s') || k('arrowdown'), g = k('a') || k('arrowleft'), d = k('d') || k('arrowright'), h = k('e'), b = k('q'), t = a || r || g || d || h || b; let bouge = false; this.libre = false;
    if (Math.abs(this.zoom) > .001) {
      const z = this.zoom*(1-Math.exp(-7.5*dt)); this.zoom -= z; let s = z < 0 ? this.reste*(1-Math.exp(z)) : -Math.max(this.reste, 14*M)*(Math.exp(z)-1); if (z < 0) s = Math.max(s, -z*9*M);          // close to a surface, a notch still moves by a metre or so : openings can be crossed
      if (z < 0) p.addScaledVector(this.u, s); else { this.x.copy(this.u).negate(); this.x.y = Math.max(this.x.y, .35); p.addScaledVector(this.x.normalize(), -s); }          // pulling back always gains height : never backwards into the ground
      this.reste -= s; if (this.reste < 2*M) this.reste = Math.max(2*M, this.portee(p, this.u, .3) ?? 20*M);
      this.centre(va(ctl.target.distanceTo(p), 5*M, 2.4)); if (z > 0) { const D = p.distanceTo(ENSEMBLE), l = p.distanceTo(ctl.target)/M, f = va((D/M-90)/260, .12, 1)*(1-Math.exp(-3*z))*(1-ecartE(ctl.target)*(1-liss(420, 800, l))); if (f > 0) { this.x.copy(ENSEMBLE).sub(p).normalize(); this.regard().lerp(this.x, f).normalize(); ctl.target.copy(p).addScaledVector(this.d, D); } }          // pulling far back : the view comes back to the whole site
      this.libre = bouge = true;
    } else this.zoom = 0;
    if (t || v.lengthSq() > 1e-9) {
      if (t && !this.vole) { this.vole = true; this.centre(25*M); }
      const c = this.bornes(); let H = 30*M; if (c) { const s = Math.max(Y_LAC, c.sol(p.x, p.z)), o = c.toit(p.x, p.z); H = p.y-(o < p.y ? Math.max(s, o) : s); }
      const l = va(H*.9, 9*M, 120*M)*(k('shiftleft') || k('shiftright') ? 2.5 : 1), D = this.regard(), X = this.x.crossVectors(D, cam.up).normalize(), but = this.w.set(0, 0, 0).addScaledVector(D, a-r).addScaledVector(X, d-g); but.y += h-b; if (but.lengthSq() > 1) but.normalize();
      v.lerp(but.multiplyScalar(l), 1-Math.exp(-(t ? 5 : 7)*dt)); p.addScaledVector(v, dt); ctl.target.addScaledVector(v, dt); this.libre = bouge = true; if (!t && v.lengthSq() < (.3*M)**2) { v.set(0, 0, 0); this.vole = false; }
    }
    return bouge;
  }
  // what is left of a film camera's tilt, levelled gently
  fin(dt) { if (!this.roulis) return false; this.roulis *= Math.exp(-5*dt); if (Math.abs(this.roulis) < 2e-4) { this.roulis = 0; return false; } this.cam.rotateZ(this.roulis); return true; }
  // focus distance for the depth of field : what is in the middle of the screen, reached gently
  net(dt) { const h = this.portee(this.cam.position, this.regard(), 4) ?? 3; this.foyer = this.foyer ? this.foyer*(h/this.foyer)**(1-Math.exp(-5*dt)) : h; return Math.max(.05, this.foyer); }
}
