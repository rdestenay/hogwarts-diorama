// Owl flight: free space, steering, sliding along obstacles, following camera. No three.js and no page, so it can be tried on its own (essais/). Lengths in meters (293 = 1 castle unit), angles in radians; lacet 0 = toward +z.
export const K = 293, LAC = -.453*K, RAYON = .65, CENTRE = [150, -115], BORD = 900, FOND = 140, PLAFOND = 105, NORD = [60, -690];          // the world is everything within BORD of the segment CENTRE-NORD : castle, stadium and the whole lake
const va = (x, a, b) => x < a ? a : x > b ? b : x, vers = (a, b, v, dt) => a+(b-a)*(1-Math.exp(-v*dt)), ang = a => Math.atan2(Math.sin(a), Math.cos(a)), liss = x => (x = va(x, 0, 1), x*x*(3-2*x));
// point of the segment CENTRE-NORD nearest to (x, z)
export const axe = (x, z) => { const ux = NORD[0]-CENTRE[0], uz = NORD[1]-CENTRE[1], t = va(((x-CENTRE[0])*ux+(z-CENTRE[1])*uz)/(ux*ux+uz*uz), 0, 1); return [CENTRE[0]+ux*t, CENTRE[1]+uz*t]; };
export class Espace {
  // z: decompressed obstacles.bin (grille.py)
  constructor(z) {
    const v = new DataView(z.buffer, z.byteOffset, z.byteLength), t = v.getUint32(0, true); let s = ''; for (let i = 0; i < t; i++) s += String.fromCharCode(z[4+i]); const J = this.info = JSON.parse(s); this.o = J.o; this.n = J.n; this.cran = J.cran; this.res = J.res || 1; this.ir = 1/this.res; const [bx, by, bz] = this.b = J.n.map(x => x >> 3), nb = bx*by*bz, T = this.T = new Int32Array(nb).fill(-1), q = 4+t, d = q+((nb+7) >> 3), m = J.blocs, D = this.V = new Uint8Array(m*512); let k = 0;
    for (let i = 0; i < nb; i++) if (z[q+(i >> 3)] >> (i & 7) & 1) T[i] = 512*k++;
    for (let a = 0; a < m; a++) { let p = 0; for (let i = 0; i < 512; i += 8) { p = 0; for (let j = 0; j < 8; j += 2) { const o = z[d+((i+j) >> 1)*m+a]; D[512*a+i+j] = p = j ? (p+(o & 15)) & 15 : o & 15; D[512*a+i+j+1] = p = (p+(o >> 4)) & 15; } } }
    this.W = 2*(BORD+40); this.x0 = CENTRE[0]-this.W/2; this.z0 = NORD[1]-this.W/2; this.L = this.W+CENTRE[1]-NORD[1]; this.zp = CENTRE[1]-this.W/2; this.H = null; this.g = [0, 0, 0];
  }
  // hauteur(x, z) in castle units; arbres: sequence of [x, y, z, hauteur, rayon, sorte] in units; souffle: yields to the page from time to time
  async sol(hauteur, arbres, souffle = async () => {}) {
    const { W, L, zp } = this, B = new Float32Array(W*L), H = new Float32Array(W*L), u = 1/K, { x0, z0 } = this, a = .5*u;
    for (let j = 0; j < L; j++) { if (j%64 === 0) await souffle(); const z = (z0+j)*u; if (z0+j < zp) { for (let i = 0; i < W; i++) B[j*W+i] = K*hauteur((x0+i+.5)*u, z+a); continue; }          /* far north : coarse relief, one reading is enough */ for (let i = 0; i < W; i++) { const x = (x0+i)*u; B[j*W+i] = K*Math.max(hauteur(x, z), hauteur(x+a, z), hauteur(x, z+a), hauteur(x+a, z+a)); } }
    // terrain surface, inflated by the size of the bird
    for (let j = 0; j < L; j++) { if (j%128 === 0) await souffle(); for (let i = 0; i < W; i++) { const q = j*W+i, g = i ? 1 : 0, d = i < W-1 ? 1 : 0, h = j ? W : 0, b = j < L-1 ? W : 0; H[q] = Math.max(B[q]+1, B[q-g]+.4, B[q+d]+.4, B[q-h]+.4, B[q+b]+.4, B[q-h-g], B[q-h+d], B[q+b-g], B[q+b+d], LAC+.7); } }
    let n = 0; for (const [X, Y, Z, h, r, so] of arbres) { if (n++%3000 === 0) await souffle(); const x = X*K-x0, z = Z*K-z0, R = r*K+.8; if (x < -R || z < -R || x > W+R || z > L+R) continue; const y = Y*K, t = h*K+.8, i1 = Math.min(W-1, Math.floor(x+R)), j1 = Math.min(L-1, Math.floor(z+R)); for (let j = Math.max(0, Math.ceil(z-R)); j <= j1; j++) for (let i = Math.max(0, Math.ceil(x-R)); i <= i1; i++) { const d = Math.hypot(i-x, j-z)/R; if (d >= 1) continue; const v = y+t*(so < .5 ? 1-.8*d : .55+.45*Math.sqrt(1-d*d)); if (v > H[j*W+i]) H[j*W+i] = v; } }
    this.H = H; return this;
  }
  // distance to the castle, interpolated between grid points; 3.75 m means "or more"
  D(x, y, z) {
    const { o, n, b, T, V, ir } = this; x = (x-o[0])*ir; y = (y-o[1])*ir; z = (z-o[2])*ir; if (x < 0 || y < 0 || z < 0 || x >= n[0]-1 || y >= n[1]-1 || z >= n[2]-1) return 3.75; const i = x | 0, j = y | 0, k = z | 0, u = x-i, v = y-j, w = z-k, I = i >> 3, J = j >> 3, L = k >> 3;
    if ((i & 7) < 7 && (j & 7) < 7 && (k & 7) < 7) { const t = T[(I*b[1]+J)*b[2]+L]; if (t < 0) return 3.75; const q = t+((i & 7) << 6 | (j & 7) << 3 | k & 7), e = 1-w; return this.cran*((1-u)*((1-v)*(V[q]*e+V[q+1]*w)+v*(V[q+8]*e+V[q+9]*w))+u*((1-v)*(V[q+64]*e+V[q+65]*w)+v*(V[q+72]*e+V[q+73]*w))); }
    let s = 0; for (let c = 0; c < 8; c++) { const A = i+(c >> 2), B = j+(c >> 1 & 1), C = k+(c & 1), t = T[((A >> 3)*b[1]+(B >> 3))*b[2]+(C >> 3)]; s += (c & 4 ? u : 1-u)*(c & 2 ? v : 1-v)*(c & 1 ? w : 1-w)*(t < 0 ? 15 : V[t+((A & 7) << 6 | (B & 7) << 3 | C & 7)]); } return s*this.cran;
  }
  // height not to go below (relief, water, treetops) and slope
  h(x, z) { const W = this.W, a = va(x-this.x0, 0, W-1.001), b = va(z-this.z0, 0, this.L-1.001), i = a | 0, j = b | 0, u = a-i, v = b-j, q = j*W+i, H = this.H, A = H[q], B = H[q+1], C = H[q+W], D = H[q+W+1]; this.hx = (B-A)*(1-v)+(D-C)*v; this.hz = (C-A)*(1-u)+(D-B)*u; return (A*(1-u)+B*u)*(1-v)+(C*(1-u)+D*u)*v; }
  // free space around the bird: 0 = it touches. r: size (the camera is smaller), e: how far one may go below the ground limit
  libre(x, y, z, r = RAYON, e = 0) { const h = y+e-this.h(x, z), s = h/Math.sqrt(1+this.hx*this.hx+this.hz*this.hz); return Math.min(s, this.D(x, y, z)-r); }
  pente(x, y, z, r, e) { const d = .4, g = this.g, f = (a, b, c) => this.libre(a, b, c, r, e); g[0] = f(x+d, y, z)-f(x-d, y, z); g[1] = f(x, y+d, z)-f(x, y-d, z); g[2] = f(x, y, z+d)-f(x, y, z-d); const l = Math.hypot(g[0], g[1], g[2]); if (l > 1e-5) { g[0] /= l; g[1] /= l; g[2] /= l; } return l; }
}
// offsets tried when the route is blocked: the smallest first
// Fine steps (0.06 rad, 0.12) let her thread openings barely wider than her wingspan, such as narrow arcades.
const ESSAIS = []; for (const b of [0, .12, -.12, .3, -.3, .7, -.55, 1.15]) for (const a of [0, .06, .12, .22, .45, .7, 1, 1.4, 1.9, 2.5, 3.1]) for (const s of a ? [1, -1] : [1]) if (a || b) ESSAIS.push([a*s, b, a+Math.abs(b)*(b > 0 ? 1.1 : 1.35)]); ESSAIS.sort((a, b) => a[2]-b[2]);
// speed : slow glide when nothing is pressed ; holding the flap key gains speed steadily, up to VMAX in about six seconds ; a single tap gives a small push ; released, the speed falls back little by little (half-life DEMI seconds). VPRES : most she does close to walls or through an opening
export const CROISIERE = 8, VMAX = 60, VPRES = 30, POUSSEE = 13, IMPULSION = 2.75, DEMI = 2.5, PORTEE = 17;
export class Vol {
  constructor(E, arches = []) { this.E = E; this.arches = arches; this.p = [0, 0, 0]; this.place(0, 0, 0, 0); }
  place(x, y, z, lacet, v = CROISIERE) { Object.assign(this, { lacet, tangage: 0, v, vs: Math.max(v, CROISIERE), aBattre: 0, cadence: 0, dernier: -9, rl: 0, rt: 0, roulis: 0, elan: 0, tenu: 0, allure: 0, ix: 0, iy: 0, cote: 0, gene: 0, barre: null, touche: 0, recule: 0, pres: 0, prise: null, guide: null, nT: 0, bord: 0, T: 0 }); this.p[0] = x; this.p[1] = y; this.p[2] = z; return this; }
  // free distance ahead, following the curve of the current turn
  devant(lacet, tangage, courbe, fin) { const { E, p } = this; let [x, y, z] = p; for (let s = 1.5; s <= fin; s += 1.5) { const l = lacet+courbe*Math.min(s, 9), c = Math.cos(tangage); x += 1.5*Math.sin(l)*c; y += 1.5*Math.sin(tangage); z += 1.5*Math.cos(l)*c; if (E.libre(x, y, z) < .12) return s; } return 99; }
  // Openings (arches.json, made by arches.py): a = { c: narrowest point, u: [x, z] axis, h: half depth, l0, l1, y0, y1: free room for her centre around c, sideways along [u[1], -u[0]] and up }.
  // Captured when her heading crosses the narrowest plane inside the opening (a margin wider while still far) and the player is not steering away; returns [yaw error, wanted pitch, narrowness 0..1, opening, distance left to its far end, distance past its narrowest point].
  porte(ix, iy) {
    const { p } = this, d0 = Math.sin(this.lacet), d2 = Math.cos(this.lacet), dy = Math.tan(va(this.tangage, -1.2, 1.2)); let m = null, mt = 1e9;
    for (const a of this.prise ? [this.prise, ...this.arches] : this.arches) {
      if (m && m[0] === this.prise) break;
      const x = p[0]-a.c[0], y = p[1]-a.c[1], z = p[2]-a.c[2]; if (x*x+z*z > 1300) continue;
      const s = d0*a.u[0]+d2*a.u[1], tenu = a === this.prise && !m; if (Math.abs(s) < (tenu ? .35 : .55)) continue;
      const sg = s > 0 ? 1 : -1, w0 = a.u[0]*sg, w1 = a.u[1]*sg, q = x*w0+z*w1; if (q > a.h+.5) continue;
      const l = x*w1-z*w0, L0 = sg > 0 ? a.l0 : -a.l1, L1 = sg > 0 ? a.l1 : -a.l0, t = q < 0 ? -q/Math.abs(s) : 0, lh = l+t*(d0*w1-d2*w0), yh = y+t*dy, far = q < -a.h-1, mg = far ? 1.3 : .45, mv = far ? 1 : .45;
      // the opening already followed is kept while she stays in its funnel, since the curve onto its axis may point her heading aside for a while
      if (tenu) { const r = 1.2+.5*Math.max(0, -q-a.h); if (l < L0-r || l > L1+r || y < a.y0-r || y > a.y1+r) continue; }
      else if (t > 30 || lh < L0-mg || lh > L1+mg || yh < a.y0-mv || yh > a.y1+mv) continue;
      if (t < mt) { mt = t; m = [a, w0, w1, q, l, y, L0, L1]; }
    }
    this.prise = m ? m[0] : null; if (!m) return null; const [a, w0, w1, q, l, y, L0, L1] = m, e = Math.min(.15, (L1-L0)/2), f = Math.min(.15, (a.y1-a.y0)/2), tl = va(l, L0+e, L1-e), ty = va(y, a.y0+f, a.y1-f), qa = Math.min(q+Math.max(va(.45*this.v, 2.5, 7), -.55*q), a.h+5);
    const X = a.c[0]+w0*qa+w1*tl-p[0], Y = a.c[1]+ty-p[1], Z = a.c[2]+w1*qa-w0*tl-p[2], el = ang(Math.atan2(X, Z)-this.lacet), tp = Math.atan2(Y, Math.hypot(X, Z));
    // the player steering away from the opening itself (not merely from the curve onto its axis) lets go of it
    const Xc = a.c[0]+w1*tl-p[0], Zc = a.c[2]-w0*tl-p[2], bc = ang(Math.atan2(Xc, Zc)-this.lacet), pc = Math.atan2(a.c[1]+ty-p[1], Math.hypot(Xc, Zc))-this.tangage;
    if ((Math.abs(ix) > .35 && -ix*bc < 0 && Math.abs(bc) > .1) || (Math.abs(iy) > .35 && iy*pc < 0 && Math.abs(pc) > .1)) return this.prise = null;
    return [el, tp, va(1-(L1-L0)/3, 0, 1), a, a.h-q, q];
  }
  // ix : -1 left, 1 right ; iy : 1 climb, -1 dive ; coups : wing beats given since the last frame ; tenu : flap key held
  pas(dt, ix = 0, iy = 0, coups = 0, tenu = false) { this.tient = tenu; for (dt = Math.min(dt, .1); dt > 1e-6; dt -= 1/60) { this.petit(Math.min(dt, 1/60), ix, iy, coups); coups = 0; } }
  petit(dt, ix, iy, coups) {
    const { E, p } = this; this.T += dt; this.ix = vers(this.ix, ix, ix ? 3.2 : 4.2, dt); this.iy = vers(this.iy, iy, iy ? 2.8 : 2.2, dt); if (coups) { const e = this.T-this.dernier; this.cadence = e < 1.2 ? this.cadence*.6+.4/Math.max(e, .08) : 1; this.dernier = this.T; this.vs = Math.min(VMAX, this.vs+IMPULSION*coups); this.aBattre = Math.min(3, this.aBattre+coups); } else if (this.T-this.dernier > 1.2) this.cadence *= Math.exp(-2*dt); 
    // held : the push builds up over half a second, then weakens near the top speed
    this.tenu = vers(this.tenu, +this.tient, this.tient ? 3 : 8, dt); if (this.tient) { this.vs = Math.min(VMAX, this.vs+POUSSEE*this.tenu*(1.05-(this.vs/VMAX)**4)*dt); this.cadence = vers(this.cadence, 1.1+1.5*this.elan, 2, dt); this.dernier = this.T; } else this.vs = CROISIERE+(this.vs-CROISIERE)*Math.exp(-dt*Math.LN2/DEMI);
     this.elan = (this.vs-CROISIERE)/(VMAX-CROISIERE);
    // near walls it flies more slowly, to fit in a courtyard
    this.pres = vers(this.pres, va(1-(E.D(p[0], p[1], p[2])-1.2)/2.4, 0, 1), 1.6, dt);
    let vl = -this.ix*(1.02-.34*this.allure), vt = this.iy*(this.iy > 0 ? .60 : .62), vv = Math.min(VMAX, this.vs*(1-.30*this.pres)*(1-.22*Math.max(0, this.tangage)+.42*Math.max(0, -this.tangage)));          // the dive accelerates, never beyond the ceiling
    vv = Math.min(vv, VMAX-(VMAX-VPRES)*Math.min(1, this.pres*1.5)); const vif = Math.max(0, this.v-20);
    // ceiling and cushion above the ground: the climb or descent fades out gradually
    const haut = PLAFOND-p[1], bas = p[1]-E.h(p[0], p[2]); if (vt > 0) vt *= liss(haut/(22+.5*vif)); if (haut < 0) vt = -.15; if (vt < 0) vt *= va(bas/(7+.45*vif), 0, 1); if (bas < 1.2 && vt < .12) vt = .12*(1-bas/1.2);
    // edge of the world, very far: we slow down, then slide along an invisible wall; never a forced turn
    const O = axe(p[0], p[2]), dx = p[0]-O[0], dz = p[2]-O[1], r = Math.hypot(dx, dz), bo = liss((r-(BORD-FOND))/FOND); this.bord = bo; if (bo > 0) vv *= 1-.45*bo;
    // blocked route: the smallest deviation that gets through, slightly toward the side already being turned
    // Way barred but aimed at an opening she fits through: steer onto its axis and through it instead of turning away (walls still collide below).
    const portee = PORTEE*va(this.v/11, .55, 4.4), l = this.devant(this.lacet, this.tangage, vl/Math.max(this.v, 4), portee); let P = this.arches.length && (l < 90 || this.prise) ? this.porte(ix, iy) : (this.prise = null), g = 0, kr = 0;
    // past the narrowest point, what bars the way lies beyond the opening's far end: ordinary avoidance (the opening stays followed)
    if (P && l < 90 && P[5] > 0 && l > P[4]+2.5) P = null;
    if (P) {
      kr = .6; vl = va(P[0]*3.2, -1.7, 1.7); vt = va(P[1], -.9, 1); if (bas < 1.2 && vt < .12) vt = .12*(1-bas/1.2); vv = Math.min(vv, VPRES)*(1-.35*P[2]); this.barre = null;
    } else if (l < 90) {
      g = 1-l/portee; let m = null, mn = 1e9; const c = Math.sign(this.barre ? this.barre[0] : Math.abs(this.ix) > .1 ? -this.ix : 0);
      for (const e of ESSAIS) { if (e[2] > mn+.6) break; const t = va(this.tangage*.5+e[1], -1, 1.25), f = this.devant(this.lacet+e[0], t, 0, portee); if (f < 90 && f < l+3) continue; const n = e[2]+(f > 90 ? 0 : 1.2+(portee-f)*.12)-(Math.sign(e[0]) === c && e[0] ? .35 : 0)-(this.barre && Math.abs(this.barre[1]-e[1]) < .1 ? .12 : 0)+(e[1] > 0 ? Math.max(0, 1-haut/20)*2 : 0); if (n < mn) { mn = n; m = [e[0], e[1], t]; } }
      this.barre = m ?? [(c || 1)*2.5, 0, 0]; const b = this.barre, f = liss(g*1.6+.15); vl = vl*(1-f)+f*va(b[0]*2.6, -1.15-1.5*g, 1.15+1.5*g); if (m) vt = vt*(1-f)+f*b[2]; vv *= 1-.62*g*g;
    } else this.barre = null; this.gene = vers(this.gene, g, 4, dt); kr = Math.max(kr, g); this.guide = P ? P[3] : null;
    this.rl = vers(this.rl, vl, 3.4+5*kr, dt); this.lacet = ang(this.lacet+this.rl*dt); this.tangage = vers(this.tangage, vt, 1.9+4*kr, dt); this.v = vers(this.v, vv, vv > this.v ? 5 : 1.3+3*Math.max(g, P || this.pres > .1 ? .9 : 0), dt); this.allure = vers(this.allure, va((this.v-CROISIERE)/(VMAX-CROISIERE), 0, 1), 2.5, dt);
    // advances; on contact it is pushed back just enough, and its heading lies down along the obstacle
    const n = Math.max(1, Math.ceil(this.v*dt/.25)), h = this.v*dt/n; let touche = false;
    for (let i = 0; i < n; i++) { const c = Math.cos(this.tangage), d = [Math.sin(this.lacet)*c, Math.sin(this.tangage), Math.cos(this.lacet)*c]; let x = p[0]+d[0]*h, y = p[1]+d[1]*h, z = p[2]+d[2]*h, e = E.libre(x, y, z); const G = E.g;
      for (let k = 0; e < 0 && k < 5; k++) { touche = true; if (E.pente(x, y, z) < 1e-5) break; const a = Math.min(.5, -e+.015); x += G[0]*a; y += G[1]*a; z += G[2]*a; e = E.libre(x, y, z); }
      if (touche) { const s = d[0]*G[0]+d[1]*G[1]+d[2]*G[2]; if (s < 0) { const q = [d[0]-s*G[0], d[1]-s*G[1], d[2]-s*G[2]], l = Math.hypot(...q), f = 1-Math.exp(-9*h/Math.max(this.v, 1)); if (l > .25) { if (Math.hypot(q[0], q[2]) > .15) { const a = ang(Math.atan2(q[0], q[2])-this.lacet); this.lacet += a*f; if (Math.abs(a) > .05) this.cote = Math.sign(a); } this.tangage += (va(Math.asin(va(q[1]/l, -1, 1)), -.9, 1.1)-this.tangage)*f; } else { this.cote ||= 1; this.lacet += this.cote*2.4*h/Math.max(this.v, 1); } } }
      if (e < 0) { this.recule++; this.cote ||= 1; this.lacet = ang(this.lacet+this.cote*2.6*h/Math.max(this.v, 1)); this.v = Math.max(2.5, this.v*.96); break; } p[0] = x; p[1] = y; p[2] = z; }
    // facing the edge wall: it slides sideways, without turning
    { const O = axe(p[0], p[2]), dx = p[0]-O[0], dz = p[2]-O[1], r = Math.hypot(dx, dz); if (r > BORD) { const k = BORD/r, tx = -dz/r, tz = dx/r, t = Math.sin(this.lacet)*tx+Math.cos(this.lacet)*tz, g = this.glisse ||= t < 0 ? -1 : 1, s = Math.abs(t) < .5 ? g*(.5-Math.abs(t))*Math.max(this.v, 7)*dt : 0, x = O[0]+dx*k+tx*s, z = O[1]+dz*k+tz*s; if (E.libre(x, p[1], z) >= 0) { p[0] = x; p[2] = z; } } else if (r < BORD-30) this.glisse = 0; }
    if (touche) this.nT++; else this.cote = 0; this.touche = vers(this.touche, +touche, 5, dt);
    this.roulis = vers(this.roulis, va(-this.rl*this.v*.055, -.62, .62), 3.2, dt);
  }
}
// Camera: behind and a little above, with lag; never inside a wall, it moves closer instead
export const CAM = { r: .58, e: .1 };
export class Suiveuse {
  constructor(E) { this.E = E; this.p = [0, 0, 0]; this.c = [0, 0, 0]; this.recul = 5.6; this.haut = 2; this.l = 0; this.t = 0; this.k = 1; this.rou = 0; }
  pose(o) { this.l = o.lacet; this.t = o.tangage; this.k = 1; this.y = o.p[1]; this.rou = 0; this.maj(o, 0); return this; }
  maj(o, dt, sobre = false) {
    const { E, p, c } = this; this.l = ang(this.l+ang(o.lacet-this.l)*(1-Math.exp(-(sobre ? 3.4 : 2.5+3*o.gene)*dt))); this.t = vers(this.t, o.tangage*.72, sobre ? 1.4 : 2, dt); const L = this.recul*(1+.34*(sobre ? 0 : liss(o.allure))), C = Math.cos(this.t), x = -Math.sin(this.l)*C*L, y = -Math.sin(this.t)*L+this.haut, z = -Math.cos(this.l)*C*L, n = 22;
    // starts from the bird (always free) and backs off to the first obstacle
    let k = 0; for (let i = 1; i <= n; i++) { const a = i/n; if (E.libre(o.p[0]+x*a, o.p[1]+y*a, o.p[2]+z*a, CAM.r, CAM.e) < 0) break; k = a; }
    this.k = k < this.k ? Math.max(k, 0)*.4+Math.min(k, vers(this.k, k, 9, dt))*.6 : vers(this.k, k, 1.3, dt); if (this.k > k) this.k = k; while (this.k > 0 && E.libre(o.p[0]+x*this.k, o.p[1]+y*this.k, o.p[2]+z*this.k, CAM.r, CAM.e) < 0) this.k = Math.max(0, this.k-.03); const a = this.k;
    p[0] = o.p[0]+x*a; p[1] = o.p[1]+y*a; p[2] = o.p[2]+z*a; const v = 7; c[0] = o.p[0]+Math.sin(this.l)*v; c[1] = o.p[1]+.55+Math.sin(this.t)*v*.85; c[2] = o.p[2]+Math.cos(this.l)*v; this.rou = sobre ? 0 : vers(this.rou, o.roulis*.10, 2.5, dt); return this;
  }
}
