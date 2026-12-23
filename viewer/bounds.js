// Camera limits, and height maps that also serve free flight.
//   const b = new Bornes(Te, await Bornes.toits(J, url));      // Te: loaded terrain (hauteur, arbres, foret); J, url: castle index (key "cimes", see tuiles.py) and its address
//   b.sol(x, z) bare terrain; b.toit(x, z) top of the castle, -9 if there is none; b.cime(x, z) top of the trees (smoothed), equal to the ground without trees; all in scene units (1/293 m)
//   b.besoin(p, vise, k) lowest allowed camera height at p
//   b.corrige(cam, ctl, dt, { libre }) after ctl.update() : soft stop ; returns true while the camera is still being brought back
//   from afar the orbit stays above the tree tops ; close up (less than 30 m from what it looks at, fading out at 70 m) or when flying, only the ground, the walls and the trees stop the camera
import { THREE, Y_LAC, va, liss } from './common.js';
export const CENTRE = new THREE.Vector3(.42, -.07, -.12), CHAMP = { min: [-1.05, Y_LAC, -5.9], max: [1.42, .16, .95] };          // field of the target point : castle, stadium, flying lesson garden, whole lake
const m = 1/293, X0 = -3, Z0 = -7, PAS = .02, NX = 310, NZ = 470, RMAX = 2.6, PENTE = 2;
const NORD = new THREE.Vector3(.16, -.07, -3.3), AXE = NORD.clone().sub(CENTRE), LAXE = AXE.lengthSq();          // the camera stays within RMAX of the segment CENTRE-NORD : free flight over the whole lake, up to the foot of the mountain that closes it (z -5.45)
async function degonfle(r) { if (typeof DecompressionStream !== 'undefined') return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); const { unzlibSync } = await import('./lib/addons/libs/fflate.module.js'); return unzlibSync(new Uint8Array(await r.arrayBuffer())); }
// box of the looked-at point when close up : the whole near map of the Forbidden Forest (east of the hut, deep south to the lair) ; the near terrain ends at x 1.7, z -1.7
const EXPLORE = { min: [-1.05, Y_LAC, -5.9], max: [1.69, .16, .95] }, PROCHE = [30*m, 70*m];
// clearance around a shown tree at relative height f (0 foot, 1 top), in units of its crown radius R, by kind (arbres.js : 0 conifer, 1 broadleaf, 2 holly, 3 Scots pine, 3.2 twisted oak, 3.4 spruce, 3.6 stump)
// cones for the conifers and the holly (foliage down to the ground), ellipsoids from the first branches up for the others, the stump as a low drum ; plus a trunk everywhere below the top
const COURONNE = s => s < .5 || s > 3.3 && s < 3.5 || Math.abs(s-2) < .1 ? [.08, 0] : s > 3.5 ? [0, 2] : s > 3.1 ? [.25, 1] : s > 2.9 ? [.55, 1] : [.35, 1];
function ecart(s, R, H, f) { if (f < -.05 || f > 1.02) return 0; const [b, k] = COURONNE(s); let r = 0; if (f >= b) { const u = (f-b)/(1-b); r = k === 0 ? R*(1-u) : k === 2 ? .5*R : R*Math.sqrt(Math.max(0, 1-(2*u-1)**2)); } return Math.max(1.0*m, r > 0 ? .85*r+.4*m : 0); }
export class Bornes {
  static async toits(J, url) {          // one meter per cell, widened by one and a half cells: the camera keeps its distance from the walls
    const c = J.cimes; if (!c) return null; const r = await fetch(new URL(J.t + c.f + '.bin', new URL(url, location.href))); if (!r.ok) return null; const z = await degonfle(r), [nz, nx] = c.n, N = nz*nx; let H = new Uint16Array(N); for (let i = 0; i < nz; i++) { let g = 0; for (let j = 0; j < nx; j++) { const q = i*nx+j; g = g+(z[q] | z[N+q] << 8) & 65535; H[q] = g; } }
    for (const d of [1, nx]) { const B = new Uint16Array(N); for (let q = 0; q < N; q++) B[q] = Math.max(H[q], H[q-d] ?? 0, H[q+d] ?? 0); H = B; } return { ...c, H };
  }
  constructor(Te, toits, troncs = null) {
    this.sol = Te.hauteur; this.t = toits; this.troncs(troncs); const E = new Float32Array(NX*NZ), S = this.S = new Float32Array(NX*NZ).fill(-9);          // E: trees above the ground; S: their top, per cell
    for (const A of [Te.arbres, Te.foret]) for (let k = 0; k < A.length; k += 7) { if (A[k+3] < 2.5*m) continue; const x = (A[k]-X0)/PAS-.5, z = (A[k+1]-Z0)/PAS-.5, R = A[k+4]/PAS+1.5, h = A[k+2]+A[k+3]; if (x < -2 || z < -2 || x > NX+1 || z > NZ+1) continue;
      for (let i = Math.max(0, Math.ceil(z-R)); i <= Math.min(NZ-1, z+R); i++) for (let j = Math.max(0, Math.ceil(x-R)); j <= Math.min(NX-1, x+R); j++) if ((i-z)**2+(j-x)**2 <= R*R) { if (h > S[i*NX+j]) S[i*NX+j] = h; const e = h-this.sol(X0+(j+.5)*PAS, Z0+(i+.5)*PAS); if (e > E[i*NX+j]) E[i*NX+j] = e; } }
    for (const [d, n] of [[1, NX], [NX, NZ]]) { const B = E.slice(); for (let q = 0; q < E.length; q++) { const i = d === 1 ? q%NX : q/NX | 0; E[q] = .5*B[q]+.25*(B[i ? q-d : q]+B[i < n-1 ? q+d : q]); } }          // height of the trees above the ground, smoothed
    this.E = E; this.avant = new THREE.Vector3(); this.impose = true; this.v = new THREE.Vector3();
    // ground and trees, limited slope: a camera running along a cliff or forest edge rises and falls smoothly
    const W = new Float32Array(NX*NZ), d = PENTE*PAS, d2 = d*Math.SQRT2; for (let i = 0, q = 0; i < NZ; i++) for (let j = 0; j < NX; j++, q++) { const e = E[q]; W[q] = Math.max(Y_LAC, this.sol(X0+(j+.5)*PAS, Z0+(i+.5)*PAS))+2*m+e+Math.min(e, 2.5*m); }
    for (let i = 1; i < NZ; i++) for (let j = 1; j < NX-1; j++) { const q = i*NX+j; W[q] = Math.max(W[q], W[q-1]-d, W[q-NX]-d, W[q-NX-1]-d2, W[q-NX+1]-d2); } for (let i = NZ-2; i >= 0; i--) for (let j = NX-2; j > 0; j--) { const q = i*NX+j; W[q] = Math.max(W[q], W[q+1]-d, W[q+NX]-d, W[q+NX+1]-d2, W[q+NX-1]-d2); } this.W = W;
    // open water : 1 over the lake, fading to 0 about 30 m inland ; there the camera may fly low, the castle need not stay in view
    let O = new Float32Array(NX*NZ); for (let i = 0, q = 0; i < NZ; i++) for (let j = 0; j < NX; j++, q++) O[q] = this.sol(X0+(j+.5)*PAS, Z0+(i+.5)*PAS) <= Y_LAC+.2*m ? 1 : 0; for (let t = 0; t < 4; t++) for (const d of [1, NX]) { const B = O.slice(); for (let q = d; q < O.length-d; q++) O[q] = .5*B[q]+.25*(B[q-d]+B[q+d]); } this.O = O;
  }
  lu(E, x, z) { const a = va((x-X0)/PAS-.5, 0, NX-1.001), b = va((z-Z0)/PAS-.5, 0, NZ-1.001), j = Math.floor(a), i = Math.floor(b), u = a-j, v = b-i, q = i*NX+j; return (E[q]*(1-u)+E[q+1]*u)*(1-v)+(E[q+NX]*(1-u)+E[q+NX+1]*u)*v; }
  arbre(x, z) { return this.lu(this.E, x, z); }
  sommet(x, z) { const j = Math.floor((x-X0)/PAS), i = Math.floor((z-Z0)/PAS); return i < 0 || j < 0 || i >= NZ || j >= NX ? -9 : this.S[i*NX+j]; }
  cime(x, z) { return this.sol(x, z)+this.arbre(x, z); }
  toit(x, z) { const t = this.t; if (!t) return -9; const i = Math.floor((z-t.z)/t.pas), j = Math.floor((x-t.x)/t.pas); if (i < 0 || j < 0 || i >= t.n[0] || j >= t.n[1]) return -9; const h = t.H[i*t.n[1]+j]; return h ? t.y+(h-1)*m/4 : -9; }
  // shown trees (x, z, foot y, H, R, kind ; 6 numbers each) in a grid of 6 m cells ; each tree is listed in every cell its widest clearance reaches
  troncs(T) { const G = this.G = new Map(); this.T = T; if (!T) return; const C = .02; this.GC = C; for (let i = 0; i < T.length; i += 6) { const R = Math.max(1.0*m, .85*T[i+4]+.4*m); for (let a = Math.floor((T[i]-R)/C); a <= Math.floor((T[i]+R)/C); a++) for (let b = Math.floor((T[i+1]-R)/C); b <= Math.floor((T[i+1]+R)/C); b++) { const k = a*65536+b; let L = G.get(k); if (!L) G.set(k, L = []); L.push(i); } } }
  // pushes p out of the trunks and crowns around it, sideways only (twice : two neighbours can push against each other) ; true if it moved
  ecarte(p) { if (!this.T) return false; const T = this.T; let bouge = false; for (let n = 0; n < 2; n++) { const L = this.G.get(Math.floor(p.x/this.GC)*65536+Math.floor(p.z/this.GC)); if (!L) return bouge; for (const i of L) { const H = T[i+3], e = ecart(T[i+5], T[i+4], H, (p.y-T[i+2])/H); if (!e) continue; const dx = p.x-T[i], dz = p.z-T[i+1], d = Math.hypot(dx, dz); if (d >= e) continue; const ux = d > 1e-7 ? dx/d : 1, uz = d > 1e-7 ? dz/d : 0; p.x = T[i]+ux*e; p.z = T[i+1]+uz*e; bouge = true; } } return bouge; }
  // close-up weight : 1 under 30 m from the looked-at point, 0 beyond 70 m, measured flat (the rules it softens lift the camera : a 3D distance would push it back out of the close range)
  proche(p, c) { return 1-liss(PROCHE[0], PROCHE[1], Math.hypot(p.x-c.x, p.z-c.z)); }
  // k = 1 : the bare ground ; k = 0 : above the tree tops. Outside the near map the ground is coarse : kept a little higher there, except over the water
  besoin(p, vise, k = 0) {
    const e = Math.max(EXPLORE.min[0]-p.x, p.x-EXPLORE.max[0], p.z-EXPLORE.max[2], p.x > .9 ? -1.7-p.z : 0, 0), bas = Math.max(Y_LAC, this.sol(p.x, p.z))+1.6*m+Math.min(e*.4, 14*m)*(1-this.lu(this.O, p.x, p.z)); return k >= 1 ? bas : bas+(Math.max(bas, this.lu(this.W, p.x, p.z))-bas)*(1-k);
  }
  // point of the segment CENTRE-NORD nearest to p
  axe(p, o) { return o.copy(CENTRE).addScaledVector(AXE, va(((p.x-CENTRE.x)*AXE.x+(p.z-CENTRE.z)*AXE.z)/LAXE, 0, 1)); }
  // margin remaining after braking: at any moment no more than one share of it can be lost, so we stop smoothly; a negative margin (view forced out of bounds) is absorbed the same way
  frein(neuve, avant, large, dt) { if (neuve >= large) return neuve; if (avant < 0) return Math.max(neuve, avant*Math.exp(-4*dt)); return neuve < avant ? Math.max(neuve, avant*Math.exp(-9*dt)) : neuve; }
  // o.libre : the visitor flies (wheel, keys) : only walls, ground and trunks count, and the looked-at point moves with the camera, so the view never tilts by itself.
  // A visitor who is already below the tree tops is never pushed out of the woods : the height rule only comes back once above them.
  corrige(cam, ctl, dt, o = {}) {
    const p = cam.position, c = ctl.target, a = this.avant, v = this.v; if (this.impose) { a.copy(p); this.m = null; return false; } if (o.libre) this.sous = true; else if (!this.m) this.sous = p.y < this.lu(this.W, p.x, p.z);
    const pr = this.proche(p, c), k0 = this.sous ? 1 : pr, r0 = p.distanceTo(c), w = this.m ??= { r: RMAX-v.copy(p).sub(this.axe(p, this.o ??= new THREE.Vector3())).length(), y: p.y-this.besoin(p, c, k0) }; let reste = false; const x0 = p.x, z0 = p.z;
    if (pr < 1) for (const k of ['x', 'z']) { const t = va(c[k], CHAMP.min[k === 'x' ? 0 : 2], CHAMP.max[k === 'x' ? 0 : 2]), d = (t-c[k])*(1-pr); if (Math.abs(d) > 1e-6) { const g = d*(1-Math.exp(-6*dt)); c[k] += g; p[k] += g; reste = true; } }
    const O = this.axe(p, this.o ??= new THREE.Vector3()); v.copy(p).sub(O); const R = RMAX, r = v.length(), k = this.frein(R-r, w.r, .12, dt); if (k > R-r) p.copy(O).addScaledVector(v, (R-k)/r); w.r = k; reste ||= k < -1e-3;
    const x1 = p.x, y1 = p.y, z1 = p.z; this.murs(p, a); this.ecarte(p); const b = this.besoin(p, c, k0), y = this.frein(p.y-b, w.y, k0 >= 1 ? 1.5*m : 10*m, dt); p.y = b+y; w.y = y; reste ||= y < -m/4; this.ecarte(p); if (p.y > this.lu(this.W, p.x, p.z)+2*m) this.sous = false;
    const suit = o.libre ? 1 : pr, dy = p.y-y1; c.x += (p.x-x1)*suit; c.z += (p.z-z1)*suit; c.y += dy*suit;          // close up, the looked-at point moves along ; from afar the camera stays at its distance from it
    if (suit < 1 && dy > 1e-7) { const h = Math.hypot(p.x-c.x, p.z-c.z), n = Math.sqrt(Math.max(0, r0*r0-(p.y-c.y)**2)); if (h > 1e-6 && n > h) { const f = 1+(n/h-1)*(1-suit), X = c.x+(p.x-c.x)*f, Z = c.z+(p.z-c.z)*f; if (this.toit(X, Z) < p.y-m) { p.x = X; p.z = Z; p.y = Math.max(p.y, this.besoin(p, c, 1)); } } }
    a.copy(p); cam.lookAt(c); return reste;
  }
  // walls and roofs: advance in steps of one meter from the previous place; a wall stops a head-on step and lets it slide along
  murs(p, a) { const dx = p.x-a.x, dz = p.z-a.z, dy = p.y-a.y, n = Math.min(400, Math.ceil(Math.hypot(dx, dz)/(.8*m))), gene = (x, z, y) => this.toit(x, z)+1*m-y; if (n && gene(a.x, a.z, a.y) <= 1e-6) { let x = a.x, z = a.z; for (let i = 1; i <= n; i++) { const y = a.y+dy*i/n, h = gene(x+dx/n, z+dz/n, y); if (h < 2*m) { x += dx/n; z += dz/n; if (h > 0 && a.y+dy*i/n+h > p.y) p.y = a.y+dy*i/n+h; } else if (gene(x+dx/n, z, y) < 0) x += dx/n; else if (gene(x, z+dz/n, y) < 0) z += dz/n; else break; } p.x = x; p.z = z; } const g = gene(p.x, p.z, p.y); if (g > 0 && gene(a.x, a.z, a.y) <= 1e-6) p.y += g; }
}
