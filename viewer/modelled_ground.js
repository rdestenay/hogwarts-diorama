// Modelled ground for the "blue" cells of sol_cible (test page only). Heights come from outils/sol_bleu.py (sol_bleu.bin, same grid as the near terrain).
// The surface is a fine mesh drawn with the terrain material (same painted masks, so same look) ; the terrain is sunk under it, except along the green border where both meet.
import { THREE } from './common.js';
const S = 293, SOUS = 3/S, BORD = 6, LEVE = .04/S;
let G = null;
export async function chargeSolBleu() {
  if (new URLSearchParams(location.search).get('solbleu') === '0') return G = null;
  // built page (outils/compresse_bin.py) : compressed copies named after their content, listed in J.dfl ; the raw file otherwise
  const J = await fetch('modelled_ground.json').then(r => r.ok ? r.json() : null, () => null), brut = n => fetch(n + '.bin').then(r => r.ok ? r.arrayBuffer() : null, () => null);
  const lit = async n => { const z = J?.dfl?.[n]; if (z && typeof DecompressionStream !== 'undefined') try { const r = await fetch(z[0]); if (r.ok) { const b = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); if (b.byteLength === z[1]) return b; } } catch {} return brut(n); };
  const [a, dr, ba] = await Promise.all(['sol_bleu', 'sol_bleu_maille', 'sol_baisse'].map(lit));
  if (!J || !a || !dr || a.byteLength !== 4*J.n[0]*J.n[1]) return G = null;
  const sol = new Float32Array(a), [nz, nx] = J.n, d = new Uint8Array(nz*nx).fill(255);
  // distance (cells, chessboard) to the outside of the blue zone, up to BORD
  let f = []; for (let q = 0; q < nz*nx; q++) if (!(sol[q] === sol[q])) d[q] = 0;
  for (let k = 1; k <= BORD; k++) for (let i = 1; i < nz-1; i++) for (let j = 1; j < nx-1; j++) { const q = i*nx+j; if (d[q] !== 255) continue; let v = false; for (let a = -1; a <= 1 && !v; a++) for (let b = -1; b <= 1; b++) if (d[q+a*nx+b] === k-1) { v = true; break; } if (v) d[q] = k; }
  return G = { ...J, sol, d, maille: new Uint8Array(dr), baisse: ba && ba.byteLength === a.byteLength ? new Float32Array(ba) : null };
}
// terrain heights (Af float, H quantised) go under the surface inside the blue zone ; returns the heights of the surface, completed by the terrain outside
export function enfonceTerrain(m, d) {
  if (!G || m.n[0] !== G.n[0] || m.n[1] !== G.n[1]) return G = null;
  const { sol, baisse } = G, H = d.H, Af = d.Af;
  // cliff lowered where a wall shows down to its foot in the film (outils/falaise_baisse.py)
  if (baisse) for (let q = 0; q < baisse.length; q++) if (baisse[q] < Af[q]) { Af[q] = baisse[q]; H[q] = Math.min(65535, Math.max(0, Math.round((Af[q]-m.h0)/m.hk))); }
  const dess = Af.slice();
  for (let q = 0; q < sol.length; q++) { const s = sol[q]; if (!(s === s)) continue; dess[q] = s+LEVE; const h = s-SOUS*Math.min(1, Math.max(0, G.d[q]-1)/(BORD-1)); Af[q] = Math.min(Af[q], h); H[q] = Math.min(65535, Math.max(0, Math.round((Af[q]-m.h0)/m.hk))); }
  G.dess = dess;
}
export const hauteursSolBleu = () => G?.dess ?? null;
// true inside the modelled ground : no rock block there
export const dansSolBleu = (x, z) => { if (!G) return false; const i = Math.floor((z-G.Z0)/G.PAS), j = Math.floor((x-G.X0)/G.PAS), s = i < 0 || j < 0 || i >= G.n[0] || j >= G.n[1] ? NaN : G.sol[i*G.n[1]+j]; return s === s; };
// ground height used by trees and the camera : the surface where there is one
export function hauteurSol(x, z, h) {
  if (!G) return h; const i = Math.floor((z-G.Z0)/G.PAS), j = Math.floor((x-G.X0)/G.PAS);
  if (i < 0 || j < 0 || i >= G.n[0] || j >= G.n[1]) return h; const s = G.sol[i*G.n[1]+j]; return s === s ? s : h;
}
// material masks of the modelled ground (RGBA : .., earth, lawn, paving) : the painted masks, tidied. Paving is closed over gaps of about 4 m (also between the modelled paved lanes), paving stains under 140 m2 and lawn stains under 40 m2 disappear, outlines are smoothed
export function masquesSolBleu(ma0, PL) {
  if (!G) return ma0;
  // worked out in the window around the modelled ground only (about an eighth of the map) : MG cells of margin, more than the reach of the closing and of the smoothing
  const { n: [NZ, NX], X0, Z0, PAS } = G, MG = 12; let i0 = NZ, i1 = -1, j0 = NX, j1 = -1; for (let i = 0, q = 0; i < NZ; i++) for (let j = 0; j < NX; j++, q++) if (G.sol[q] === G.sol[q]) { if (i < i0) i0 = i; if (i > i1) i1 = i; if (j < j0) j0 = j; if (j > j1) j1 = j; }
  const tout = ma0.slice(); if (i1 < 0) return tout; i0 = Math.max(0, i0-MG); j0 = Math.max(0, j0-MG); i1 = Math.min(NZ-1, i1+MG); j1 = Math.min(NX-1, j1+MG);
  const nz = i1-i0+1, nx = j1-j0+1, N = nz*nx, sol = new Float32Array(N), ma = new Uint8Array(4*N); for (let i = 0; i < nz; i++) { const q = (i+i0)*NX+j0; sol.set(G.sol.subarray(q, q+nx), i*nx); ma.set(ma0.subarray(4*q, 4*(q+nx)), 4*i*nx); }
  const rect = (x0, x1, z0, z1, f) => { const a = Math.max(0, Math.round((x0-X0)/PAS)-j0), b = Math.min(nx, Math.round((x1-X0)/PAS)-j0); if (b > a) for (let i = Math.max(0, Math.round((z0-Z0)/PAS)-i0); i < Math.min(nz, Math.round((z1-Z0)/PAS)-i0); i++) f(i*nx+a, i*nx+b); };
  const out = ma.slice(), dans = q => sol[q] === sol[q], p = new Uint8Array(N);
  const dalle = (i, j) => { if (!PL) return false; const a = Math.floor((Z0+(i+i0+.5)*PAS-PL.Z0)/PL.PAS), b = Math.floor((X0+(j+j0+.5)*PAS-PL.X0)/PL.PAS); return a >= 0 && b >= 0 && a < PL.n[0] && b < PL.n[1] && PL.d[a*PL.n[1]+b] < 90; };
  // the outside counts as paving for the closing below : a narrow lawn strip caught between paving and a parapet is paved, a wide lawn keeps its edge
  for (let q = 0; q < N; q++) { if (!dans(q)) { p[q] = 1; continue; } p[q] = ma[4*q+3] > 127 || dalle(q/nx | 0, q%nx) ? 1 : 0; }
  const passe = (A, r, max) => { for (const [pas, L, K] of [[1, nx, nz], [nx, nz, nx]]) { const B = A.slice(), sk = pas === 1 ? nx : 1; for (let k = 0; k < K; k++) for (let l = 0; l < L; l++) { const q = k*sk+l*pas; if (B[q] === max) continue; for (let t = Math.max(0, l-r); t <= Math.min(L-1, l+r); t++) if (B[k*sk+t*pas] === max) { A[q] = max; break; } } } };
  const menage = (A, min) => { const vu = new Uint8Array(N), P = new Int32Array(N); for (let s0 = 0; s0 < N; s0++) { if (vu[s0] || !dans(s0)) continue; let a = 0, b = 0; P[b++] = s0; vu[s0] = 1; const c = A[s0]; while (a < b) { const q = P[a++], j = q%nx; for (const v of [j ? q-1 : -1, j < nx-1 ? q+1 : -1, q-nx, q+nx]) if (v >= 0 && v < N && !vu[v] && dans(v) && A[v] === c) { vu[v] = 1; P[b++] = v; } } if (b < (c ? min : min*.3)) for (let k = 0; k < b; k++) A[P[k]] = 1-c; } };
  passe(p, 4, 1); passe(p, 4, 0); for (let q = 0; q < N; q++) if (!dans(q)) p[q] = ma[4*q+3] > 127 ? 1 : 0;
  menage(p, 1200);
  const boite = (L, v) => { for (const [x0, x1, z0, z1] of L ?? []) rect(x0, x1, z0, z1, (a, b) => p.fill(v, a, b)); };
  boite(G.pave0, 1); boite(G.herbe2, 0);
  for (const [x0, x1, z0, z1] of G.herbe ?? []) rect(x0, x1, z0, z1, (a, b) => p.fill(0, a, b));
  const flou = (A, r) => { let F = Float32Array.from(A); for (let t = 0; t < 2; t++) for (const [pas, L, K] of [[1, nx, nz], [nx, nz, nx]]) { const B = F.slice(), sk = pas === 1 ? nx : 1; for (let k = 0; k < K; k++) { let s = 0; for (let l = -r; l < L; l++) { if (l+r < L) s += B[k*sk+(l+r)*pas]; if (l-r-1 >= 0) s -= B[k*sk+(l-r-1)*pas]; if (l >= 0) F[k*sk+l*pas] = s/(2*r+1); } } } return F; }, P2 = flou(p.map((v, q) => dans(q) ? v : 0), 2), PD = flou(p.map((v, q) => dans(q) ? 1 : 0), 2); for (let q = 0; q < N; q++) if (PD[q] > 0) P2[q] = Math.min(1, P2[q]/PD[q]);
  for (const [x0, x1, z0, z1] of G.pave ?? []) rect(x0, x1, z0, z1, (a, b) => P2.fill(1, a, b));
  for (let q = 0; q < N; q++) if (dans(q)) { const g = 255*(1-P2[q]); out[4*q+3] = Math.round(255*P2[q]); out[4*q+1] = 0; out[4*q] = Math.min(out[4*q], g); out[4*q+2] = Math.min(out[4*q+2], g); }
  for (const [x0, x1, z0, z1] of G.herbe2 ?? []) rect(x0, x1, z0, z1, (a, b) => { for (let q = a; q < b; q++) out.set([255, 0, 90, 0], 4*q); });
  for (let i = 0; i < nz; i++) tout.set(out.subarray(4*i*nx, 4*(i+1)*nx), 4*((i+i0)*NX+j0)); return tout;
}
// mesh : one quad per drawn cell (sol_bleu_maille.bin) ; the material reads the height from its uH texture, position holds the grid indices. Near the outside (value 2) a steep quad would hang on the outer face of a wall : not drawn
// Cut in tiles of TU cells, each with its own box : only the tiles in the field of view are drawn (same quads, same vertices, so the same image)
const TU = 150, EC = .03/S, EB = .005/S, PRESF = .1;          // light ground (low quality) : 2 x 2 and 4 x 4 cells become one quad where the surface stays within 3 cm of it, 5 mm on its rim (no slit) ; full mesh within PRESF (30 m) of the camera
// first drawing indices of each tile : full mesh, then light mesh
export function allegeSolBleu(o, cam, oui) { if (o) for (const m of o.children) { const u = m.userData, k = oui && m.geometry.boundingBox.distanceToPoint(cam.position) > PRESF ? 1 : 0; if (u.k !== k) { u.k = k; m.geometry.setDrawRange(k ? u.n : 0, k ? u.l : u.n); } } }
export function maillageSolBleu(mat) {
  if (!G) return null;
  const { maille, dess, n: [nz, nx], X0, Z0, PAS } = G, raide = q => { const a = dess[q], b = dess[q+1], c = dess[q+nx], e = dess[q+nx+1]; return Math.max(a, b, c, e)-Math.min(a, b, c, e) > 1/S; }, b = q => maille[q], ix = new Int32Array(nz*nx).fill(-1), o = new THREE.Group(); o.name = 'sol_bleu'; o.matrixAutoUpdate = false;
  const plat = (i, j, s, Q) => { for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) if (!Q.has((i+a)*nx+j+b)) return false; const h = (a, b) => dess[(i+a)*nx+j+b], A = h(0, 0), C = h(s, 0), E = h(s, s), F = h(0, s);
    for (let a = 0; a <= s; a++) for (let b = 0; b <= s; b++) { const u = a/s, w = b/s, p = u >= w ? A+u*(C-A)+w*(E-C) : A+w*(F-A)+u*(E-F); if (Math.abs(h(a, b)-p) > (a === 0 || b === 0 || a === s || b === s ? EB : EC)) return false; } return true; };
  for (let I0 = 0; I0 < nz-1; I0 += TU) for (let J0 = 0; J0 < nx-1; J0 += TU) {
    const P = [], I = [], vus = [], Q = new Map(), LE = []; let lo = 1e9, hi = -1e9; const v = (i, j) => { const q = i*nx+j; if (ix[q] < 0) { ix[q] = P.length/3; vus.push(q); P.push(i, j, 0); const h = dess[q]; if (h < lo) lo = h; if (h > hi) hi = h; } return ix[q]; };
    for (let i = I0; i < Math.min(nz-1, I0+TU); i++) for (let j = J0; j < Math.min(nx-1, J0+TU); j++) { const q = i*nx+j; if (!b(q) || !b(q+1) || !b(q+nx) || !b(q+nx+1)) continue; if (maille[q] === 2 && raide(q)) continue; const a = v(i, j), c = v(i+1, j), e = v(i+1, j+1), f = v(i, j+1); I.push(a, c, e, a, e, f); Q.set(q, 1); }
    for (const s of [4, 2]) for (let i = Math.ceil(I0/s)*s; i+s <= Math.min(nz-1, I0+TU); i += s) for (let j = Math.ceil(J0/s)*s; j+s <= Math.min(nx-1, J0+TU); j += s) if (plat(i, j, s, Q)) { for (let a = 0; a < s; a++) for (let b = 0; b < s; b++) Q.delete((i+a)*nx+j+b); const a = v(i, j), c = v(i+s, j), e = v(i+s, j+s), f = v(i, j+s); LE.push(a, c, e, a, e, f); }
    for (const q of Q.keys()) { const i = Math.floor(q/nx), j = q%nx, a = v(i, j), c = v(i+1, j), e = v(i+1, j+1), f = v(i, j+1); LE.push(a, c, e, a, e, f); }
    for (const q of vus) ix[q] = -1; if (!I.length) continue;
    const g = new THREE.BufferGeometry(), k = P.length/3, p = new THREE.BufferAttribute(new Float32Array(P), 3);
    g.setAttribute('position', p); g.setAttribute('normal', p); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(2*k), 2)); g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(k).fill(16), 1)); g.setIndex(new THREE.BufferAttribute(new Uint16Array(I.concat(LE)), 1)); g.setDrawRange(0, I.length);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(X0+J0*PAS, lo-SOUS, Z0+I0*PAS), new THREE.Vector3(X0+(J0+TU+1)*PAS, hi+SOUS, Z0+(I0+TU+1)*PAS)); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = new THREE.Mesh(g, mat); m.name = 'sol_bleu'; m.userData = { n: I.length, l: LE.length, k: 0 }; m.receiveShadow = true; m.matrixAutoUpdate = false; m.raycast = () => {}; o.add(m);
  }
  o.geometry = { dispose() { for (const m of o.children) m.geometry.dispose(); } }; return o;          // terrain.js frees the ground through .geometry.dispose()
}
