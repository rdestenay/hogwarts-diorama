// Christmas mode: a few quiet decorations on top of winter. Everything is made of light instances (one draw call per kind).
// Wreaths and garlands on a handful of doors, one decorated fir in front of the main entrance, and warm string lights on part of the firs around the castle.
// Door positions come from the walkable doors of the castle (sorties/apercu/etudiants/portes.json); nothing in the castle zones is touched.
import { THREE, U, M } from './common.js';
import * as AS from './tree_assets.js';

// x, y (floor), z, door width, door height, outward x, outward z (castle units), garland (1 = arch of lights)
const PORTES = [          // doors of the new castle (vie/eleves/portes.py)
  [103.8, -48.64, -23.8, 3.1, 4.4, 0, 1, 1],          // main entrance : arch of the porch
  [81.52, -53.3, -109.59, 1.96, 3.29, -.69, -.72, 1],          // court of the animals, door of the north wing
  [142.3, -48.7, -100.6, 2.6, 4.2, 1, .05, 1],          // astronomy court, west door
  [85.3, -53.3, -113.3, 1.42, 3.02, -.7, -.72, 0],
  [51.7, -53.3, -118.1, 2.0, 2.62, 1, -.02, 0],
  [309.1, -68.7, -45.2, 2.1, 3.5, .12, .99, 0]
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Z = V(0, 0, 1), CHATEAU = [.42, -.12];
let sd = 7; const al = () => (sd = sd*16807%2147483647)/2147483647;
const WARM = [1, .56, .22];
// path of a string of lights on a drawn fir (model space) : it follows the edge of each skirt, then climbs to the next one. The radius is read on the triangles of the fir, so nothing floats beside it.
const CHEMINS = new Map();
function guirlande(geo, v) {
  if (CHEMINS.has(geo)) return CHEMINS.get(geo);
  const P = geo.attributes.position.array, I = geo.index.array, NY = 60, NA = 40, R = new Float32Array(NY*NA), T = [], pt = [0, 0, 0];
  for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i]*3, I[i+1]*3, I[i+2]*3]; for (let u = 0; u <= 14; u++) for (let w = 0; w <= 14-u; w++) { const k = u/14, l = w/14, o = 1-k-l; for (let j = 0; j < 3; j++) pt[j] = P[a+j]*o+P[b+j]*k+P[c+j]*l; const y = Math.floor(pt[1]*NY), r = Math.hypot(pt[0], pt[2]), g = Math.floor((Math.atan2(pt[2], pt[0])/6.2831853+1)*NA)%NA; if (y >= 0 && y < NY && r > R[y*NA+g]) R[y*NA+g] = r; } }
  const moy = y => { let s = 0; for (let g = 0; g < NA; g++) s += R[y*NA+g]; return s/NA; }, pr = [...Array(NY)].map((_, y) => moy(y));
  for (let y = 2; y < NY-3; y++) if (pr[y] > .08 && pr[y] >= pr[y-1] && pr[y] > pr[y+1] && pr[y] >= pr[y-2] && pr[y] > pr[y+2]) T.push(y);
  const ray = (y, a) => { const f = ((a/6.2831853)%1+1)%1*NA-.5, g0 = Math.floor(f), t = f-g0, yy = Math.max(0, Math.min(NY-1, Math.floor(y*NY))); let r = 0; for (const [g, w] of [[g0, 1-t], [g0+1, t]]) { let m = 0; for (let d = -1; d < 2; d++) m = Math.max(m, R[Math.max(0, Math.min(NY-1, yy+d))*NA+(g+NA)%NA]); r += m*w; } return r; };
  const out = [], n = 26; for (let e = 0; e < T.length; e++) { const y0 = (T[e]+.7)/NY, y1 = e < T.length-1 ? (T[e+1]+.7)/NY : y0; for (let i = 0; i < n; i++) { const u = i/n, m = Math.max(0, (u-.78)/.22), y = y0+(y1-y0)*m, a = v+(e+u)*6.2831853, r = ray(y, a); if (r > .02) out.push([Math.cos(a)*r, y, Math.sin(a)*r]); } }
  CHEMINS.set(geo, out); return out;
}

export class Noel {
  constructor(scene) {
    this.groupe = new THREE.Group(); this.groupe.name = 'noel'; this.groupe.visible = false; this.k = 0;
    this.lampes = []; this.matL = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false, fog: false });
    this.vert = new THREE.MeshStandardMaterial({ color: 0x44784c, roughness: .9, flatShading: true });
    this.groupe.add(...this.portes(), ...this.sapin());
    this.firs = null; this.groupe.traverse(o => { o.raycast = () => {}; }); this.arbres([]); scene.add(this.groupe);
  }
  // door wreaths (ring of needles, a few berries) and arches of green garland with warm lights
  portes() {
    const couronnes = [], baies = [], rubans = [], tiges = [], pts = [];
    for (const [x, y, z, l, h, ox, oz, g] of PORTES) {
      const o = V(ox, 0, oz).normalize(), t = V(-o.z, 0, o.x), P = V(x, y, z).multiplyScalar(M), r = Math.min(.6, Math.max(.48, l*.3))*M, c = P.clone().addScaledVector(UP, Math.min(h*.7, 2.8)*M).addScaledVector(o, .09*M);
      const q = new THREE.Quaternion().setFromUnitVectors(Z, o);
      couronnes.push(new THREE.Matrix4().compose(c, q, V(r, r, r)));
      for (let i = 0; i < 5; i++) { const a = .4+i*1.25+al()*.3, p = c.clone().addScaledVector(t, Math.cos(a)*r).addScaledVector(UP, Math.sin(a)*r).addScaledVector(o, r*.18); baies.push(new THREE.Matrix4().compose(p, q, V(r*.12, r*.12, r*.12))); }
      rubans.push(new THREE.Matrix4().compose(c.clone().addScaledVector(UP, -r*1.05).addScaledVector(o, r*.1), q, V(r*.34, r*.30, r*.12)));
      if (!g) continue;
      const w = Math.max(l, 1.5)*.5+.12, hv = Math.min(h, 3.2), R = w, ya = hv-.1, pa = [];
      for (let i = 0; i <= 5; i++) pa.push([-w, hv*i/5*.8]);
      for (let i = 1; i < 12; i++) { const a = Math.PI-i*Math.PI/12; pa.push([Math.cos(a)*R, hv*.8+Math.sin(a)*R*.9]); }
      for (let i = 5; i >= 0; i--) pa.push([w, hv*i/5*.8]);
      const Q = pa.map(([u, v]) => P.clone().addScaledVector(t, u*M).addScaledVector(UP, v*M).addScaledVector(o, .12*M));
      for (let i = 0; i < Q.length-1; i++) { const m = new THREE.Matrix4(), d = Q[i+1].clone().sub(Q[i]), n = d.length(); m.compose(Q[i].clone().addScaledVector(d, .5), new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()), V(.09*M, n, .09*M)); tiges.push(m); }
      Q.forEach((p, i) => { if (i%2 === 0) pts.push([p.clone().addScaledVector(o, .06*M), .55]); });
    }
    const out = [];
    const mk = (geo, mat, L, ombre = false) => { const m = new THREE.InstancedMesh(geo, mat, L.length); L.forEach((a, i) => m.setMatrixAt(i, a)); m.castShadow = ombre; m.frustumCulled = false; m.instanceMatrix.needsUpdate = true; out.push(m); return m; };
    mk(new THREE.TorusGeometry(1, .26, 4, 11), this.vert, couronnes);
    mk(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x9c2f2a, roughness: .6, flatShading: true }), baies);
    mk(new THREE.OctahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x8a2a2a, roughness: .7, flatShading: true }), rubans);
    mk(new THREE.CylinderGeometry(1, 1, 1, 4, 1), this.vert, tiges);
    this.lampes.push(...pts); return out;
  }
  // one decorated fir in front of the main entrance: faceted conifer, simple baubles, string of lights, star
  sapin() {
    const out = [], [x, y, z, , , ox, oz] = PORTES[0], o = V(ox, 0, oz).normalize(), t = V(-o.z, 0, o.x), H = 15, Rm = .26*H*.95*M;
    const base = V(x, y, z).multiplyScalar(M).addScaledVector(o, 9*M).addScaledVector(t, 9*M);
    this.grand = [base.x, base.y, base.z, H*M, .26*H*M, 0];          // x, y, z, height, radius, variant: drawn by arbres.js, same model and shader as the other conifers
    const rayon = f => Rm*.82*Math.pow(Math.max(0, 1-f), .9)+.02*M, B = [], C = [], cols = [0x9c2f2a, 0xc9a24a, 0xe6dcc6, 0x9c2f2a, 0xc9a24a];
    for (let i = 0; i < 46; i++) { const f = .12+.74*al(), a = al()*6.283, r = rayon(f)*1.0, p = base.clone().addScaledVector(UP, f*H*M).add(V(Math.cos(a)*r, 0, Math.sin(a)*r)), e = .22*M; B.push(new THREE.Matrix4().compose(p, new THREE.Quaternion(), V(e, e, e))); C.push(new THREE.Color(cols[i%cols.length])); }
    const bo = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ roughness: .4, metalness: .25, flatShading: true }), B.length); B.forEach((m, i) => { bo.setMatrixAt(i, m); bo.setColorAt(i, C[i]); }); bo.frustumCulled = false; out.push(bo);
    for (let i = 0; i < 70; i++) { const f = .1+.8*i/70, a = i*.62, r = rayon(f)*1.04; this.lampes.push([base.clone().addScaledVector(UP, f*H*M).add(V(Math.cos(a)*r, 0, Math.sin(a)*r)), 1]); }
    this.etoile = [base.clone().addScaledVector(UP, (H*.995)*M), 1]; this.lampes.push(this.etoile);
    return out;
  }
  // firs around the castle: a third of the conifers within about 150 m, a cable with small warm bulbs lying on each. liste : coniferes() of arbres.js (world units)
  arbres(liste) {
    if (this.firs) { this.groupe.remove(this.firs); this.firs.geometry.dispose(); this.firs.dispose(); this.firs = null; }
    if (this.fils) { this.groupe.remove(this.fils); this.fils.geometry.dispose(); this.fils = null; }
    this.lampesA = []; const F = [];          // F : segments of the cable
    let n = 0; for (const [x, y, z, H, R, v, A, geo] of liste) { if (Math.hypot(x-CHATEAU[0], z-CHATEAU[1]) > 150*M || H < 6*M || !geo || guirlande(geo, v).length < 100) continue;          /* only the firs with at least four tiers : a single ring of bulbs looked lost on the plain cones (user, 22/12) */
      if (((n++*2654435761)>>>0)/4294967296 > .34) continue;
      const mo = (p, d) => V(x+A[0]*p[0]+A[3]*p[1]+A[6]*p[2], y+A[4]*p[1], z+A[2]*p[0]+A[5]*p[1]+A[8]*p[2]).addScaledVector(V(p[0]*A[0]+p[2]*A[6], 0, p[0]*A[2]+p[2]*A[8]).normalize(), d);
      const Q = guirlande(geo, v), W = Q.map(p => mo(p, .05*M)); let s = 0, suiv = .3*M; const pas = Math.max(1.05*M, H*.085);
      for (let i = 1; i < W.length; i++) { F.push(W[i-1], W[i]); const l = W[i].distanceTo(W[i-1]); while (suiv <= s+l) { this.lampesA.push(W[i-1].clone().lerp(W[i], (suiv-s)/l)); suiv += pas; } s += l; } if (this.lampesA.length > 5200) break; }
    if (F.length) { const P = new Float32Array(F.length*3); F.forEach((p, i) => p.toArray(P, 3*i)); this.fils = new THREE.LineSegments(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)), new THREE.LineBasicMaterial({ color: 0x16241b })); this.fils.frustumCulled = false; this.fils.raycast = () => {}; this.groupe.add(this.fils); }
    this.firs = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), this.matL, this.lampesA.length + this.lampes.length); this.firs.frustumCulled = false; this.firs.raycast = () => {};
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = .17*M; let i = 0;
    for (const l of this.lampes) { m.compose(l[0], q, V(e*l[1], e*1.2*l[1], e*l[1])); this.firs.setMatrixAt(i++, m); }
    this.etoileI = this.lampes.indexOf(this.etoile);
    { const p = this.etoile[0], b = .55*M; m.compose(p.clone().addScaledVector(UP, .3*M), q, V(b, b*1.5, b*.4)); this.firs.setMatrixAt(this.etoileI, m); }
    this.nPorte = i; for (const p of this.lampesA) { const f = .115*M; m.compose(p, q, V(f, f*1.25, f)); this.firs.setMatrixAt(i++, m); }
    this.groupe.add(this.firs); this.firs.instanceMatrix.needsUpdate = true;
  }
  // k : 0 winter, 1 Christmas (eased by the page) ; nuit : 0 day, 1 night. Lights are small and pale by day, soft at dusk, warm at night. No flicker.
  maj(k, nuit) {
    const v = k > .5, change = v !== this.groupe.visible; this.k = k; this.groupe.visible = v; if (!v) return change;
    const j = Math.pow(nuit, 1.3), i = .12+.62*j, d = 1-j; this.matL.color.setRGB(WARM[0]*i+.62*d, WARM[1]*i+.50*d, WARM[2]*i+.30*d); return change;
  }
}
