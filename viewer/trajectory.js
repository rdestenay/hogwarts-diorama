// Camera flight from one view to the other: Bézier curve that climbs at the start, passes above the roofs, the terrain and the trees
// (maps from bounds.js), then comes down towards the arrival point.
// The view turns once, the shortest way, from the first heading to the last : never a looked-at point, which would whirl when the camera passes close to it.
//   const t = trajet(bornes, P0, q0, P1, q1, site)   // P : positions, q : orientations, site : place to face when both ways round are as long ; t.pos(u), t.oriente(u, q), t.duree (s), t.ok
import { THREE, Y_LAC, va } from './common.js';
import { passage } from './passageways.js';
const m = 1/293, MARGE = 5*m;
// height below which the camera must not go at (x, z)
export function plancher(b, x, z) { return Math.max(Math.max(Y_LAC, b.sol(x, z))+6*m, Math.max(b.cime(x, z), b.sommet(x, z))+MARGE, b.toit(x, z)+MARGE); }
const lisse = u => u*u*u*(u*(u*6-15)+10);          // smooth start and arrival (first and second derivatives zero)
// under a roof (tunnel, stand): exit point on the axis of the view, in the open; the camera enters or leaves it in a straight line
const axe = (P, T) => new THREE.Vector3(T.x-P.x, 0, T.z-P.z).normalize();
function abri(b, P, T, force = false) { if (!force && b.toit(P.x, P.z) < P.y-.5*m) return null; const d = axe(P, T); for (let k = 2; k < 80; k++) { const q = P.clone().addScaledVector(d, k*m); if (b.toit(q.x, q.z) < q.y-1.5*m) { const o = P.clone().addScaledVector(d, (k+25)*m); o.y = Math.max(o.y, b.sol(o.x, o.z)+2*m); return o; } } return null; }
// heading, pitch and roll of an orientation (order Y, X, Z)
const angles = q => new THREE.Euler().setFromQuaternion(q, 'YXZ'), tour = a => a-2*Math.PI*Math.round(a/(2*Math.PI));
// flight along a real way (passages.js : arch, porch, cloister bay). The view holds one heading on the way, the one of the longest leg, when that costs little turning ;
// otherwise it turns once, the shortest way, from the first heading to the last (two views that look the same way : the camera simply backs up)
function couloir(P, q0, q1) {
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i-1]+P[i].distanceTo(P[i-1])); const NP = P.length-1, L = S[NP];
  const pos = (u, o = new THREE.Vector3()) => { const s = lisse(va(u, 0, 1))*L; let lo = 0, hi = NP; while (hi-lo > 1) { const k = (lo+hi) >> 1; if (S[k] < s) lo = k; else hi = k; } return o.lerpVectors(P[lo], P[hi], S[hi] > S[lo] ? (s-S[lo])/(S[hi]-S[lo]) : 0); };
  const e0 = angles(q0), e1 = angles(q1), a = pos(.4), z = pos(.6), H = Math.atan2(a.x-z.x, a.z-z.z), d0 = tour(H-e0.y), d1 = tour(e1.y-H), dd = tour(e1.y-e0.y), via = Math.abs(d0)+Math.abs(d1) < Math.min(3.75, Math.abs(dd)+1.4), e = new THREE.Euler(0, 0, 0, 'YXZ');
  const w = (u, a, b) => lisse(va((u-a)/(b-a), 0, 1));
  const oriente = (u, o = new THREE.Quaternion()) => { const s = lisse(va(u, 0, 1)), g = w(u, 0, .6), h = w(u, .4, 1); e.set(e0.x*(1-g)+e1.x*h, via ? e0.y+d0*g+d1*h : e0.y+dd*w(u, .05, .95), e0.z*(1-s)+tour(e1.z)*s); return o.setFromEuler(e); };
  const duree = va(Math.max(1.6+L/m/12, (via ? Math.max(Math.abs(d0), Math.abs(d1))*1.875/.6 : Math.abs(dd)*1.875/.9)/(75*Math.PI/180)), 2.4, 7);
  return { pos, oriente, duree, ok: true, L, hauteur: 0, abri: [0, 1], passage: true };
}
export function trajet(b, P0, q0, P1, q1, site, force = false) {
  const voie = passage(P0, P1); if (voie) return couloir(voie, q0, q1);
  const av = (P, q) => new THREE.Vector3(0, 0, -1).applyQuaternion(q).add(P), T0 = av(P0, q0), T1 = av(P1, q1), O0 = P0, O1 = P1;
  const A0 = abri(b, P0, T0, force), A1 = abri(b, P1, T1, force), Q0 = P0, Q1 = P1; if (A0) P0 = A0; if (A1) P1 = A1;
  const D = P0.distanceTo(P1), H = new THREE.Vector3(P1.x-P0.x, 0, P1.z-P0.z), N = Math.min(600, Math.max(60, Math.ceil(D/(.8*m))));
  const C1 = new THREE.Vector3(), C2 = new THREE.Vector3(), q = new THREE.Vector3(), pt = (u, o) => { const v = 1-u; return o.set(0, 0, 0).addScaledVector(P0, v*v*v).addScaledVector(C1, 3*v*v*u).addScaledVector(C2, 3*v*u*u).addScaledVector(P1, u*u*u); };
  let a = .05*D, ok = false;          // hardly any climb when the way is clear
  for (let it = 0; it < 18 && !ok; it++) {
    C1.copy(P0).addScaledVector(H, .15); C1.y += a; C2.copy(P1).addScaledVector(H, -.15); C2.y += a;
    if (A0) { C1.copy(A0).addScaledVector(axe(Q0, T0), Math.max(30*m, .2*D)); C1.y = A0.y+a*.6; } if (A1) { C2.copy(A1).addScaledVector(axe(Q1, T1), Math.max(30*m, .2*D)); C2.y = A1.y+a*.6; }          // shelter: we arrive along the view axis, above the clearing
    let manque = 0; for (let i = 0; i <= N; i++) { const u = i/N; pt(u, q); const pl = q.distanceTo(P0) < 12*m || q.distanceTo(P1) < 12*m ? b.toit(q.x, q.z)+1*m : plancher(b, q.x, q.z); manque = Math.max(manque, pl-q.y); }          // near the ends, only walls and roofs count: the camera leaves and arrives where the view placed it
    if (manque <= 0) ok = true; else a += manque/.7+2*m;
  }
  if (!ok && !force) return trajet(b, O0, q0, O1, q1, site, true);          // no passage: we leave and arrive on the axis of the views
  // curvilinear abscissa: speed follows the smooth law along the curve, whatever its shape
  const P = []; if (A0) for (let i = 0; i < 12; i++) P.push(new THREE.Vector3().lerpVectors(Q0, A0, i/12)); for (let i = 0; i <= N; i++) P.push(pt(i/N, new THREE.Vector3())); if (A1) for (let i = 1; i <= 12; i++) P.push(new THREE.Vector3().lerpVectors(A1, Q1, i/12));
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i-1]+P[i].distanceTo(P[i-1])); const NP = P.length-1;
  const L = S[NP], pos = (u, o = new THREE.Vector3()) => { const s = lisse(va(u, 0, 1))*L; let lo = 0, hi = NP; while (hi-lo > 1) { const k = (lo+hi) >> 1; if (S[k] < s) lo = k; else hi = k; } const f = S[hi] > S[lo] ? (s-S[lo])/(S[hi]-S[lo]) : 0; return o.lerpVectors(P[lo], P[hi], f); };
  const e0 = angles(q0), e1 = angles(q1), mi = pos(.5), z = Math.atan2(mi.x-site.x, mi.z-site.z); let dy = tour(e1.y-e0.y); if (Math.abs(dy) > 2.45) { const f = Math.abs(tour(e0.y+dy/2-z)), g = Math.abs(tour(e0.y+dy/2+Math.PI-z)); if (g < f) dy -= Math.sign(dy)*2*Math.PI; }          // nearly half a turn : by the side of the castle
  let haut = 0; for (let i = 0; i <= NP; i += 4) haut = Math.max(haut, P[i].y-(P[0].y+(P[NP].y-P[0].y)*i/NP)); const pique = Math.min(.21, .5*Math.atan2(haut, .5*D+1e-6)), e = new THREE.Euler(0, 0, 0, 'YXZ');          // flying over : the view dips a little (12 degrees at most)
  const oriente = (u, o = new THREE.Quaternion()) => { const k = va(u, 0, 1), s = k*k*k*(k*(k*6-15)+10)*.5+k*k*(3-2*k)*.5; e.set(e0.x+(e1.x-e0.x)*s-pique*Math.sin(Math.PI*k)**2, e0.y+dy*s, e0.z+tour(e1.z-e0.z)*s); return o.setFromEuler(e); };
  const duree = va(Math.max(.9+1.5*Math.sqrt(L/m/300), 1.875*L/m/420, Math.abs(dy)/(62*Math.PI/180)+.5), 1.1, 4.6);          // seconds : longer when the way is long or the turn wide
  return { pos, oriente, duree, ok, L, hauteur: a, abri: [A0 ? S[12]/L : 0, A1 ? 1-(L-S[NP-12])/L : 1] };          // shelter: part of the path (in length) made in a straight line under a roof, at departure and arrival
}
