// Ways through the Astronomy Courtyard for the camera flights (trajet.js). The roof map it uses is a height map : an arch is a solid block there, so a flight could only go over it.
//   const L = passage(P0, P1)   // points to follow from P0 to P1 (scene units), or null when the two places are not joined by one of these ways
// Local frame of zones/cour_astronomie.py, in metres : +X the garden, +Z the Hufflepuff / Gryffindor front, y = 0 at the paving. To redo if the courtyard moves.
import { THREE } from './common.js';
const m = 1/293, C = [.5411, -.1618, -.2776], A = 154*Math.PI/180, c = Math.cos(A), s = Math.sin(A);
const monde = ([x, y, z]) => new THREE.Vector3(C[0]+(x*c-z*s)*m, C[1]+y*m, C[2]+(x*s+z*c)*m);
const local = P => { const x = (P.x-C[0])/m, z = (P.z-C[2])/m; return [x*c+z*s, (P.y-C[1])/m, -x*s+z*c]; };
const N = {
  hall: [0, 2.1, -8.6], cour: [2.4, 2.5, 0], arche: [11.9, 2.8, .2], jardin: [18.4, 2.6, -2.2], pelouse: [24.6, 2.3, -9.6],
  baie: [25.75, 1.75, -15.3], cloitre: [26.5, 1.55, -16.9],          // the open bay between the two pots
  fenetre: [16.9, 1.6, -17.11], seuil: [19.1, 1.68, -16.82], allee: [19.8, 1.9, -13.2],          // middle light of the window that faces the twisted tree
};
const LIENS = [['hall', 'cour'], ['cour', 'arche'], ['arche', 'jardin'], ['jardin', 'pelouse'], ['pelouse', 'baie'], ['baie', 'cloitre'], ['jardin', 'allee'], ['allee', 'pelouse'], ['allee', 'seuil'], ['seuil', 'fenetre']];
const dist = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1], a[2]-b[2]);
// where a place joins the ways
function acces(p) {
  const [x, y, z] = p; if (y < 0 || y > 13) return null;
  if (Math.abs(x) < 4.6 && z > -17 && z < -10 && y < 7) return 'hall';
  if (Math.abs(x) < 10.1 && Math.abs(z) <= 10 && y < 8.5) return 'cour';
  if (x >= 10.1 && x < 13.8 && Math.abs(z) < 6.5 && y < 6) return 'arche';
  if (dist(p, [16.1, 1.5, -17.8]) < 2) return 'fenetre'; if (dist(p, [27.7, 1.5, -18.8]) < 2) return 'cloitre';
  if (x > 14.2 && x < 31 && z > -11.5+Math.max(0, 18-x)*2 && z < 1.5 && !(x < 18 && z < -7)) return x < 22.5 ? 'jardin' : 'pelouse';
  return null;
}
export function passage() { return null; }          // the ways of the old Astronomy Courtyard : off, to be traced again on the new one
function ancien(P0, P1) {
  const p = local(P0), q = local(P1), a = acces(p), b = acces(q); if (!a || !b || a === b) return null;
  const D = { [a]: 0 }, V = {}, F = new Set(Object.keys(N)); while (F.size) { let k = null; for (const n of F) if (D[n] !== undefined && (k === null || D[n] < D[k])) k = n; if (k === null || k === b) break; F.delete(k); for (const l of LIENS) if (l.includes(k)) { const n = l[0] === k ? l[1] : l[0], d = D[k]+dist(N[k], N[n]); if (D[n] === undefined || d < D[n]) { D[n] = d; V[n] = k; } } }
  if (D[b] === undefined) return null; const L = [b]; while (L[0] !== a) L.unshift(V[L[0]]);
  // an end already past its first gate does not go back to it
  const R = L.map(n => N[n]); if (R.length > 1 && dist(p, R[1]) < dist(R[0], R[1])) R.shift(); if (R.length > 1 && dist(q, R[R.length-2]) < dist(R[R.length-1], R[R.length-2])) R.pop();
  // polyline every 25 cm, corners rounded by a moving average that keeps both ends
  const T = [p, ...R, q], E = []; for (let i = 0; i < T.length-1; i++) { const n = Math.max(1, Math.round(dist(T[i], T[i+1])/.25)); for (let k = 0; k < n; k++) E.push(T[i].map((v, j) => v+(T[i+1][j]-v)*k/n)); } E.push(q);
  let G = E; for (let t = 0; t < 3; t++) G = G.map((v, i) => { const r = Math.min(5, i, G.length-1-i), o = [0, 0, 0]; for (let k = i-r; k <= i+r; k++) for (let j = 0; j < 3; j++) o[j] += G[k][j]/(2*r+1); return o; });
  return G.map(monde);
}
