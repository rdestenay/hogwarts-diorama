// Limites de la caméra, et cartes de hauteur qui servent aussi au vol libre.
//   const b = new Bornes(Te, await Bornes.toits(J, url));      // Te : terrain chargé (hauteur, arbres, foret) ; J, url : index du château (clé « cimes », voir tuiles.py) et son adresse
//   b.sol(x, z) relief nu ; b.toit(x, z) haut du château, -9 s'il n'y en a pas ; b.cime(x, z) haut des arbres (lissé), égal au sol sans arbre ; tout en unités de la scène (1/293 m)
//   b.besoin(p, vise) hauteur minimale de la caméra en p quand elle regarde « vise » ; b.horizon(x, z) hauteur au-dessus de laquelle relief et arbres ne cachent pas le château
//   b.corrige(cam, ctl, dt) après ctl.update() : butée douce ; renvoie vrai tant que la caméra est encore ramenée
import { THREE, Y_LAC, va, liss } from './commun.js';
export const CENTRE = new THREE.Vector3(.42, -.07, -.12), CHAMP = { min: [-.10, Y_LAC, -1.52], max: [1.42, .16, .86] };          // champ du point visé : château, stade, jardin du cours de vol, rive proche
const m = 1/293, X0 = -2, Z0 = -3, PAS = .02, NX = 260, NZ = 270, NA = 144, R0 = .4, DR = .025, NR = 90, RMAX = 2.6, PENTE = 2;
async function degonfle(r) { if (typeof DecompressionStream !== 'undefined') return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); const { unzlibSync } = await import('./lib/addons/libs/fflate.module.js'); return unzlibSync(new Uint8Array(await r.arrayBuffer())); }
const TOUR = []; for (const r of [1.2, 2.4, 3.6, 5, 6.5, 8]) for (let i = 0, n = r < 3 ? 8 : 16; i < n; i++) TOUR.push([r*m*Math.sin(2*Math.PI*i/n), r*m*Math.cos(2*Math.PI*i/n), 1.5*r*m]);
export class Bornes {
  static async toits(J, url) {          // un mètre par case, élargi d'une case et demie : la caméra garde ses distances avec les murs
    const c = J.cimes; if (!c) return null; const r = await fetch(new URL(J.t + c.f + '.bin', new URL(url, location.href))); if (!r.ok) return null; const z = await degonfle(r), [nz, nx] = c.n, N = nz*nx; let H = new Uint16Array(N); for (let i = 0; i < nz; i++) { let g = 0; for (let j = 0; j < nx; j++) { const q = i*nx+j; g = g+(z[q] | z[N+q] << 8) & 65535; H[q] = g; } }
    for (const d of [1, nx]) { const B = new Uint16Array(N); for (let q = 0; q < N; q++) B[q] = Math.max(H[q], H[q-d] ?? 0, H[q+d] ?? 0); H = B; } return { ...c, H };
  }
  constructor(Te, toits) {
    this.sol = Te.hauteur; this.t = toits; const E = new Float32Array(NX*NZ), S = this.S = new Float32Array(NX*NZ).fill(-9);          // E : arbres au-dessus du sol ; S : leur sommet, par case
    for (const A of [Te.arbres, Te.foret]) for (let k = 0; k < A.length; k += 7) { if (A[k+3] < 2.5*m) continue; const x = (A[k]-X0)/PAS-.5, z = (A[k+1]-Z0)/PAS-.5, R = A[k+4]/PAS+1.5, h = A[k+2]+A[k+3]; if (x < -2 || z < -2 || x > NX+1 || z > NZ+1) continue;
      for (let i = Math.max(0, Math.ceil(z-R)); i <= Math.min(NZ-1, z+R); i++) for (let j = Math.max(0, Math.ceil(x-R)); j <= Math.min(NX-1, x+R); j++) if ((i-z)**2+(j-x)**2 <= R*R) { if (h > S[i*NX+j]) S[i*NX+j] = h; const e = h-this.sol(X0+(j+.5)*PAS, Z0+(i+.5)*PAS); if (e > E[i*NX+j]) E[i*NX+j] = e; } }
    for (const [d, n] of [[1, NX], [NX, NZ]]) { const B = E.slice(); for (let q = 0; q < E.length; q++) { const i = d === 1 ? q%NX : q/NX | 0; E[q] = .5*B[q]+.25*(B[i ? q-d : q]+B[i < n-1 ? q+d : q]); } }          // hauteur des arbres au-dessus du sol, adoucie
    this.E = E; this.avant = new THREE.Vector3(); this.impose = true; this.v = new THREE.Vector3();
    // sol et arbres, pente limitée : la caméra qui longe une falaise ou une lisière monte et descend sans à-coup
    const W = new Float32Array(NX*NZ), d = PENTE*PAS, d2 = d*Math.SQRT2; for (let i = 0, q = 0; i < NZ; i++) for (let j = 0; j < NX; j++, q++) { const e = E[q]; W[q] = Math.max(Y_LAC, this.sol(X0+(j+.5)*PAS, Z0+(i+.5)*PAS))+2*m+e+Math.min(e, 2.5*m); }
    for (let i = 1; i < NZ; i++) for (let j = 1; j < NX-1; j++) { const q = i*NX+j; W[q] = Math.max(W[q], W[q-1]-d, W[q-NX]-d, W[q-NX-1]-d2, W[q-NX+1]-d2); } for (let i = NZ-2; i >= 0; i--) for (let j = NX-2; j > 0; j--) { const q = i*NX+j; W[q] = Math.max(W[q], W[q+1]-d, W[q+NX]-d, W[q+NX+1]-d2, W[q+NX-1]-d2); } this.W = W;
    // horizon : par direction et distance, pente de la ligne qui passe au-dessus de tout ce qui pourrait cacher le château
    const H = this.H = new Float32Array(NA*NR).fill(-9); for (let a = 0; a < NA; a++) { const c = Math.cos(2*Math.PI*a/NA), z = Math.sin(2*Math.PI*a/NA); let h = -9; for (let k = 0; k < NR; k++) { for (let q = R0+(k-1)*DR; q < R0+k*DR-1e-6; q += DR/3) if (q > .3) h = Math.max(h, (this.cime(CENTRE.x+q*z, CENTRE.z+q*c)+2*m-CENTRE.y)/q); H[a*NR+k] = h; } }
    for (let t = 0; t < 2*NA; t++) for (let k = 0; k < NR; k++) { const a = t%NA; H[a*NR+k] = Math.max(H[a*NR+k], H[(a+NA-1)%NA*NR+k]-.02); } for (let t = 2*NA; t > 0; t--) for (let k = 0; k < NR; k++) { const a = t%NA; H[a*NR+k] = Math.max(H[a*NR+k], H[(a+1)%NA*NR+k]-.02); }
  }
  lu(E, x, z) { const a = va((x-X0)/PAS-.5, 0, NX-1.001), b = va((z-Z0)/PAS-.5, 0, NZ-1.001), j = Math.floor(a), i = Math.floor(b), u = a-j, v = b-i, q = i*NX+j; return (E[q]*(1-u)+E[q+1]*u)*(1-v)+(E[q+NX]*(1-u)+E[q+NX+1]*u)*v; }
  horizon(x, z) { const dx = x-CENTRE.x, dz = z-CENTRE.z, r = Math.hypot(dx, dz), k = va((r-R0)/DR, 0, NR-1.001); if (r <= R0) return -9; const a = (Math.atan2(dx, dz)/(2*Math.PI)*NA+NA)%NA, i = Math.floor(a), f = a-i, n = Math.floor(k), g = k-n, H = this.H, h = i => H[i%NA*NR+n]*(1-g)+H[i%NA*NR+n+1]*g; return CENTRE.y+r*(h(i)*(1-f)+h(i+1)*f)-(1-liss(R0, R0+.12, r))*.3; }
  arbre(x, z) { return this.lu(this.E, x, z); }
  sommet(x, z) { const j = Math.floor((x-X0)/PAS), i = Math.floor((z-Z0)/PAS); return i < 0 || j < 0 || i >= NZ || j >= NX ? -9 : this.S[i*NX+j]; }
  cime(x, z) { return this.sol(x, z)+this.arbre(x, z); }
  toit(x, z) { const t = this.t; if (!t) return -9; const i = Math.floor((z-t.z)/t.pas), j = Math.floor((x-t.x)/t.pas); if (i < 0 || j < 0 || i >= t.n[0] || j >= t.n[1]) return -9; const h = t.H[i*t.n[1]+j]; return h ? t.y+(h-1)*m/4 : -9; }
  // aucun arbre devant la caméra en (x, z) sur les trente premiers mètres : hauteur qu'il faut
  devant(x0, z0, vise) {
    const dx = vise.x-x0, dz = vise.z-z0, D = Math.hypot(dx, dz); let y = -9;
    for (let s = 2*m; s < 32*m; s += 1.5*m) { const f = s/D; if (f > .65) break; const x = x0+dx*f, z = z0+dz*f, a = this.arbre(x, z); if (a > .5*m) y = Math.max(y, (Math.max(this.sol(x, z)+a, this.sommet(x, z))+Math.min(a, 1.5*m)-vise.y*f)/(1-f)); }
    return y;
  }
  besoin(p, vise) {          // de près (cabane, stade, leçon de vol), on ne demande plus à voir le château par-dessus les arbres
    let y = Math.max(Math.max(Y_LAC, this.sol(p.x, p.z))+1.6*m, this.lu(this.W, p.x, p.z), this.horizon(p.x, p.z)-.6*(1-liss(60*m, 140*m, Math.hypot(vise.x-p.x, vise.z-p.z))), this.devant(p.x, p.z, vise));
    for (const [x, z, h] of TOUR) y = Math.max(y, this.devant(p.x+x, p.z+z, vise)-h);          // l'arbre est anticipé tout autour, moins la pente : la caméra commence à monter avant lui, au lieu de sauter
    return y;
  }
  // marge restante après freinage : on ne peut pas en perdre plus d'une part à chaque instant, donc on s'arrête en douceur ; une marge négative (vue imposée hors limites) se résorbe de même
  frein(neuve, avant, large, dt) { if (neuve >= large) return neuve; if (avant < 0) return Math.max(neuve, avant*Math.exp(-4*dt)); return neuve < avant ? Math.max(neuve, avant*Math.exp(-9*dt)) : neuve; }
  corrige(cam, ctl, dt) {
    const p = cam.position, c = ctl.target, a = this.avant, v = this.v; if (this.impose) { a.copy(p); this.m = null; return false; } const w = this.m ??= { r: RMAX-v.copy(p).sub(CENTRE).length(), y: p.y-this.besoin(p, c) }; let reste = false;
    const large = 1-.8*liss(.45, 1.35, p.distanceTo(c));          // de loin, le point visé revient vers le château : il reste au centre de l'image
    for (const [i, k] of ['x', 'y', 'z'].entries()) { const o = CENTRE[k], t = va(c[k], Math.min(c[k] < o && k === 'y' ? -.17 : 9, o+(CHAMP.min[i]-o)*large), o+(CHAMP.max[i]-o)*large), d = t-c[k]; if (d) { const g = Math.abs(d) < .02 ? d : d*(1-Math.exp(-6*dt)); c[k] += g; if (k !== 'y') p[k] += g; reste ||= g !== d; } }
    v.copy(p).sub(CENTRE); const R = RMAX, r = v.length(), k = this.frein(R-r, w.r, .12, dt); if (k > R-r) { p.copy(CENTRE).addScaledVector(v, (R-k)/r); } w.r = k; reste ||= k < -1e-3;
    // murs et toits : on avance par pas d'un mètre depuis la place précédente ; un mur arrête le pas de face et laisse glisser le long
    { const dx = p.x-a.x, dz = p.z-a.z, dy = p.y-a.y, n = Math.min(400, Math.ceil(Math.hypot(dx, dz)/(.8*m))), gene = (x, z, y) => this.toit(x, z)+1*m-y; if (n && gene(a.x, a.z, a.y) <= 1e-6) { let x = a.x, z = a.z; for (let i = 1; i <= n; i++) { const y = a.y+dy*i/n, h = gene(x+dx/n, z+dz/n, y); if (h < 2*m) { x += dx/n; z += dz/n; if (h > 0 && a.y+dy*i/n+h > p.y) p.y = a.y+dy*i/n+h; } else if (gene(x+dx/n, z, y) < 0) x += dx/n; else if (gene(x, z+dz/n, y) < 0) z += dz/n; else break; } p.x = x; p.z = z; } const g = gene(p.x, p.z, p.y); if (g > 0 && gene(a.x, a.z, a.y) <= 1e-6) p.y += g; }
    const b = this.besoin(p, c), y = this.frein(p.y-b, w.y, 10*m, dt); p.y = b+y; w.y = y; reste ||= y < -m/4; a.copy(p); cam.lookAt(c); return reste;
  }
}
