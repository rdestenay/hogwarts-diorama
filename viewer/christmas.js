// Christmas mode: a few quiet decorations on top of winter. Everything is made of light instances (one draw call per kind).
// Wreaths and garlands on a handful of doors, one decorated fir in front of the main entrance, and warm string lights on part of the firs around the castle.
// Door positions come from the walkable doors of the castle (sorties/apercu/etudiants/portes.json); nothing in the castle zones is touched.
import { THREE, U, M } from './common.js';
import * as AS from './tree_assets.js';

// x, y (floor), z, door width, door height, outward x, outward z (castle units), garland (1 = arch of lights)
const PORTES = [
  [105.9, -47.0, -31.2, .75, 4.39, .15, .68, 1],          // main entrance
  [241.0, -60.6, -31.9, 1.39, 2.21, -.47, -.65, 1],          // Great Hall
  [174.3, -103.2, 99.6, 2.0, 2.35, -.26, .91, 1],          // south gatehouse
  [132.1, -46.6, -62.2, 1.75, 4.3, -.33, .68, 0],
  [177.0, -50.4, -51.3, 1.39, 2.31, -.73, .02, 0],
  [242.3, -59.5, 1.9, 1.9, 2.0, .74, .09, 0],
  [94.0, -72.3, -178.5, 1.8, 2.34, .74, -.29, 0]
];
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), Z = V(0, 0, 1), CHATEAU = [.42, -.12];
let sd = 7; const al = () => (sd = sd*16807%2147483647)/2147483647;
const WARM = [1, .56, .22];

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
  // firs around the castle: a third of the conifers within about 150 m, a spiral of warm points on each. liste : [x, y, z, hauteur, rayon] (world units)
  arbres(liste) {
    if (this.firs) { this.groupe.remove(this.firs); this.firs.geometry.dispose(); this.firs.dispose(); this.firs = null; }
    this.lampesA = [];
    let n = 0; for (const [x, y, z, H, R] of liste) { if (Math.hypot(x-CHATEAU[0], z-CHATEAU[1]) > 150*M || H < 6*M) continue; if (((n++*2654435761)>>>0)/4294967296 > .34) continue;
      const N = Math.round(10+H/M*.9); for (let i = 0; i < N; i++) { const f = .14+.7*i/N, a = i*.9+x*50, r = R*.78*Math.pow(1-f, .9)+.5*M; this.lampesA.push(V(x+Math.cos(a)*r, y+f*H, z+Math.sin(a)*r)); } if (this.lampesA.length > 2200) break; }
    this.firs = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), this.matL, this.lampesA.length + this.lampes.length); this.firs.frustumCulled = false; this.firs.raycast = () => {};
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = .17*M; let i = 0;
    for (const l of this.lampes) { m.compose(l[0], q, V(e*l[1], e*1.2*l[1], e*l[1])); this.firs.setMatrixAt(i++, m); }
    this.etoileI = this.lampes.indexOf(this.etoile);
    { const p = this.etoile[0], b = .55*M; m.compose(p.clone().addScaledVector(UP, .3*M), q, V(b, b*1.5, b*.4)); this.firs.setMatrixAt(this.etoileI, m); }
    this.nPorte = i; for (const p of this.lampesA) { const f = .17*M; m.compose(p, q, V(f, f*1.2, f)); this.firs.setMatrixAt(i++, m); }
    this.groupe.add(this.firs); this.firs.instanceMatrix.needsUpdate = true;
  }
  // k : 0 winter, 1 Christmas (eased by the page) ; nuit : 0 day, 1 night. Lights are almost invisible by day, soft at dusk, warm at night. No flicker.
  maj(k, nuit) {
    const v = k > .5, change = v !== this.groupe.visible; this.k = k; this.groupe.visible = v; if (!v) return change;
    const i = .12+.62*Math.pow(nuit, 1.3); this.matL.color.setRGB(WARM[0]*i, WARM[1]*i, WARM[2]*i); return change;
  }
}
