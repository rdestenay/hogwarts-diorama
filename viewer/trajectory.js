// Camera flight from one view to the other: Bézier curve that climbs at the start, passes above the roofs, the terrain and the trees
// (maps of bornes.js), then descends towards the arrival. The gaze passes through a point near the path before settling on the chosen view.
//   const t = trajet(bornes, P0, T0, P1, T1, reperes)   // P: positions, T: look-at points, reperes: [Vector3] ; t.pos(u), t.vise(u), t.duree (s), t.ok
import { THREE, Y_LAC, va, liss } from './common.js';
const m = 1/293, MARGE = 5*m;
// height below which the camera must not go at (x, z)
export function plancher(b, x, z) { return Math.max(Math.max(Y_LAC, b.sol(x, z))+6*m, Math.max(b.cime(x, z), b.sommet(x, z))+MARGE, b.toit(x, z)+MARGE); }
const lisse = u => u*u*u*(u*(u*6-15)+10);          // smooth start and arrival (first and second derivatives zero)
// under a roof (tunnel, stand): exit point on the axis of the view, in the open; the camera enters or leaves it in a straight line
const axe = (P, T) => new THREE.Vector3(T.x-P.x, 0, T.z-P.z).normalize();
function abri(b, P, T, force = false) { if (!force && b.toit(P.x, P.z) < P.y-.5*m) return null; const d = axe(P, T); for (let k = 2; k < 80; k++) { const q = P.clone().addScaledVector(d, k*m); if (b.toit(q.x, q.z) < q.y-1.5*m) { const o = P.clone().addScaledVector(d, (k+25)*m); o.y = Math.max(o.y, b.sol(o.x, o.z)+2*m); return o; } } return null; }
export function trajet(b, P0, T0, P1, T1, reperes = [], force = false) {
  const A0 = abri(b, P0, T0, force), A1 = abri(b, P1, T1, force), Q0 = P0, Q1 = P1; if (A0) P0 = A0; if (A1) P1 = A1;
  const D = P0.distanceTo(P1), H = new THREE.Vector3(P1.x-P0.x, 0, P1.z-P0.z), N = Math.min(600, Math.max(60, Math.ceil(D/(.8*m))));
  const C1 = new THREE.Vector3(), C2 = new THREE.Vector3(), q = new THREE.Vector3(), pt = (u, o) => { const v = 1-u; return o.set(0, 0, 0).addScaledVector(P0, v*v*v).addScaledVector(C1, 3*v*v*u).addScaledVector(C2, 3*v*u*u).addScaledVector(P1, u*u*u); };
  let a = Math.max(12*m, .16*D), ok = false;
  for (let it = 0; it < 16 && !ok; it++) {
    C1.copy(P0).addScaledVector(H, .15); C1.y += a; C2.copy(P1).addScaledVector(H, -.15); C2.y += a;
    if (A0) { C1.copy(A0).addScaledVector(axe(Q0, T0), Math.max(30*m, .2*D)); C1.y = A0.y+a*.6; } if (A1) { C2.copy(A1).addScaledVector(axe(Q1, T1), Math.max(30*m, .2*D)); C2.y = A1.y+a*.6; }          // shelter: we arrive along the view axis, above the clearing
    let manque = 0; for (let i = 0; i <= N; i++) { const u = i/N; pt(u, q); const pl = q.distanceTo(P0) < 12*m || q.distanceTo(P1) < 12*m ? b.toit(q.x, q.z)+1*m : plancher(b, q.x, q.z); manque = Math.max(manque, pl-q.y); }          // near the ends, only walls and roofs count: the camera leaves and arrives where the view placed it
    if (manque <= 0) ok = true; else a += manque/.7+2*m;
  }
  if (!ok && !force) return trajet(b, Q0, T0, Q1, T1, reperes, true);          // no passage: we leave and arrive on the axis of the views
  // curvilinear abscissa: speed follows the smooth law along the curve, whatever its shape
  const P = []; if (A0) for (let i = 0; i < 12; i++) P.push(new THREE.Vector3().lerpVectors(Q0, A0, i/12)); for (let i = 0; i <= N; i++) P.push(pt(i/N, new THREE.Vector3())); if (A1) for (let i = 1; i <= 12; i++) P.push(new THREE.Vector3().lerpVectors(A1, Q1, i/12));
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i-1]+P[i].distanceTo(P[i-1])); const NP = P.length-1;
  const L = S[NP], pos = (u, o = new THREE.Vector3()) => { const s = lisse(va(u, 0, 1))*L; let lo = 0, hi = NP; while (hi-lo > 1) { const k = (lo+hi) >> 1; if (S[k] < s) lo = k; else hi = k; } const f = S[hi] > S[lo] ? (s-S[lo])/(S[hi]-S[lo]) : 0; return o.lerpVectors(P[lo], P[hi], f); };
  // landmark: the one closest to the middle of the path, away from the start and the end
  const mi = pos(.5); let R = null, dR = 1e9; for (const r of reperes) { const d = Math.hypot(r.x-mi.x, r.z-mi.z); if (d < Math.max(250*m, .45*D) && r.distanceTo(T0) > 80*m && r.distanceTo(T1) > 80*m && d < dR) { R = r; dR = d; } }
  const ici = new THREE.Vector3(), vise = (u, o = new THREE.Vector3()) => { u = va(u, 0, 1); o.lerpVectors(T0, T1, liss(.12, A1 ? .8 : .92, u)); if (R) o.lerp(R, .55*Math.sin(Math.PI*va((u-.1)/.72, 0, 1))**2);
    pos(u, ici); const h = Math.hypot(o.x-ici.x, o.z-ici.z), bas = ici.y-.84*h, w = Math.sin(Math.PI*u)**2; if (o.y < bas) o.y += (bas-o.y)*w; return o; };          // mid-flight, the gaze does not dip more than 40°: no steep downward view that gives vertigo
  const duree = va(1.875*L*293/280, 2, 5.5);          // 2 to 5.5 s depending on the length: peak speed (in the middle) of at most 280 m/s, except for the longest paths
  return { pos, vise, duree, ok, L, repere: R, hauteur: a, abri: [A0 ? S[12]/L : 0, A1 ? 1-(L-S[NP-12])/L : 1] };          // shelter: part of the path (in length) made in a straight line under a roof, at departure and arrival
}
