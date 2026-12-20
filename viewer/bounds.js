// Camera limits, and height maps that also serve free flight.
//   const b = new Bornes(Te, await Bornes.toits(J, url));      // Te: loaded terrain (hauteur, arbres, foret); J, url: castle index (key "cimes", see tuiles.py) and its address
//   b.sol(x, z) bare terrain; b.toit(x, z) top of the castle, -9 if there is none; b.cime(x, z) top of the trees (smoothed), equal to the ground without trees; all in scene units (1/293 m)
//   b.besoin(p, vise) minimum camera height at p when it looks at "vise"; b.horizon(x, z) height above which terrain and trees do not hide the castle
//   b.corrige(cam, ctl, dt) after ctl.update(): soft limit; returns true while the camera is still being pulled back
//   b.garde(cam, ctl) for the views that keep their own orbit limits : walls, ground and tree trunks only
//   close up (camera less than 30 m from what it looks at, measured flat, fading out at 70 m) the rules that keep the castle in view over the trees let go :
//   the visitor can walk up to Hagrid's hut and go under the trees of the Forbidden Forest, never under the ground, in a trunk, a low crown or a wall
import { THREE, Y_LAC, va, liss } from './common.js';
export const CENTRE = new THREE.Vector3(.42, -.07, -.12), CHAMP = { min: [-.10, Y_LAC, -1.52], max: [1.42, .16, .86] };          // field of the targeted point: castle, stadium, flying-lesson garden, near shore
const m = 1/293, X0 = -2, Z0 = -3, PAS = .02, NX = 260, NZ = 270, NA = 144, R0 = .4, DR = .025, NR = 90, RMAX = 2.6, PENTE = 2;
async function degonfle(r) { if (typeof DecompressionStream !== 'undefined') return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); const { unzlibSync } = await import('./lib/addons/libs/fflate.module.js'); return unzlibSync(new Uint8Array(await r.arrayBuffer())); }
// box of the looked-at point when close up : the whole near map of the Forbidden Forest (east of the hut, deep south to the lair) ; the near terrain ends at x 1.7, z -1.7
const EXPLORE = { min: [-.10, Y_LAC, -1.69], max: [1.69, .16, .86] }, PROCHE = [30*m, 70*m];
// clearance around a shown tree at relative height f (0 foot, 1 top), in units of its crown radius R, by kind (arbres.js : 0 conifer, 1 broadleaf, 2 holly, 3 Scots pine, 3.2 twisted oak, 3.4 spruce, 3.6 stump)
// cones for the conifers and the holly (foliage down to the ground), ellipsoids from the first branches up for the others, the stump as a low drum ; plus a trunk everywhere below the top
const COURONNE = s => s < .5 || s > 3.3 && s < 3.5 || Math.abs(s-2) < .1 ? [.08, 0] : s > 3.5 ? [0, 2] : s > 3.1 ? [.25, 1] : s > 2.9 ? [.55, 1] : [.35, 1];
function ecart(s, R, H, f) { if (f < -.05 || f > 1.02) return 0; const [b, k] = COURONNE(s); let r = 0; if (f >= b) { const u = (f-b)/(1-b); r = k === 0 ? R*(1-u) : k === 2 ? .5*R : R*Math.sqrt(Math.max(0, 1-(2*u-1)**2)); } return Math.max(1.0*m, r > 0 ? .85*r+.4*m : 0); }
const TOUR = []; for (const r of [1.2, 2.4, 3.6, 5, 6.5, 8]) for (let i = 0, n = r < 3 ? 8 : 16; i < n; i++) TOUR.push([r*m*Math.sin(2*Math.PI*i/n), r*m*Math.cos(2*Math.PI*i/n), 1.5*r*m]);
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
    // horizon: by direction and distance, slope of the line that passes above everything that could hide the castle
    const H = this.H = new Float32Array(NA*NR).fill(-9); for (let a = 0; a < NA; a++) { const c = Math.cos(2*Math.PI*a/NA), z = Math.sin(2*Math.PI*a/NA); let h = -9; for (let k = 0; k < NR; k++) { for (let q = R0+(k-1)*DR; q < R0+k*DR-1e-6; q += DR/3) if (q > .3) h = Math.max(h, (this.cime(CENTRE.x+q*z, CENTRE.z+q*c)+2*m-CENTRE.y)/q); H[a*NR+k] = h; } }
    for (let t = 0; t < 2*NA; t++) for (let k = 0; k < NR; k++) { const a = t%NA; H[a*NR+k] = Math.max(H[a*NR+k], H[(a+NA-1)%NA*NR+k]-.02); } for (let t = 2*NA; t > 0; t--) for (let k = 0; k < NR; k++) { const a = t%NA; H[a*NR+k] = Math.max(H[a*NR+k], H[(a+1)%NA*NR+k]-.02); }
  }
  lu(E, x, z) { const a = va((x-X0)/PAS-.5, 0, NX-1.001), b = va((z-Z0)/PAS-.5, 0, NZ-1.001), j = Math.floor(a), i = Math.floor(b), u = a-j, v = b-i, q = i*NX+j; return (E[q]*(1-u)+E[q+1]*u)*(1-v)+(E[q+NX]*(1-u)+E[q+NX+1]*u)*v; }
  horizon(x, z) { const dx = x-CENTRE.x, dz = z-CENTRE.z, r = Math.hypot(dx, dz), k = va((r-R0)/DR, 0, NR-1.001); if (r <= R0) return -9; const a = (Math.atan2(dx, dz)/(2*Math.PI)*NA+NA)%NA, i = Math.floor(a), f = a-i, n = Math.floor(k), g = k-n, H = this.H, h = i => H[i%NA*NR+n]*(1-g)+H[i%NA*NR+n+1]*g; return CENTRE.y+r*(h(i)*(1-f)+h(i+1)*f)-(1-liss(R0, R0+.12, r))*.3; }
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
  // no tree in front of the camera in (x, z) over the first thirty meters: height required
  devant(x0, z0, vise) {
    const dx = vise.x-x0, dz = vise.z-z0, D = Math.hypot(dx, dz); let y = -9;
    for (let s = 2*m; s < 32*m; s += 1.5*m) { const f = s/D; if (f > .65) break; const x = x0+dx*f, z = z0+dz*f, a = this.arbre(x, z); if (a > .5*m) y = Math.max(y, (Math.max(this.sol(x, z)+a, this.sommet(x, z))+Math.min(a, 1.5*m)-vise.y*f)/(1-f)); }
    return y;
  }
  besoin(p, vise, k = 0) {          // close up (hut, stadium, flying lesson), we no longer ask to see the castle over the trees ; k : close-up weight, the height asked over the bare ground fades with it
    const bas = Math.max(Y_LAC, this.sol(p.x, p.z))+1.6*m; if (k >= 1) return bas;
    let y = Math.max(bas, this.lu(this.W, p.x, p.z), this.horizon(p.x, p.z)-.6*(1-liss(60*m, 140*m, Math.hypot(vise.x-p.x, vise.z-p.z))), this.devant(p.x, p.z, vise));
    for (const [x, z, h] of TOUR) y = Math.max(y, this.devant(p.x+x, p.z+z, vise)-h);          // the tree is anticipated all around, minus the slope: the camera starts to climb before it, instead of jumping
    return y-(y-bas)*k;
  }
  // margin remaining after braking: at any moment no more than one share of it can be lost, so we stop smoothly; a negative margin (view forced out of bounds) is absorbed the same way
  frein(neuve, avant, large, dt) { if (neuve >= large) return neuve; if (avant < 0) return Math.max(neuve, avant*Math.exp(-4*dt)); return neuve < avant ? Math.max(neuve, avant*Math.exp(-9*dt)) : neuve; }
  corrige(cam, ctl, dt) {
    const p = cam.position, c = ctl.target, a = this.avant, v = this.v; if (this.impose) { a.copy(p); this.m = null; return false; } const w = this.m ??= { r: RMAX-v.copy(p).sub(CENTRE).length(), y: p.y-this.besoin(p, c, this.proche(p, c)) }; let reste = false;
    const large = 1-.8*liss(.45, 1.35, p.distanceTo(c)), pr = this.proche(p, c), lo = i => CHAMP.min[i]+(EXPLORE.min[i]-CHAMP.min[i])*pr, hi = i => CHAMP.max[i]+(EXPLORE.max[i]-CHAMP.max[i])*pr;          // from far away, the aimed point comes back towards the castle : it stays at the centre of the image ; close up it may go into the forest
    for (const [i, k] of ['x', 'y', 'z'].entries()) { const o = CENTRE[k], t = va(c[k], Math.min(c[k] < o && k === 'y' ? -.17 : 9, o+(lo(i)-o)*large), o+(hi(i)-o)*large), d = t-c[k]; if (d) { const g = Math.abs(d) < .02 ? d : d*(1-Math.exp(-6*dt)); c[k] += g; if (k !== 'y') p[k] += g; reste ||= g !== d; } }
    v.copy(p).sub(CENTRE); const R = RMAX, r = v.length(), k = this.frein(R-r, w.r, .12, dt); if (k > R-r) { p.copy(CENTRE).addScaledVector(v, (R-k)/r); } w.r = k; reste ||= k < -1e-3;
    this.murs(p, a);
    this.ecarte(p); const b = this.besoin(p, c, pr), y = this.frein(p.y-b, w.y, 10*m, dt); p.y = b+y; w.y = y; reste ||= y < -m/4; this.ecarte(p); a.copy(p); cam.lookAt(c); return reste;
  }
  // walls and roofs: advance in steps of one meter from the previous place; a wall stops a head-on step and lets it slide along
  murs(p, a) { const dx = p.x-a.x, dz = p.z-a.z, dy = p.y-a.y, n = Math.min(400, Math.ceil(Math.hypot(dx, dz)/(.8*m))), gene = (x, z, y) => this.toit(x, z)+1*m-y; if (n && gene(a.x, a.z, a.y) <= 1e-6) { let x = a.x, z = a.z; for (let i = 1; i <= n; i++) { const y = a.y+dy*i/n, h = gene(x+dx/n, z+dz/n, y); if (h < 2*m) { x += dx/n; z += dz/n; if (h > 0 && a.y+dy*i/n+h > p.y) p.y = a.y+dy*i/n+h; } else if (gene(x+dx/n, z, y) < 0) x += dx/n; else if (gene(x, z+dz/n, y) < 0) z += dz/n; else break; } p.x = x; p.z = z; } const g = gene(p.x, p.z, p.y); if (g > 0 && gene(a.x, a.z, a.y) <= 1e-6) p.y += g; }
  // views with their own orbit limits (app.js serre) : no height rules, but never in a wall, under the ground or in a tree
  garde(cam, ctl) { const p = cam.position, a = this.avant; if (this.impose) { a.copy(p); return; } this.murs(p, a); p.y = Math.max(p.y, Math.max(Y_LAC, this.sol(p.x, p.z))+1.2*m); this.ecarte(p); a.copy(p); cam.lookAt(ctl.target); }
}
