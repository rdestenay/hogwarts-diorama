// Automatic visit ("Tour"): a camera follows a closed route, slowly and at constant speed.
//   1) a full circuit around the castle (distance and height vary little, gaze on the castle)
//   2) an arc around the Quidditch stadium (looking at the pitch, players visible)
//   3) return in front of the castle, then an arc around Hagrid's hut
//   4) return to the castle, and the loop starts again.
// The route is a smooth curve (Catmull-Rom) through waypoints, sampled once and for all. The height is taken above the terrain, the trees and the roofs
// (same maps as the camera flights: trajet.js, plancher): take the maximum over a 100 m window, then smooth it over the same width, which guarantees staying above.
//   const t = new Tour({ bornes, zones, defaut }); t.s: position along the route (m), kept between two visits; t.point(P, T): position and gaze at t.s; t.avance(dt); t.longueur.
import { THREE, M } from './common.js';
import { plancher } from './trajectory.js';
const RAD = Math.PI/180, V3 = THREE.Vector3, N = 2400, FEN = 60, MARGE = 9*M;
export const VITESSE = 28;          // metres per second (castle scale): slow, constant
const centre = (z, k) => { const b = z?.[k]; return b ? new V3((b[0][0]+b[1][0])/2, (b[0][1]+b[1][1])/2, (b[0][2]+b[1][2])/2) : null; };
// moyenne glissante circulaire, demi-largeur w
function moyenne(a, w) { const n = a.length, o = new Float32Array(n); let s = 0; for (let k = -w; k <= w; k++) s += a[(k+n)%n]; for (let i = 0; i < n; i++) { o[i] = s/(2*w+1); s += a[(i+w+1)%n]-a[(i-w+n)%n]; } return o; }
function maximum(a, w) { const n = a.length, o = new Float32Array(n); for (let i = 0; i < n; i++) { let m = -1e9; for (let k = -w; k <= w; k++) m = Math.max(m, a[(i+k+n)%n]); o[i] = m; } return o; }
export class Tour {
  constructor({ bornes, zones, defaut }) {
    const C = new V3(), L = ['groupe_grande_salle', 'groupe_centre', 'groupe_astro', 'groupe_nord'].map(k => centre(zones, k)).filter(Boolean); if (L.length) { for (const p of L) C.add(p); C.multiplyScalar(1/L.length); } else C.copy(defaut); C.y = defaut.y;
    const S = centre(zones, 'groupe_quidditch'), H = zones?.repris_ancien ? new V3(1.4513, -0.2992, -.506) : null /* the hut ; that block also holds the old paths */, pol = (o, az, r, h) => new V3(o.x+Math.sin(az*RAD)*r*M, o.y+h*M, o.z+Math.cos(az*RAD)*r*M), P = [], T = [], mets = (p, t) => { P.push(p); T.push(t); };
    const cible = (dy = 24) => C.clone().add(new V3(0, dy*M, 0));
    for (let k = 0; k < 12; k++) mets(pol(C, 200+30*k, 340+28*Math.sin(k*.52), 92+22*Math.sin(k*.9+1)), cible(22+8*Math.sin(k*.7)));          // the tour of the castle
    if (S) { const g = bornes.sol(S.x, S.z), B = new V3(S.x, g, S.z), regard = B.clone().add(new V3(0, 10*M, 0)); for (const [az, r, h] of [[107, 195, 78], [150, 200, 72], [195, 200, 66], [240, 200, 68], [285, 200, 76]]) mets(pol(B, az, r, h), regard.clone()); }          // the arc around the stadium
    for (const [az, r, h] of [[250, 340, 90], [292, 335, 80], [335, 345, 84], [15, 340, 86], [50, 330, 80]]) mets(pol(C, az, r, h), cible(20));          // in front of the castle
    if (H) { const g = bornes.sol(H.x, H.z), B = new V3(H.x, g, H.z), regard = B.clone().add(new V3(0, 6*M, 0)); for (const [az, r, h] of [[0, 92, 48], [-20, 84, 38], [-55, 86, 42], [-110, 88, 44], [-150, 90, 44]] /* on the open side, south then west : in the east the wood hides the hut */) mets(pol(B, az, r, h), regard.clone()); }          // the arc around the hut
    mets(pol(C, 130, 350, 128), cible(30));          // return: above the castle, then the tour starts again
    const cp = new THREE.CatmullRomCurve3(P, true, 'centripetal'), ct = new THREE.CatmullRomCurve3(T, true, 'centripetal');
    const X = new Float32Array(N), Y = new Float32Array(N), Z = new Float32Array(N), TX = new Float32Array(N), TY = new Float32Array(N), TZ = new Float32Array(N), q = new V3(), pl = new Float32Array(N);
    for (let i = 0; i < N; i++) { cp.getPoint(i/N, q); X[i] = q.x; Y[i] = q.y; Z[i] = q.z; ct.getPoint(i/N, q); TX[i] = q.x; TY[i] = q.y; TZ[i] = q.z; pl[i] = plancher(bornes, X[i], Z[i])+MARGE; }
    const E = moyenne(maximum(pl, FEN), FEN), haut = new Float32Array(N); for (let i = 0; i < N; i++) haut[i] = Math.max(Y[i]-E[i], 0); const h2 = moyenne(haut, 14); for (let i = 0; i < N; i++) Y[i] = E[i]+h2[i];
    const S2 = new Float32Array(N+1); for (let i = 1; i <= N; i++) { const a = i-1, b = i%N; S2[i] = S2[i-1]+Math.hypot(X[b]-X[a], Y[b]-Y[a], Z[b]-Z[a]); }
    Object.assign(this, { X, Y, Z, TX, TY, TZ, S2, longueur: S2[N]/M, s: 0, actif: false, v: 1 });
  }
  // sample at distance s (in meters): linear interpolation between two neighboring samples
  point(P, T, s = this.s) {
    const { X, Y, Z, TX, TY, TZ, S2 } = this, L = S2[N], d = (((s*M)%L)+L)%L; let lo = 0, hi = N; while (hi-lo > 1) { const k = (lo+hi) >> 1; if (S2[k] <= d) lo = k; else hi = k; }
    const f = S2[hi] > S2[lo] ? (d-S2[lo])/(S2[hi]-S2[lo]) : 0, a = lo%N, b = (lo+1)%N; P.set(X[a]+(X[b]-X[a])*f, Y[a]+(Y[b]-Y[a])*f, Z[a]+(Z[b]-Z[a])*f); T.set(TX[a]+(TX[b]-TX[a])*f, TY[a]+(TY[b]-TY[a])*f, TZ[a]+(TZ[b]-TZ[a])*f); return this;
  }
  avance(dt) { this.s = (this.s+VITESSE*this.v*dt)%this.longueur; }
}
