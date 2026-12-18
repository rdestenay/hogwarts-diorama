// Vol de caméra d'une vue à l'autre : courbe de Bézier qui monte au départ, passe au-dessus des toits, du relief et des arbres
// (cartes de bornes.js), puis redescend vers l'arrivée. Le regard passe par un repère proche du trajet avant de se poser sur la vue choisie.
//   const t = trajet(bornes, P0, T0, P1, T1, reperes)   // P : positions, T : points regardés, reperes : [Vector3] ; t.pos(u), t.vise(u), t.duree (s), t.ok
import { THREE, Y_LAC, va, liss } from './commun.js';
const m = 1/293, MARGE = 5*m;
// hauteur sous laquelle la caméra ne doit pas passer en (x, z)
export function plancher(b, x, z) { return Math.max(Math.max(Y_LAC, b.sol(x, z))+6*m, Math.max(b.cime(x, z), b.sommet(x, z))+MARGE, b.toit(x, z)+MARGE); }
const lisse = u => u*u*u*(u*(u*6-15)+10);          // départ et arrivée en douceur (dérivées première et seconde nulles)
// sous un toit (tunnel, tribune) : point de sortie dans l'axe de la vue, à découvert ; la caméra y entre ou en sort en ligne droite
const axe = (P, T) => new THREE.Vector3(T.x-P.x, 0, T.z-P.z).normalize();
function abri(b, P, T, force = false) { if (!force && b.toit(P.x, P.z) < P.y-.5*m) return null; const d = axe(P, T); for (let k = 2; k < 80; k++) { const q = P.clone().addScaledVector(d, k*m); if (b.toit(q.x, q.z) < q.y-1.5*m) { const o = P.clone().addScaledVector(d, (k+25)*m); o.y = Math.max(o.y, b.sol(o.x, o.z)+2*m); return o; } } return null; }
export function trajet(b, P0, T0, P1, T1, reperes = [], force = false) {
  const A0 = abri(b, P0, T0, force), A1 = abri(b, P1, T1, force), Q0 = P0, Q1 = P1; if (A0) P0 = A0; if (A1) P1 = A1;
  const D = P0.distanceTo(P1), H = new THREE.Vector3(P1.x-P0.x, 0, P1.z-P0.z), N = Math.min(600, Math.max(60, Math.ceil(D/(.8*m))));
  const C1 = new THREE.Vector3(), C2 = new THREE.Vector3(), q = new THREE.Vector3(), pt = (u, o) => { const v = 1-u; return o.set(0, 0, 0).addScaledVector(P0, v*v*v).addScaledVector(C1, 3*v*v*u).addScaledVector(C2, 3*v*u*u).addScaledVector(P1, u*u*u); };
  let a = Math.max(12*m, .16*D), ok = false;
  for (let it = 0; it < 16 && !ok; it++) {
    C1.copy(P0).addScaledVector(H, .15); C1.y += a; C2.copy(P1).addScaledVector(H, -.15); C2.y += a;
    if (A0) { C1.copy(A0).addScaledVector(axe(Q0, T0), Math.max(30*m, .2*D)); C1.y = A0.y+a*.6; } if (A1) { C2.copy(A1).addScaledVector(axe(Q1, T1), Math.max(30*m, .2*D)); C2.y = A1.y+a*.6; }          // abri : on arrive par l'axe de la vue, au-dessus du dégagé
    let manque = 0; for (let i = 0; i <= N; i++) { const u = i/N; pt(u, q); const pl = q.distanceTo(P0) < 12*m || q.distanceTo(P1) < 12*m ? b.toit(q.x, q.z)+1*m : plancher(b, q.x, q.z); manque = Math.max(manque, pl-q.y); }          // près des extrémités, seuls les murs et les toits comptent : la caméra part et arrive où la vue l'a placée
    if (manque <= 0) ok = true; else a += manque/.7+2*m;
  }
  if (!ok && !force) return trajet(b, Q0, T0, Q1, T1, reperes, true);          // aucun passage : on part et on arrive dans l'axe des vues
  // abscisse curviligne : la vitesse suit la loi lisse le long de la courbe, quelle que soit sa forme
  const P = []; if (A0) for (let i = 0; i < 12; i++) P.push(new THREE.Vector3().lerpVectors(Q0, A0, i/12)); for (let i = 0; i <= N; i++) P.push(pt(i/N, new THREE.Vector3())); if (A1) for (let i = 1; i <= 12; i++) P.push(new THREE.Vector3().lerpVectors(A1, Q1, i/12));
  const S = [0]; for (let i = 1; i < P.length; i++) S.push(S[i-1]+P[i].distanceTo(P[i-1])); const NP = P.length-1;
  const L = S[NP], pos = (u, o = new THREE.Vector3()) => { const s = lisse(va(u, 0, 1))*L; let lo = 0, hi = NP; while (hi-lo > 1) { const k = (lo+hi) >> 1; if (S[k] < s) lo = k; else hi = k; } const f = S[hi] > S[lo] ? (s-S[lo])/(S[hi]-S[lo]) : 0; return o.lerpVectors(P[lo], P[hi], f); };
  // repère : le plus proche du milieu du trajet, à l'écart du départ et de l'arrivée
  const mi = pos(.5); let R = null, dR = 1e9; for (const r of reperes) { const d = Math.hypot(r.x-mi.x, r.z-mi.z); if (d < Math.max(250*m, .45*D) && r.distanceTo(T0) > 80*m && r.distanceTo(T1) > 80*m && d < dR) { R = r; dR = d; } }
  const ici = new THREE.Vector3(), vise = (u, o = new THREE.Vector3()) => { u = va(u, 0, 1); o.lerpVectors(T0, T1, liss(.12, A1 ? .8 : .92, u)); if (R) o.lerp(R, .55*Math.sin(Math.PI*va((u-.1)/.72, 0, 1))**2);
    pos(u, ici); const h = Math.hypot(o.x-ici.x, o.z-ici.z), bas = ici.y-.84*h, w = Math.sin(Math.PI*u)**2; if (o.y < bas) o.y += (bas-o.y)*w; return o; };          // au milieu du vol, le regard ne plonge pas de plus de 40° : pas de vue à pic qui donne le vertige
  const duree = va(1.875*L*293/280, 2, 5.5);          // 2 à 5,5 s selon la longueur : vitesse de pointe (au milieu) d'au plus 280 m/s, sauf pour les plus longs trajets
  return { pos, vise, duree, ok, L, repere: R, hauteur: a, abri: [A0 ? S[12]/L : 0, A1 ? 1-(L-S[NP-12])/L : 1] };          // abri : part du trajet (en longueur) faite en ligne droite sous un toit, au départ et à l'arrivée
}
