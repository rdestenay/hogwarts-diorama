// Faceted terrain (replaces the smoothed ground): tiles with variable step (large facets on the flats), per-face normal, sharp grass/rock boundary (shader of terrain.js),
// then large instanced rock blocks on all steep walls, outside the built footprint. ?facette=0: old rendering; ?facette=bas: light version.
import { dansSolBleu } from './modelled_ground.js';
const PLAN = [], PLAN_BASSE = [];          // boulders of the old cliff : off, the new cliff is modelled
import { THREE, equipe, U, Y_LAC } from './common.js';
import { PATTE } from './art_style.js';
const Q = new URLSearchParams(location.search), M = 293, journal = t => fetch('/api/journal', { method: 'POST', body: String(t) }).catch(() => {});
// Outline of the dense forest (terrain_3d foret_interdite.json), shared with terrain.js
export const FORET_POLY = [[1.17, -0.62], [1.32, -0.6], [1.5, -0.5], [1.66, -0.42], [1.82, -0.34], [2.02, -0.22], [2.15, -0.02], [2.3, 0.18], [2.52, 0.34], [2.85, 0.42], [3.3, 0.5], [3.9, 0.75], [4.6, 1.2], [5.4, 1.6], [6.4, 1.9], [7.4, 2.0], [8.3, 1.9], [8.34, -1.0], [8.2, -2.2], [7.2, -2.8], [6.2, -2.75], [5.2, -2.5], [4.3, -2.35], [3.5, -2.45], [2.8, -2.6], [2.2, -2.5], [1.75, -2.3], [1.45, -2.0], [1.3, -1.7], [1.22, -1.4], [1.2, -1.1], [1.14, -0.8]], FORET_DONNEES = [[1.17, -0.62], [1.32, -0.6], [1.5, -0.5], [1.66, -0.42], [1.78, -0.36], [1.9, -0.22], [1.97, 0.0], [1.98, 0.2], [1.87, 0.45], [1.82, 0.66], [1.73, 0.83], [1.6, 0.97], [1.42, 1.13], [1.27, 1.25], [1.42, 1.33], [1.65, 1.42], [1.9, 1.48], [2.15, 1.32], [2.4, 1.2], [2.9, 1.18], [3.5, 1.22], [4.5, 1.3], [5.3, 1.3], [5.8, 1.0], [6.0, 0.3], [5.9, -0.6], [5.5, -1.35], [4.8, -1.7], [3.9, -1.6], [3.2, -1.6], [2.75, -1.72], [2.35, -1.9], [2.0, -2.06], [1.62, -2.14], [1.3, -2.07], [0.95, -1.99], [0.66, -1.9], [0.52, -1.74], [0.5, -1.6], [0.6, -1.47], [0.78, -1.37], [0.98, -1.2], [1.12, -1.03], [1.14, -0.8]];          // R109 : flat valley east of the castle, no longer the northern hill ; 23/12 : FORET_POLY drawn in from the hills north and south, ordinary woods take over there (outils/arbres_lac.py)
export const FAC = Q.get('facette') !== '0';
const QUALITE = Q.get('facette') === 'bas' || (Q.get('qualite') ?? (() => { try { return localStorage.getItem('qualite'); } catch { return null; } })()) === 'basse';
const hash = (a, b = 0, c = 0) => { let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(c | 0, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const alea = graine => { let s = graine*2654435761 >>> 0 || 1; return () => (s = Math.imul(s ^ (s >>> 15), 2246822519) + 0x6D2B79F5 >>> 0, ((s ^ (s >>> 13)) >>> 0) / 4294967296); };
const vn = (x, z, e = 70) => { const a = x*293/e, b = z*293/e, i = Math.floor(a), j = Math.floor(b), u = a-i, v = b-j, S = t => t*t*(3-2*t), h = (p, q) => hash(p, q, 77); return h(i, j)*(1-S(u))*(1-S(v))+h(i+1, j)*S(u)*(1-S(v))+h(i, j+1)*(1-S(u))*S(v)+h(i+1, j+1)*S(u)*S(v); };          // smooth value noise, one cell = e metres
const liss = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
export const ROCFAC = 'vec3(.075,.071,.064)';          // user, 22/12 : one single stone ; the blue slate drifted from the film, back to its neutral grey, a little darker than before
//          // the same cold grey for rocky ground and boulders
function matiere(cle, pierre = null, teinte = null) {
  return equipe(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, name: 'bloc', side: THREE.DoubleSide }), cle, {
    vPars: 'attribute vec2 aT;varying vec2 vT;', vCorps: 'vT=aT;\n#ifdef USE_INSTANCING\nvT.y=fract(vT.y+instanceMatrix[3].x*311.+instanceMatrix[3].z*517.);\n#endif',
    fPars: PATTE + 'varying vec2 vT;uniform sampler2D uLumSol;uniform vec4 uLumCadre;',
    couleur: pierre ? `vec3 q=pM*293.;float r=fract(sin(dot(floor(q/5.),vec3(12.9,78.2,37.7)))*43758.5);vec3 c=${pierre}*(.93+.14*r);diffuseColor.rgb=c;` : `vec3 q=pM*293.;vec3 nF=normalize(cross(dFdx(pM),dFdy(pM)));if(dot(nF,relM)>0.)nF=-nF;float r=vT.y;
 vec3 ro=${ROCFAC}*mix(.88+.24*r,1.,.8*uNuit)*mix(vec3(.92,.95,1.0),vec3(1.03),smoothstep(-.1,.9,nF.y))*${teinte ?? 'vec3(1.)'};
 ro*=(1.+max(.40*uNeige,.30*uNuit)+.42*uCouvert*(1.-uNuit)*(1.-uNeige))*mix(vec3(1.),vec3(.88,1.,1.15),uNeige);vec3 c=lichen(ro,q,nF,max(length(dFdx(q)),length(dFdy(q))));float ru=1.;c=neigeS(c,q,nF,1.,.62,9.,ru);{vec3 vu=normalize(relM);c=mix(c,BLANC*.86,uNeige*.95*smoothstep(.46,.26,abs(dot(nF,vu)))*smoothstep(-.12,-.35,vu.y));}/* snow lip : from above, the side of a rock showed as a black splinter on the snow (user, 27/12) */rugosite=ru;diffuseColor.rgb=c;`, normale: pierre ? undefined : 'normal=normalize(mix(normal,normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz),.52*uNuit*(1.-uNeige)));',
    sortie: `outgoingLight*=mix(1.,mix(.85,.8,uNeige),uNuit);vec2 ul=(pM.xz-uLumCadre.xy)/uLumCadre.zw;vec3 lS=texture2D(uLumSol,ul).rgb*vec3(1.,.69,.42);float cL=max(lS.r,lS.g);lS*=1.5*cL*cL/(cL*cL+.22);float mL=max(lS.r,lS.g);lS*=mix(1.,mL*mL/(mL*mL+.5),uNeige);outgoingLight+=diffuseColor.rgb*lS/(1.+mL*(.5+2.2*uNeige))*mix(.5,.4,uNeige)*uNuit;` });
}
let EMP = null;          // distance to buildings (m), 1.17 m grid (emprise_roc.py)
const dist = (x, z) => { if (!EMP) return 99; const j = Math.floor((x-EMP.X0)/EMP.PAS), i = Math.floor((z-EMP.Z0)/EMP.PAS); return i < 0 || j < 0 || i >= EMP.n[0] || j >= EMP.n[1] ? 99 : EMP.d[i*EMP.n[1]+j]/10; };
const MARGE = 1.5;
let PL = null;          // ground ceiling (plafond_sol.py): maximum height of the drawn ground above a castle ground
const plAt = (x, z) => { if (!PL) return 99; const j = Math.floor((x-PL.X0)/PL.PAS), i = Math.floor((z-PL.Z0)/PL.PAS); return i < 0 || j < 0 || i >= PL.n[0] || j >= PL.n[1] ? 99 : PL.d[i*PL.n[1]+j]; };
// inputs of the tree layout held here (fingerprint of the offline layout, arbres.js)
const surRoute = (x, z) => dist(x, z) === 1.1;          // exactly 1.1 m is written only on the modelled roads (outils/routes_sol.py) : no boulder on them
export const etatSol = () => ({ FAC, QUALITE, EMP, PL });
const crc32 = u => { const T = crc32.T ??= Uint32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ n >>> 1 : n >>> 1; return n >>> 0; }); let c = ~0; for (let i = 0; i < u.length; i++) c = T[(c ^ u[i]) & 255] ^ c >>> 8; return ~c >>> 0; };          // the compressed copy is used only if it still matches the raw file it was made from
export async function chargeEmprise() {
  if (EMP) return; await (chargeEmprise.p ??= (async () => {          // both grids at once ; a compressed copy (.dfl, written by outils/compresse_bin.py in the built page) is read when the JSON names it, else the raw file
    const bin = (j, brut, z) => j.z && typeof DecompressionStream === 'function' ? fetch(z).then(r => { if (!r.ok) throw r.status; return new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(); }).then(b => { if (b.byteLength !== j.z || crc32(new Uint8Array(b)) !== j.zc) throw 'copie périmée'; return b; }).catch(() => fetch(brut).then(r => r.arrayBuffer())) : fetch(brut).then(r => r.arrayBuffer());
    const [e, p] = await Promise.all([fetch('crag_footprint.json').then(r => r.json()), fetch('ground_ceiling.json').then(r => r.json())]), [be, bp] = await Promise.all([bin(e, 'crag_footprint.bin', 'emprise_roc.dfl'), bin(p, 'ground_ceiling.bin', 'plafond_sol.dfl')]);
    delete e.z; delete e.zc; delete p.z; delete p.zc; e.d = new Uint8Array(be); p.d = new Float32Array(bp); EMP = e; PL = p;          // z removed : the grids read the same as before (fingerprint of the tree layout)
  })());
  const t = new THREE.DataTexture(PL.d, PL.n[1], PL.n[0], THREE.RedFormat, THREE.FloatType); t.magFilter = t.minFilter = THREE.NearestFilter; t.needsUpdate = true; U.uPl.value = t; U.uPlC.value.set(PL.X0, PL.Z0, PL.n[1]*PL.PAS, PL.n[0]*PL.PAS);
}

// R001/R020: ground cells inside the built footprint (no floor ceiling there) are lowered to the lowest ground just outside, so no terrain spike or sheet rises into or through a wall
export function rabatEmprise(A, m) {
  if (!FAC || !EMP) return; const [nz, nx] = m.n, dedans = new Uint8Array(nz*nx); let n = 0;
  for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const x = m.X0+(j+.5)*m.PAS, z = m.Z0+(i+.5)*m.PAS; if (dist(x, z) < .8 && plAt(x, z) > 90) { dedans[i*nx+j] = 1; n++; } }
  const B = A.slice(), r = 3; let bas = 0;
  for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { if (!dedans[i*nx+j]) continue; let lo = 1e9;
    for (let a = Math.max(0, i-r); a <= Math.min(nz-1, i+r); a++) for (let b = Math.max(0, j-r); b <= Math.min(nx-1, j+r); b++) if (!dedans[a*nx+b] && A[a*nx+b] < lo) lo = A[a*nx+b];
    if (lo < A[i*nx+j]) { B[i*nx+j] = lo; bas++; } }
  A.set(B); journal(`emprise du bâti : ${n} mailles de sol dedans, ${bas} abaissées au sol le plus bas alentour`);
}
// ---------- tile levels: flat -> 16 cells (9 m), slopes -> 8 (4.7 m), surroundings of buildings, paths, stadium, shore -> 4 (2.3 m) ----------
const T = 64;
export function niveauxTuiles(m, A) {
  const [nz, nx] = m.n, nr = Math.ceil((nz-1)/T), nc = Math.ceil((nx-1)/T), niv = new Uint8Array(nr*nc), P = [1, 2, 4, 8, 16], h = (i, j) => A[Math.min(nz-1, i)*nx+Math.min(nx-1, j)], tol = [0, 0, 0, +(Q.get('tol8') ?? .7)/M, +(Q.get('tol16') ?? .5)/M];
  const ecart = (I, J, p) => { let e = 0; for (let i = I*T; i < Math.min(nz-1, I*T+T); i += 2) for (let j = J*T; j < Math.min(nx-1, J*T+T); j += 2) { const i0 = Math.floor(i/p)*p, j0 = Math.floor(j/p)*p, v = (i-i0)/p, u = (j-j0)/p, h00 = h(i0, j0), h10 = h(i0+p, j0), h11 = h(i0+p, j0+p), h01 = h(i0, j0+p), c = v >= u ? h00+v*(h10-h00)+u*(h11-h10) : h00+u*(h01-h00)+v*(h11-h01); e = Math.max(e, Math.abs(c-h(i, j))); } return e; };
  for (let I = 0; I < nr; I++) for (let J = 0; J < nc; J++) { let objet = false, rive = false, dedans = false;
    for (let i = I*T; i <= Math.min(nz-2, I*T+T); i += 4) for (let j = J*T; j <= Math.min(nx-2, J*T+T); j += 4) { if (h(i, j) < Y_LAC+.004) rive = true; const dd = dist(m.X0+(j+.5)*m.PAS, m.Z0+(i+.5)*m.PAS); if (dd < 8) objet = true; if (dd < .3) dedans = true; }
    let k = 2; if (objet) { if (dedans && ecart(I, J, 4) > +(Q.get('tolp2') ?? 3)/M) k = 1; } else { k = !rive && ecart(I, J, 16) < tol[4] ? 4 : ecart(I, J, 8) < tol[3] ? 3 : 2; if (rive && k > 3) k = 3; } if (QUALITE && k < 4) k++; niv[I*nc+J] = k; }
  return { niv, nr, nc };
}
// height of the surface actually drawn (coarse mesh): the trees and the camera are placed on it
export function hauteurGrossiere(m, A, N, fine) {
  const [nz, nx] = m.n, P = [1, 2, 4, 8, 16], h = (i, j) => { i = Math.min(nz-1, Math.max(0, i)); j = Math.min(nx-1, Math.max(0, j)); return Math.min(A[i*nx+j], plAt(m.X0+(j+.5)*m.PAS, m.Z0+(i+.5)*m.PAS)); };
  return (x, z) => { const fi = (z-m.Z0)/m.PAS-.5, fj = (x-m.X0)/m.PAS-.5; if (fi < 0 || fj < 0 || fi >= nz-1 || fj >= nx-1) return fine(x, z);
    const ti = Math.floor(fi/T), tj = Math.floor(fj/T), p = P[N.niv[ti*N.nc+tj]], i0 = Math.floor(fi/p)*p, j0 = Math.floor(fj/p)*p, v = (fi-i0)/p, u = (fj-j0)/p, h00 = h(i0, j0), h10 = h(i0+p, j0), h11 = h(i0+p, j0+p), h01 = h(i0, j0+p);
    return v >= u ? h00+v*(h10-h00)+u*(h11-h10) : h00+u*(h01-h00)+v*(h11-h01); };
}

// ---------- kit of medium rocks (at the foot) ----------
function polyedre(plans) {          // planes: [nx,ny,nz,d]; returns the faces (lists of ordered vertices)
  const V = [], N = plans.length; const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]];
  for (let i = 0; i < N; i++) for (let j = i+1; j < N; j++) for (let k = j+1; k < N; k++) { const a = plans[i], b = plans[j], c = plans[k], bc = [b[1]*c[2]-b[2]*c[1], b[2]*c[0]-b[0]*c[2], b[0]*c[1]-b[1]*c[0]], det = a[0]*bc[0]+a[1]*bc[1]+a[2]*bc[2]; if (Math.abs(det) < 1e-6) continue;
    const ca = [c[1]*a[2]-c[2]*a[1], c[2]*a[0]-c[0]*a[2], c[0]*a[1]-c[1]*a[0]], ab = [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], p = [(a[3]*bc[0]+b[3]*ca[0]+c[3]*ab[0])/det, (a[3]*bc[1]+b[3]*ca[1]+c[3]*ab[1])/det, (a[3]*bc[2]+b[3]*ca[2]+c[3]*ab[2])/det];
    if (plans.every(q => q[0]*p[0]+q[1]*p[1]+q[2]*p[2] <= q[3]+1e-5)) V.push(p); }
  const F = []; for (const q of plans) { let L = V.filter(p => Math.abs(q[0]*p[0]+q[1]*p[1]+q[2]*p[2]-q[3]) < 1e-4); const U_ = []; for (const p of L) if (!U_.some(r => Math.hypot(...sub(r, p)) < 1e-4)) U_.push(p); if (U_.length < 3) continue;
    const c = [0, 1, 2].map(i => U_.reduce((s, p) => s+p[i], 0)/U_.length), n = q.slice(0, 3), t = Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = [n[1]*t[2]-n[2]*t[1], n[2]*t[0]-n[0]*t[2], n[0]*t[1]-n[1]*t[0]], ul = Math.hypot(...u), uu = u.map(x => x/ul), vv = [n[1]*uu[2]-n[2]*uu[1], n[2]*uu[0]-n[0]*uu[2], n[0]*uu[1]-n[1]*uu[0]];
    const ang = p => { const d = sub(p, c); return Math.atan2(d[0]*vv[0]+d[1]*vv[1]+d[2]*vv[2], d[0]*uu[0]+d[1]*uu[1]+d[2]*uu[2]); }; U_.sort((p, r) => ang(p)-ang(r)); F.push({ n, v: U_ }); }
  return F;
}
function rocher(graine) {
  const R = alea(graine+11), norm = v => { const l = Math.hypot(...v); return v.map(x => x/l); }, plans = [];
  const dessus = norm([R()*.5-.25, 1, R()*.5-.25]); plans.push([...dessus, .30+R()*.14]); plans.push([0, -1, 0, .34]);          // un dessus quasi plan, un dessous plan
  const ns = 5+Math.floor(R()*3), ph = R()*6.28; for (let i = 0; i < ns; i++) { const a = ph+i*6.283/ns+(R()-.5)*.8, el = (R()-.35)*.75, v = norm([Math.cos(a)*Math.cos(el), Math.sin(el), Math.sin(a)*Math.cos(el)]); plans.push([...v, .36+R()*.18]); }          // flancs
  let F = polyedre(plans);
  const biseaux = 5+Math.floor(R()*3), P2 = plans.slice();          // small bevels on random edges: a few more small facets
  for (let k = 0; k < biseaux; k++) { const a = F[Math.floor(R()*F.length)], b = F[Math.floor(R()*F.length)]; if (a === b) continue; const sh = a.v.filter(p => b.v.some(r => Math.hypot(p[0]-r[0], p[1]-r[1], p[2]-r[2]) < 1e-4)); if (sh.length < 2) continue; const m = norm([a.n[0]+b.n[0], a.n[1]+b.n[1], a.n[2]+b.n[2]]), h = Math.max(...sh.map(p => p[0]*m[0]+p[1]*m[1]+p[2]*m[2])); P2.push([...m, h-.035-R()*.04]); }
  F = polyedre(P2);
  const T = []; for (const f of F) { const r = R(), v = f.v; for (let i = 1; i < v.length-1; i++) T.push({ p: [v[0], v[i], v[i+1]], n: f.n, r }); }
  const P = new Float32Array(T.length*9), Nn = new Float32Array(T.length*9), A = new Float32Array(T.length*6);
  T.forEach((t, f) => { const [a, b, c] = t.p; let o = [a, b, c]; const w = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], z = [c[0]-a[0], c[1]-a[1], c[2]-a[2]], cr = [w[1]*z[2]-w[2]*z[1], w[2]*z[0]-w[0]*z[2], w[0]*z[1]-w[1]*z[0]]; if (cr[0]*t.n[0]+cr[1]*t.n[1]+cr[2]*t.n[2] < 0) o = [a, c, b]; o.forEach((p, k) => { P.set(p, 9*f+3*k); Nn.set(t.n, 9*f+3*k); A.set([2, t.r], 6*f+2*k); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 2)); g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.tri = T.length; return g;
}
// ---------- large sculpted blocks: vertical prow, flared base, horizontal fractures, bevels, top in 3 facets ----------
function gros(graine) {
  const R = alea(graine*7+3), n3 = v => { const l = Math.hypot(...v); return v.map(x => x/l); }, j = a => (R()-.5)*a, P = [];
  const dev = .62+R()*.1, ar = .50+R()*.12, pr = .55+R()*.15, prof = .5+R()*.1;          // dev : demi-hauteur ; ar : demi-largeur ; pr : proue ; prof : demi-profondeur
  P.push([0, -1, 0, dev]);                                                                         // dessous plan
  P.push([...n3([j(.1), .55, .35]), dev*.78], [...n3([-.55+j(.2), 1, -.15+j(.2)]), dev*.82], [...n3([.55+j(.2), 1, -.15+j(.2)]), dev*.82]);          // dessus : trois facettes
  P.push([...n3([0, -.12, -1]), prof]);                                                           // dos
  P.push([...n3([j(.1), 0.0, 1]), prof*.95]);                                                      // face avant verticale (bas)
  P.push([...n3([j(.2), .75, 1]), prof*.95+.12+R()*.1]);                                           // front face, upper part that recedes: a horizontal fracture
  for (const s of [-1, 1]) { P.push([...n3([s, -.22, .35+j(.3)]), ar]); P.push([...n3([s, .12, .95+j(.3)]), ar*pr+.12]); }          // flanks flaring downward, cheeks forming the prow
  let F = polyedre(P), Pb = P.slice();
  for (let k = 0; k < 9; k++) { const x = F[Math.floor(R()*F.length)], y = F[Math.floor(R()*F.length)]; if (x === y) continue; const sh = x.v.filter(p => y.v.some(r => Math.hypot(p[0]-r[0], p[1]-r[1], p[2]-r[2]) < 1e-4)); if (sh.length < 2) continue; const m = n3([x.n[0]+y.n[0], x.n[1]+y.n[1], x.n[2]+y.n[2]]), h = Math.max(...sh.map(p => p[0]*m[0]+p[1]*m[1]+p[2]*m[2])); Pb.push([...m, h-.05-R()*.05]); }
  F = polyedre(Pb); const T = []; for (const f of F) { const r = R(), v = f.v; for (let i = 1; i < v.length-1; i++) T.push({ p: [v[0], v[i], v[i+1]], n: f.n, r }); }
  const Pp = new Float32Array(T.length*9), Nn = new Float32Array(T.length*9), A = new Float32Array(T.length*6);
  T.forEach((t, f) => { const [a, b, c] = t.p; let o = [a, b, c]; const w = [b[0]-a[0], b[1]-a[1], b[2]-a[2]], z = [c[0]-a[0], c[1]-a[1], c[2]-a[2]], cr = [w[1]*z[2]-w[2]*z[1], w[2]*z[0]-w[0]*z[2], w[0]*z[1]-w[1]*z[0]]; if (cr[0]*t.n[0]+cr[1]*t.n[1]+cr[2]*t.n[2] < 0) o = [a, c, b]; o.forEach((p, k) => { Pp.set(p, 9*f+3*k); Nn.set(t.n, 9*f+3*k); A.set([2, t.r], 6*f+2*k); }); });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(Pp, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3)); g.setAttribute('aT', new THREE.BufferAttribute(A, 2)); g.computeBoundingBox(); g.computeBoundingSphere(); g.userData.tri = T.length; g.userData.h = 2*dev; g.userData.l = 2*ar; g.userData.p = 2*prof; return g;
}

// ---------- block plan, on the fine terrain, before planting ----------
let POSES = null, ZN = null;
// tidy stacks of blocks that read as crates : [x, z, radius (m), share removed] ; trees take their place (ZONES_ARBRES)
const ROC_HORS = [[.118, .8245, 34, .72], [-.062, .84, 50, .68], [-.63, -1.40, 90, .82]];
const ROC_MOINS = [[.70, .30, 85, .85]];
// [x, z, radius (m), clumps]: clumps = 1 keeps only a few outcrops along the wall foot (R044: the solid sheet under the ruined bastion became clumps, R038 rocks kept as outcrops)
const ROC_REPLATS = [[.24725, -.04137, 42], [.17915, -.0772, 30], [.14682, -.39931, 24], [.13764, -.31115, 24], [.49721, -.00357, 28], [.50875, .02106, 28], [1.162, -.357, 45, 1]];
// R042/R044: rocks come in clumps. Mask of rocky patches (value noise, cells of 30 m, about a quarter of the ground), denser on slope breaks
const amas = (x, z, e = 30) => liss(.56, .70, vn(x+13.7, z-4.2, e));
// camera 1 (night lake shot): every block it sees within 320 m is kept as before, so its cliff silhouette does not change
const CAM1 = { R: [.803452, -.001009, .595369, .15145, -.966756, -.206022, .575784, .255697, -.776589], C: [-.482008, -.534052, .541411], f: 3215.1, W: 3840, H: 2160 };
const vuCam1 = (x, y, z) => { const { R, C, f, W, H } = CAM1, dx = x-C[0], dy = y-C[1], dz = z-C[2], p = R[6]*dx+R[7]*dy+R[8]*dz; if (p <= 0 || p > 1.1) return false; const u = f*(R[0]*dx+R[1]*dy+R[2]*dz)/p+W/2, v = f*(R[3]*dx+R[4]*dy+R[5]*dz)/p+H/2; return u > -150 && u < W+150 && v > -150 && v < H+150; };
// point in a closed outline [[x, z], ...]
export const dansPoly = (P, x, z) => { let r = false; for (let i = 1; i < P.length; i++) { const [a, b] = P[i-1], [c, d] = P[i]; if (b > z !== d > z && x < (c-a)*(z-b)/(d-b)+a) r = !r; } return r; };
let STR = [];
function planBlocs(brut0, m) {
  // R001/R010/R020: slopes are read on the surface actually drawn (terrain clamped under the wall-foot ceiling), so the sheer faces under the walls get blocks too
  const brut = (x, z) => Math.min(brut0(x, z), plAt(x, z));
  const [x0, z0, x1, z1] = ZN = [m.X0+.03, m.Z0+.03, m.X0+m.n[1]*m.PAS-.03, m.Z0+m.n[0]*m.PAS-.03], e = 1.5/M, pas = 3/M, nx = Math.floor((x1-x0)/pas), nz = Math.floor((z1-z0)/pas), R = alea(5), d6 = 6/M, seuil = +(Q.get('sb') ?? 40);
  const G = new Array(nx*nz); for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const x = x0+(j+.5)*pas, z = z0+(i+.5)*pas, gx = (brut(x+e, z)-brut(x-e, z))/(2*e), gz = (brut(x, z+e)-brut(x, z-e))/(2*e), nb = STR.some(P => dansPoly(P, x, z)), a = nb ? 0 : Math.atan(Math.hypot(gx, gz))*180/Math.PI;          // layered rock modelled in the ground (outils/relief_strates.py) : no block on it
    G[i*nx+j] = { x, z, nb, y: brut(x, z), gx, gz, a, lap: a > seuil-6 ? Math.abs(brut(x+d6, z)+brut(x-d6, z)+brut(x, z+d6)+brut(x, z-d6)-4*brut(x, z))*M/6 : 0, steep: a > seuil && brut(x, z) > Y_LAC+.0004 && !dansSolBleu(x, z) }; }
  const S = new Uint8Array(nx*nz); G.forEach((c, k) => S[k] = c.steep ? 1 : 0);
  const fr = (c, r) => { let n = 0, s = 0; const k = Math.ceil(r/3), i0 = Math.floor((c.z-z0)/pas), j0 = Math.floor((c.x-x0)/pas); for (let a = -k; a <= k; a++) for (let b = -k; b <= k; b++) { const i = i0+a, j = j0+b; if (i < 0 || j < 0 || i >= nz || j >= nx) continue; n++; s += S[i*nx+j]; } return n ? s/n : 0; };
  const poses = [], grille = new Map(), cle = (x, z) => Math.floor(x*M/20)+','+Math.floor(z*M/20);
  const axes = c => { const gx = Math.abs(c.gx)+Math.abs(c.gz) < 1e-6 ? 1e-3 : c.gx, l = Math.hypot(gx, c.gz) || 1, zx = -gx/l, zz = -c.gz/l; return { xx: -zz, xz: zx, zx, zz }; };
  const empOK = (c, sz, marge, prof = .55) => { const a = axes(c), S = sz/M; for (const u of [-.6, -.45, -.3, -.15, 0, .15, .3, .45, .6]) for (const v of [-prof, -.3, -.15, 0, .15, .3, prof]) { const dx = u*S, dz = v*S; if (dist(c.x+dx*a.xx+dz*a.zx, c.z+dx*a.xz+dz*a.zz) < marge || surRoute(c.x+dx*a.xx+dz*a.zx, c.z+dx*a.xz+dz*a.zz)) return false; } return true; };
  const libre = (c, sz, f, marge = MARGE) => { if (c.nb || !empOK(c, sz, marge)) return false; const a = Math.floor(c.x*M/20), b = Math.floor(c.z*M/20); for (let u = -2; u <= 2; u++) for (let v = -2; v <= 2; v++) for (const p of grille.get((a+u)+','+(b+v)) ?? []) if (Math.hypot(p.c.x-c.x, p.c.z-c.z)*M < f*(p.sz+sz)) return false; return true; };
  let etape = 1; const ajoute = (c, sz, gros) => { const p = { c, sz, gros, st: etape }; poses.push(p); const k = cle(c.x, c.z); (grille.get(k) ?? grille.set(k, []).get(k)).push(p); };
  const bandeOK = c => c.y > Y_LAC+.0004 && dist(c.x, c.z) >= 1 && ((c.a < 30 && dist(c.x, c.z) < 14 && fr(c, 12) > .12) || (dist(c.x, c.z) < 16 && c.y > plAt(c.x, c.z)+.0004));
  let ng = 0; if (Q.get('blocscalc') !== '1') { const plan = QUALITE ? PLAN_BASSE : PLAN; for (let o = 0; o < plan.length; o += 5) { const c = G[Math.floor((plan[o+1]-z0)/pas)*nx+Math.floor((plan[o]-x0)/pas)]; if (!c) continue; const p = { c, sz: plan[o+2], gros: !!(plan[o+4] & 1), st: plan[o+3], muet: plan[o+4] > 1 }; if (p.st === 4) p.dalle = true; if (c.nb) p.hors = true; poses.push(p); if (p.st < 3) ng++; } } else {
  const st = G.filter(c => c.steep), laps = st.map(c => c.lap).sort((a, b) => a-b), LAPG = laps[Math.floor(laps.length*.7)] ?? 0, cand = st.map(c => ({ c, sc: c.a+25*c.lap+R()*10 })).sort((p, q) => q.sc-p.sc), taille = QUALITE ? [[16, 12, 9], [11, 9]] : [[14, 11, 8, 6], [9, 7, 5.5]];
  for (const { c } of cand) { if (poses.length >= (QUALITE ? 1500 : 4000)) break;
    const nv = vn(c.x, c.z), w0 = c.a >= 52 ? 1 : liss(.42, .62, nv)*liss(40, 50, c.a), w = c.a >= 52 || vuCam1(c.x, c.y, c.z) ? w0 : w0*amas(c.x, c.z);          // true rock face (> 52°): always; medium slope: in patches, with density falling off towards the edges
    if (R() > w) { if (c.a < 50 && nv > .28 && nv < .45 && R() < .05) { const sz = 16+R()*5; if (libre(c, sz, .35)) ajoute(c, sz, true); } continue; }          // a few large isolated boulders at the forest edge
    const tl = c.lap > LAPG ? taille[0] : taille[1], ordre = R() < .45 ? tl.slice().sort(() => R()-.5) : tl;          // mixed sizes: the order of attempts varies
    for (const sz of ordre) { if (fr(c, sz/2) >= .42 && libre(c, sz, .27)) { ajoute(c, sz, true); break; } } }
  // R034: rock-coloured slopes just under the wall threshold (33 to 40 degrees) stay bare: add blocks there, by patches, so cliffs read as a mix of rocks and trees
  etape = 2; { const lisse = G.filter(c => !c.steep && c.a > +(Q.get('sf') ?? 29) && c.y > Y_LAC+.0004).sort(() => R()-.5);
    for (const c of lisse) { if (poses.length >= (QUALITE ? 1700 : 5200)) break; if (liss(.30, .44, vn(c.x+11, c.z-5, 45)) < R()) continue; if (amas(c.x, c.z) < R() && !vuCam1(c.x, c.y, c.z)) continue; for (const sz of (QUALITE ? [12, 9] : [11, 8.5, 6.5])) if (libre(c, sz, .3)) { ajoute(c, sz, true); break; } } }
  etape = 3; ng = poses.length; if (!QUALITE) { const pied = G.filter(c => c.a > 26 && c.a < seuil+4 && !c.steep && c.lap >= 0 && brut(c.x, c.z) > Y_LAC+.0004 && fr(c, 14) > .25).sort(() => R()-.5); for (const c of pied) { if (poses.length >= ng+ng*.35) break; const sz = 2+R()*3; if (libre(c, sz, .45)) ajoute(c, sz, false); } }
  // wall-foot slabs: the rock comes right up to the wall, its top 15 cm above the ground; 1 m margin for doors, stairs and paths
  // R010: also cells where the drawn ground is clamped under the terrain by the wall-foot ceiling (the flat grass ledge between wall and cliff)
  etape = 4; if (!QUALITE) { const bd = G.filter(bandeOK).sort(() => R()-.5); for (const c of bd) { for (const sz of [7+R()*2, 5.5]) if (libre(c, sz, .42, MARGE)) { ajoute(c, sz, true); poses[poses.length-1].dalle = true; break; } } }
  // R010: targeted blocks around the grass ledges between wall foot and cliff, at the world points the user circled (ticket raycast); blocks stay 1 m clear of the built volume
  etape = 5; for (const [px, pz, rm, ap] of ROC_REPLATS) { const ici = G.filter(q => Math.hypot(q.x-px, q.z-pz)*M < rm && q.y > Y_LAC+.0004 && dist(q.x, q.z) >= 1.2 && dist(q.x, q.z) < 40).sort(() => R()-.5);
    if (!ap) { for (const c of ici) for (const sz of [8, 6, 4.5, 3.5, 2.6]) if (libre(c, sz, .22, sz < 3 ? .6 : 1.0)) { ajoute(c, sz, true); break; } continue; }
    // clumps: a few seeds at the wall foot, 26 m apart, each a group of 3 to 7 blocks within 8 m
    const graines = []; for (const c of ici) { if (graines.length >= 6) break; if (dist(c.x, c.z) < 14 && graines.every(g => Math.hypot(g.x-c.x, g.z-c.z)*M > 26)) graines.push(c); }
    for (const g of graines) { let n = 0; const nmax = 3+Math.floor(R()*5); for (const c of ici) { if (n >= nmax) break; if (Math.hypot(c.x-g.x, c.z-g.z)*M > 8) continue; for (const sz of [7, 5.5, 4, 3]) if (libre(c, sz, .3, 1.0)) { ajoute(c, sz, true); n++; break; } } } }
  // R037: where trees are asked for on a bare grey pan, part of the blocks is dropped so trees can stand between the remaining ones
  for (let k = poses.length-1; k >= 0; k--) { const c = poses[k].c; for (const [zx, zz, zr, zp] of ROC_MOINS) if (Math.hypot(c.x-zx, c.z-zz)*M < zr && R() < zp) { poses.splice(k, 1); break; } }
  }
  // blocks dropped by hand (user, 22/12) : only marked, so every other block keeps its number, shape and size
  { const R2 = alea(131); for (const p of poses) for (const [zx, zz, zr, zp] of ROC_HORS) if (Math.hypot(p.c.x-zx, p.c.z-zz)*M < zr && R2() < zp) { p.hors = true; break; } }
  // ?rocdump: block plan (slope grid, blocks with their pass) sent to the journal in pieces, for checking maps
  if (Q.has('rocdump')) { const A = [], K = 3; for (let i = 0; i < nz; i += K) { const r = []; for (let j = 0; j < nx; j += K) { const c = G[i*nx+j]; r.push(Math.round(c.a), Math.round((c.y-Y_LAC)*M)); } A.push(r); } const js = JSON.stringify({ x0, z0, pas: pas*K, nx: Math.ceil(nx/K), A, P: poses.map(p => [+p.c.x.toFixed(4), +p.c.z.toFixed(4), +p.sz.toFixed(1), p.st ?? 0, Math.round(p.c.a), p.gros ? 1 : 0]) }), nk = Math.ceil(js.length/2800); for (let k = 0; k < nk; k++) journal(`ROCDUMP ${k} ${nk} ` + js.slice(k*2800, k*2800+2800)); }
  const up = new THREE.Vector3(0, 1, 0);
  for (const p of poses) { const c = p.c, Z = new THREE.Vector3(-(Math.abs(c.gx)+Math.abs(c.gz) < 1e-6 ? 1e-3 : c.gx), 0, -c.gz).normalize(), Y = up.clone().addScaledVector(Z, -.18).normalize(), X = new THREE.Vector3().crossVectors(Y, Z).normalize(); Z.crossVectors(X, Y).normalize(); p.X = X; p.Y = Y; p.Z = Z; }
  POSES = { poses, ng, bande: (x, z) => { const i = Math.floor((z-z0)/pas), j = Math.floor((x-x0)/pas); return i >= 0 && j >= 0 && i < nz && j < nx && bandeOK(G[i*nx+j]); } }; return POSES;
}
function piedMur(x, z, brut) {          // nearest built cell (within 30 m): distance (m) and terrain height at its foot
  if (!EMP) return null; const j0 = Math.floor((x-EMP.X0)/EMP.PAS), i0 = Math.floor((z-EMP.Z0)/EMP.PAS), r = Math.ceil(30/M/EMP.PAS); let best = 1e9, bi = 0, bj = 0;
  for (let i = Math.max(0, i0-r); i <= Math.min(EMP.n[0]-1, i0+r); i++) for (let j = Math.max(0, j0-r); j <= Math.min(EMP.n[1]-1, j0+r); j++) if (EMP.d[i*EMP.n[1]+j] === 0) { const d = (i-i0)**2+(j-j0)**2; if (d < best) { best = d; bi = i; bj = j; } }
  return best > 1e8 ? null : { d: Math.sqrt(best)*EMP.PAS*M, y: brut(EMP.X0+(bj+.5)*EMP.PAS, EMP.Z0+(bi+.5)*EMP.PAS) };
}
function dansBloc(p, x, z, marge) { if (p.hors) return false; const dx = x-p.c.x, dz = z-p.c.z, u = dx*p.X.x+dz*p.X.z, v = dx*p.Z.x+dz*p.Z.z, S = p.sz/M; return Math.abs(u) < .55*S+marge && Math.abs(v) < .5*S*(p.gros ? .9 : .7)+marge; }
function blocs(brut) {
  let skip = 0, contact = 0, rej = 0; const v3 = new THREE.Vector3(), sommetsDedans = (g, mx) => { const P = g.attributes.position; for (let i = 0; i < P.count; i++) { v3.fromBufferAttribute(P, i).applyMatrix4(mx); if (dist(v3.x, v3.z) < .3 || surRoute(v3.x, v3.z)) return true; } return false; }, sort = (g, mx) => { const P = g.attributes.position; let h = -9; for (let i = 0; i < P.count; i++) { v3.fromBufferAttribute(P, i).applyMatrix4(mx); h = Math.max(h, v3.y-brut(v3.x, v3.z)); } return h*M; }; const kitG = Array.from({ length: 9 }, (_, i) => gros(i+1)), mat = matiere('roc_r'), IG = kitG.map(() => []), IM = kitG.map(() => []), R = alea(9), { poses, ng } = POSES; let viol = 0;
  poses.forEach((p, n) => { const c = p.c, S = p.sz/M; if (p.muet) { if (p.noye && p.gros && !p.hors && !dansSolBleu(c.x, c.z)) { if (!p.dalle) R(); R(); } skip++; return; } if (p.hors || dansSolBleu(c.x, c.z)) { if (p.muet !== undefined && p.gros || p.hors && p.gros) { R(); R(); } if (!p.hors) skip++; return; }
    if (p.gros) { const g = kitG[n%9], H = p.dalle ? 3.2 : p.sz*(1.05+R()*.35), Wd = p.sz, Dp = p.sz*(.75+R()*.2);
      const f = (u, v) => { const x = c.x+u*p.X.x*S*.5+v*p.Z.x*S*.4, z = c.z+u*p.X.z*S*.5+v*p.Z.z*S*.4; return Math.min(brut(x, z), plAt(x, z)); }; let hh = H/M, y; const base = Math.min(f(0, 1), f(-1, 1), f(1, 1), f(0, 0), f(-1, 0), f(1, 0));
      if (p.dalle) y = Math.max(f(0, 1), f(-1, 1), f(1, 1), f(0, 0), f(-1, 0), f(1, 0), f(0, -1))+.15/M-hh/2;
      else { y = base-.17*hh+hh/2; const w = piedMur(c.x, c.z, brut); if (w) { const lim = w.y+.9*Math.max(0, w.d-.5*p.sz-.5)/M, top = y+hh/2; if (top > lim) { hh = (lim-base)/.83; if (hh*M < 1.2) { skip++; return; } y = base-.17*hh+hh/2; contact++; } } }
      const sc = new THREE.Vector3(Wd/M/g.userData.l, hh/g.userData.h, Dp/M/g.userData.p);
      const mx = new THREE.Matrix4().compose(new THREE.Vector3(c.x, y, c.z), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(p.X, p.Y, p.Z)), sc); if (sommetsDedans(g, mx)) { rej++; return; } if (sort(g, mx) < Math.max(1.2, .36*hh*M)) { skip++; return; } IG[n%9].push(mx); }          // a block that hardly comes out of the ground drew dark splinters on the snow (user, 27/12)
    else { const g = kitG[n%9], sc = new THREE.Vector3(S/g.userData.l, S*.8/g.userData.h, S*.8/g.userData.p); const mx = new THREE.Matrix4().compose(new THREE.Vector3(c.x, brut(c.x, c.z)-S*.22, c.z), new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(p.X, p.Y, p.Z)), sc); if (sommetsDedans(g, mx)) { rej++; return; } if (sort(g, mx) < Math.max(.45, .3*p.sz*.8)) { skip++; return; } IM[n%9].push(mx); }
    for (const [u, v] of [[0, 0], [.5, 0], [-.5, 0], [0, .5], [0, -.5], [.5, .4], [-.5, .4]]) if (dist(c.x+(u*p.X.x+v*p.Z.x)*S, c.z+(u*p.X.z+v*p.Z.z)*S) < MARGE) viol++; });
  let tri = 0, appels = 0; const objets = [], fait = (kit, I) => kit.forEach((g, k) => { if (!I[k].length) return; const m = new THREE.InstancedMesh(g, mat, I[k].length); I[k].forEach((mx, i) => m.setMatrixAt(i, mx)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = false; m.castShadow = Q.get("ombrebloc") === "1"; m.receiveShadow = true; m.raycast = () => {}; m.name = 'blocs'; objets.push(m); tri += g.userData.tri*I[k].length; appels++; }); const IT = IG.map((l, k) => l.concat(IM[k])); fait(kitG, IT);
  return { objets, tri, appels, grands: ng, moyens: poses.length-ng, viol, skip, contact, rej, dalles: poses.filter(p => p.dalle).length };
}
// before planting: removes trees under a block, in the strip of slabs at the foot of walls, in the lake or within 2 m of the shore; checks by computation
export function enLac(lac, x, z, marge) {          // inside the lake outline, or within `marge` of the shore
  let dedans = false, dmin = 1e9; for (let i = 0, n = lac.length; i < n; i++) { const [a, b] = lac[i], [c, e] = lac[(i+1)%n]; if (b > z !== e > z && x < (c-a)*(z-b)/(e-b)+a) dedans = !dedans; const u = c-a, v = e-b, t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v || 1))); dmin = Math.min(dmin, Math.hypot(x-a-t*u, z-b-t*v)); }
  return dedans || dmin*M < marge;
}
// bare slopes around the flying lesson (outside the zone's footprint): trees added in patches, after camera 5 (wooded slope behind the lawn)
function boise(t) {
  const m = t.meta, cx = .30, cz = .70, r = .75, pas = 5.5/M, L = [], R = alea(31), X1 = m.X0+m.n[1]*m.PAS-.03, Z1 = m.Z0+m.n[0]*m.PAS-.03;
  for (let x = cx-r; x < cx+r; x += pas) for (let z = cz-r; z < cz+r; z += pas) {
    const px = x+(R()-.5)*pas*.8, pz = z+(R()-.5)*pas*.8; if (Math.hypot(px-cx, pz-cz) > r || px < m.X0+.03 || pz < m.Z0+.03 || px > X1 || pz > Z1) continue;
    if (px > .41282-30/M && px < .41282+58/M && pz > .5505-16/M && pz < .5505+80/M) continue;          // footprint of the flying-lesson zone, left untouched
    const y = t.hauteur(px, pz), e = 1.5/M, g = Math.atan(Math.hypot((t.hauteur(px+e, pz)-t.hauteur(px-e, pz))/(2*e), (t.hauteur(px, pz+e)-t.hauteur(px, pz-e))/(2*e)))*57.3;
    if (!(y > Y_LAC+.002) || g > 36 || dist(px, pz) < 6) continue;
    const f = vn(px, pz, 110), lis = vn(px+7, pz-3, 40), p = liss(.18, .42, f)*(.6+.4*lis)*(1-.5*g/36)*(1-.6*liss(.45, .18, Math.hypot(px-(.41282+.1), pz-(.5505+.13)))); if (R() > p) continue;
    const k = R(), sorte = vn(px, pz, 90) > .45 ? (k < .85 ? 0 : 1) : (k < .25 ? 0 : 1), H = sorte === 0 ? .030+.018*R() : .026+.016*R(); L.push(px, pz, y, H, H*(sorte === 1 ? .33 : .21), sorte, -2); }
  return Float32Array.from(L);
}
// bare stretches north of the castle (outside the circle of added groves, no tree within 14 m): same reforestation in patches
function boiseNord(t) {
  const m = t.meta, R = alea(47), pas = 5.5/M, L = [], B = new Map(), kc = (x, z) => Math.floor(x*M/14)+','+Math.floor(z*M/14), X1 = m.X0+m.n[1]*m.PAS-.03;
  for (const k of ['arbres', 'foret']) { const a = t[k]; for (let o = 0; o+6 < (a?.length ?? 0); o += 7) { const c = kc(a[o], a[o+1]); (B.get(c) ?? B.set(c, []).get(c)).push(a[o], a[o+1]); } }
  const vide = (x, z) => { const a = Math.floor(x*M/14), b = Math.floor(z*M/14); for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = B.get((a+u)+','+(b+v)); if (l) for (let i = 0; i < l.length; i += 2) if (Math.hypot(l[i]-x, l[i+1]-z)*M < 14) return false; } return true; };
  for (const [xa, xb, za, zb] of [[-.15, 1.05, -1.45, -.15], [-.6, 1.5, .95, 2.1]]) for (let x = xa; x < xb; x += pas) for (let z = za; z < zb; z += pas) {          // north (near map) and south (far relief, outside the near map: no real trees)
    const px = x+(R()-.5)*pas*.8, pz = z+(R()-.5)*pas*.8; if (dist(px, pz) < 24.9 || !vide(px, pz)) continue;
    const y = t.hauteur(px, pz), e = 1.5/M, g = Math.atan(Math.hypot((t.hauteur(px+e, pz)-t.hauteur(px-e, pz))/(2*e), (t.hauteur(px, pz+e)-t.hauteur(px, pz-e))/(2*e)))*57.3;
    if (!(y > Y_LAC+.002) || g > 36 || dist(px, pz) < 6) continue;
    const f = vn(px, pz, 120), lis = vn(px+5, pz-9, 45), p = liss(.15, .40, f)*(.6+.4*lis)*(1-.4*g/36); if (R() > p) continue;
    const k = R(), sorte = vn(px, pz, 90) > .45 ? (k < .85 ? 0 : 1) : (k < .25 ? 0 : 1), H = sorte === 0 ? .030+.018*R() : .026+.016*R(); if (enLande(px, pz)) continue; L.push(px, pz, y, H, H*(sorte === 1 ? .33 : .21), sorte, -2); }
  return Float32Array.from(L);
}
// R035: soft forest edge. The dense far forest stops on the straight border of the near map; inside the border, trees are added in a 100 m band, density rising toward the border, irregular by value noise
function boiseLisiere(t) {
  const m = t.meta, R = alea(83), pas = 4.5/M, L = [], X1 = m.X0+m.n[1]*m.PAS-.03, Z1 = m.Z0+m.n[0]*m.PAS-.03, B = 100/M;
  for (let x = m.X0+.03; x < X1; x += pas) for (let z = m.Z0+.03; z < Z1; z += pas) {
    const px = x+(R()-.5)*pas*.9, pz = z+(R()-.5)*pas*.9, e0 = Math.min(px-m.X0, X1-px, pz-m.Z0, Z1-pz); if (e0 < .03 || e0 > B) continue;
    const y = t.hauteur(px, pz), e = 1.5/M, g = Math.atan(Math.hypot((t.hauteur(px+e, pz)-t.hauteur(px-e, pz))/(2*e), (t.hauteur(px, pz+e)-t.hauteur(px, pz-e))/(2*e)))*57.3;
    if (!(y > Y_LAC+.002) || g > 36 || dist(px, pz) < 8) continue;
    const p = (1-e0/B)**1.3*(.35+.65*liss(.25, .6, vn(px+3, pz-8, 38)))*.7; if (R() > p) continue;
    const k = R(), sorte = k < .8 ? 0 : 1, H = sorte === 0 ? .030+.018*R() : .026+.016*R(); L.push(px, pz, y, H, H*(sorte === 1 ? .33 : .21), sorte, -2); }
  return Float32Array.from(L);
}
// R110 : meadow around the castle, the Forbidden Forest is the only wood : the automatic filling keeps a small share of its trees
const clairseme = (a, part) => { const L = []; for (let o = 0; o < a.length; o += 7) { const h = Math.abs(Math.sin(a[o]*9173+a[o+1]*5471)*43758.5453); if (h-Math.floor(h) < part) L.push(...a.subarray(o, o+7)); } return Float32Array.from(L); };
// R037/R039/R040: local tree density set by hand, [x, z, radius (m), density 0-1, max slope (deg), share of conifers, full cover]; trees stay off roads and paving (terrain masks), 8 m from the built volume
// R037: slope right of the great stair (trees allowed 2 m from the stair walls, the slope is narrow), thick broadleaf wood as in the promo shot (camera 5). R039: snowy slope between the gate stair and the bridge, scattered trees, broadleaf and conifer mixed (camera 2)
const ZONES_ARBRES = [[.70, .30, 85, 1, 62, .15, 1], [1.25, -.24, 55, .38, 40, .45], [1.30, -.226, 40, .3, 40, .45], [1.17, -.33, 35, .35, 40, .4], [1.134, -.109, 32, .1, 40, .5], [.500, .300, 27, .62, 60, .6, 1], [.495, .388, 22, .5, 60, .5, 1], [.632, .425, 16, .5, 60, .4, 1],
  [0.330, -1.348, 30, .55, 50, 0, 0, 1], [0.280, -1.403, 20, .5, 50, 0, 0, 1], [0.372, -1.303, 15, .5, 50, 0, 0, 1], [0.431, -1.313, 14, .5, 50, 0, 0, 1], [.74, -.85, 60, .22, 45, 0, 0, 1],
  [.118, .8245, 38, .75, 60, .6, 1], [-.062, .84, 54, .7, 60, .6, 1], [-.64, -1.38, 100, 1, 72, .45, 1]];          // user, 22/12 : where the stacks of blocks were thinned, and the bare mound of the far shore
//           // last four, R080 : low heather and juniper of the moor behind the goals (8th value : bushes only) ; the three before, R078 : the bare rock around the stair paths and the gatehouse
function boiseZones(t) {
  const m = t.meta, R = alea(97), pas = 4.5/M, L = [], D = t.masques.D, [nz, nx] = m.n;
  const route = (x, z) => { const i = Math.floor((z-m.Z0)/m.PAS), j = Math.floor((x-m.X0)/m.PAS); if (i < 0 || j < 0 || i >= nz || j >= nx) return false; const o = 4*(i*nx+j); return D[o+1] > 60 || D[o+3] > 60; };
  for (const [cx, cz, r, dens, gmax, conif = .75, plein = 0, bas = 0] of ZONES_ARBRES) for (let x = cx-r/M; x < cx+r/M; x += pas) for (let z = cz-r/M; z < cz+r/M; z += pas) {
    const px = x+(R()-.5)*pas*.9, pz = z+(R()-.5)*pas*.9, d = Math.hypot(px-cx, pz-cz)*M; if (d > r) continue;
    const y = t.hauteur(px, pz), e = 1.5/M, g = Math.atan(Math.hypot((t.hauteur(px+e, pz)-t.hauteur(px-e, pz))/(2*e), (t.hauteur(px, pz+e)-t.hauteur(px, pz-e))/(2*e)))*57.3;
    if (!(y > Y_LAC+.002) || g > gmax || dist(px, pz) < (plein ? 2 : 8) || route(px, pz)) continue;
    const nz = liss(.2, .55, vn(px-5, pz+9, 34)), p = plein ? dens*(1-.35*(d/r)**2)*(.7+.3*nz) : dens*(1-.6*(d/r)**2)*(.3+.7*nz); if (R() > p) continue;
    if (bas) { const hb = .0034+.0040*R()*R(); L.push(px, pz, y, hb, hb*(.75+.35*R()), 2, R() < .6 ? .25 : -2); continue; }
    const k = R(), sorte = k < conif ? 0 : 1, H = sorte === 0 ? .030+.018*R() : .026+.016*R(); L.push(px, pz, y, H, H*(sorte === 1 ? .33 : .21), sorte, -2); }
  return Float32Array.from(L);
}
// R039: snowy slope in front of camera 2, scattered trees and as many bare broadleaves as conifers in the film. R037: the wood right of the great stair is broadleaf in the promo shot (camera 5).
// [x, z, radius (m), broadleaf share, share removed], applied to the source trees only
const MELANGE = [[1.36, -.19, 75, .5, .3], [.72, .33, 95, .75, 0], [.74, -.85, 62, .85, .65], [.44, -1.32, 40, .6, .8]];          // last two : open moor around the stadium (film cameras 36 and 46), brown bushes and a few broadleaves instead of dark conifers
const LANDES = MELANGE.slice(2), enLande = (x, z) => LANDES.some(([a, b, r]) => Math.hypot(x-a, z-b)*M < r);
// trees taken out are only marked here (t.oteMelange, offsets per array) and dropped by the filter of prepareFacette, so the source arrays keep their length (offline layout, arbres.js)
function melange(t) {
  const R1 = alea(61), R2 = alea(67); let chg = 0, ret = 0; t.oteMelange = {};
  for (const k of ['arbres', 'foret']) { const a = t[k]; if (!a?.length) continue; const ote = t.oteMelange[k] = new Set();
    for (let o = 0; o+6 < a.length; o += 7) { const v = Math.round(a[o+6]);
      for (const mel of MELANGE) { const [cx, cz, r, fe, rt] = mel, R = LANDES.includes(mel) ? R2 : R1; if (Math.hypot(a[o]-cx, a[o+1]-cz)*M > r || (v !== -2 && v !== 0)) continue; if (R() < rt) { ote.add(o); ret++; break; } if (a[o+5] < .5 && R() < fe) { a[o+5] = 1; a[o+4] = a[o+3]*.33; chg++; } break; } } }
  journal(`mélange d'essences (caméra 2) : ${chg} conifères changés en feuillus, ${ret} arbres retirés`);
}
// less than d metres from the dirt road or the path to the lake (meta.piste ; null between two lines)
export const surPiste = (P, x, z, d) => P.some((p, i) => { if (!i || !p || !P[i-1]) return false; const [a, b] = p, [c, e] = P[i-1], u = c-a, v = e-b, t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v || 1))); return Math.hypot(x-a-t*u, z-b-t*v)*M < d; });
export function prepareFacette(t, pre = null) { STR = t.strates ?? [];
  if (FAC) melange(t);
  const lac = t.meta.lac, aLac = new Map(); let lacN = 0;
  const garde = {}, filtre = (k, test) => { const a = t[k]; if (!a || !a.length) return 0; const keep = new Float32Array(a.length), mk = garde[k] = new Uint8Array(Math.ceil(a.length/56)); let n = 0, ret = 0; for (let o = 0; o+6 < a.length; o += 7) { if (test(a[o], a[o+1], a[o+4], o)) { ret++; continue; } keep.set(a.subarray(o, o+7), n); n += 7; mk[o/7 >> 3] |= 1 << (o/7 & 7); } t[k] = keep.slice(0, n); return ret; };
  const haut = t.hauteur, surLac = (x, z) => haut(x, z) < Y_LAC+3/M && enLac(lac, x, z, 2);          // foot below the lake level, in the water, or within 2 m of the shore (the frozen lake occupies the same outline)
  const lacFin = (x, z) => t.hauteurFine(x, z) < Y_LAC+3/M && enLac(lac, x, z, 2);
  if (!pre) { let n0 = 0; for (const k of ['arbres', 'foret']) { const a = t[k]; for (let o = 0; o+6 < (a?.length ?? 0); o += 7) if (lacFin(a[o], a[o+1])) n0++; }
  journal(`arbres dans le lac ou à moins de 2 m de la rive, relief d'origine (page sans facettes) : ${n0}`); }
  const ajout = FAC && !pre ? (() => { const a = boise(t), b = clairseme(boiseNord(t), .12), l = clairseme(boiseLisiere(t), .05), z = boiseZones(t), c = new Float32Array(a.length+b.length+l.length+z.length); c.set(a); c.set(b, a.length); c.set(l, a.length+b.length); c.set(z, a.length+b.length+l.length); return c; })() : null; if (!FAC) return; const pl = planBlocs(t.hauteurFine, t.meta); { const { coupe, piste } = t.meta, riv = coupe && lac.slice(coupe[0], coupe[1]+1); for (const p of pl.poses) if (!p.muet && (riv && p.c.z > .5 && enLac(riv, p.c.x, p.c.z, 0) || piste && surPiste(piste, p.c.x, p.c.z, 2+p.sz/2) || coupe && p.st === 2 && p.c.z > .65 && Math.abs(p.c.x+.15) < .45 && !(p.c.z > .74 && p.c.z < .87 && enLac(lac, p.c.x, p.c.z, 9) && !enLac(lac, p.c.x, p.c.z, 0)))) p.muet = p.noye = true; }          // boulders in the river or on the dirt road. Same for the blocks of the former steep slope, now lying in a meadow or in the water : only the rocky point where the lake narrows keeps them (user, 23/12)
  let blocN = 0, bandeN = 0, tot = 0;
  if (pre) pre.applique(t); else {
  for (const k of ['arbres', 'foret']) { const r = filtre(k, (x, z, rr, o) => { tot++; if (t.oteMelange?.[k]?.has(o)) return true; if (surLac(x, z)) { lacN++; return true; } if (x*M > 15 && x*M < 40.5 && z*M > -116 && z*M < -34) { bandeN++; return true; } if (pl.bande(x, z)) { bandeN++; return true; } { const q = pl.poses.find(p => dansBloc(p, x, z, 2.5/M+rr)); if (q) { if (blocN < 2) journal(`debug arbre ${x.toFixed(4)},${z.toFixed(4)} r=${rr} dans bloc sz=${q.sz} gros=${q.gros} dalle=${q.dalle} c=${q.c.x.toFixed(4)},${q.c.z.toFixed(4)} X=${q.X.x.toFixed(2)},${q.X.z.toFixed(2)} Z=${q.Z.x.toFixed(2)},${q.Z.z.toFixed(2)}`); blocN++; return true; } } return false; }); }
  if (ajout) { const keep = []; for (let o = 0; o < ajout.length; o += 7) if (!pl.poses.some(p => dansBloc(p, ajout[o], ajout[o+1], 2.5/M)) && !surLac(ajout[o], ajout[o+1])) keep.push(...ajout.slice(o, o+7)); const f = t.foret, n = new Float32Array(f.length+keep.length); n.set(f); n.set(keep, f.length); t.foret = n; t.placeFacette = { garde, ajouts: Float32Array.from(keep) }; journal(`reboisement des pentes autour du cours de vol : ${keep.length/7} arbres ajoutés (cours de vol et nappes nues du nord)`); }
  let reste = 0; for (const k of ['arbres', 'foret']) { const a = t[k]; for (let o = 0; o+6 < (a?.length ?? 0); o += 7) if (pl.poses.some(p => dansBloc(p, a[o], a[o+1], 0)) || surLac(a[o], a[o+1])) reste++; }
  journal(`facettes : ${pl.poses.length} blocs (${pl.ng} gros), arbres retirés : ${blocN} sous les blocs, ${bandeN} dans la bande au pied des murs, ${lacN} dans le lac ou sur la rive (sur ${tot}) ; arbres restant dans un bloc ou dans le lac : ${reste}`); }
  // ground drawn above a castle floor: cells of 1.17 m, target 0
  let sur = 0, plus = 0, nc = 0; for (let i = 0; i < PL.n[0]; i++) for (let j = 0; j < PL.n[1]; j++) { const pf = PL.d[i*PL.n[1]+j]; if (pf > 90) continue; nc++; const x = PL.X0+(j+.5)*PL.PAS, z = PL.Z0+(i+.5)*PL.PAS, y = haut(x, z); if (y > pf+.3/M+1e-5) sur++; else if (y > pf+1e-5) plus++; }
  journal(`sol facetté au-dessus d'un sol du château : ${sur} mailles à plus de 0 (au-dessus du plancher), ${plus} entre le plafond et le plancher, sur ${nc} mailles contrôlées`);
}
// fallen trunk, length 1 along x, base radius .05 : seven sides, tapered, slightly bent, torn root end, two broken branches
function tronc(graine) {
  const R = alea(500+graine), P = [], A = [], X = [-.5, -.44, -.2, .08, .32, .5], ray = [.062, .050, .046, .040, .032, .024], n = 7, an = Array.from({ length: X.length }, () => [(R()-.5)*.018, (R()-.5)*.022]), pt = (i, k) => { const a = k/n*6.2832+.3*i, r = ray[i]*(.88+.24*Math.abs(Math.sin(k*2.3+graine+i*.4))); return [X[i]+(i === 0 ? .03*Math.sin(k*2.7+graine) : i === 5 ? .025*Math.sin(k*3.1) : 0), an[i][0]+Math.cos(a)*r, an[i][1]+Math.sin(a)*r]; };
  const tri = (a, b, c, t) => { P.push(...a, ...b, ...c); A.push(t, 0, t, 0, t, 0); };
  for (let i = 0; i < X.length-1; i++) for (let k = 0; k < n; k++) { const a = pt(i, k), b = pt(i, (k+1)%n), c = pt(i+1, (k+1)%n), d = pt(i+1, k); tri(a, b, c, .5); tri(a, c, d, .5); }
  for (const i of [0, 5]) for (let k = 0; k < n; k++) tri([X[i]+(i ? -.01 : .02), an[i][0], an[i][1]], pt(i, k), pt(i, (k+1)%n), .9);
  for (const [i, s] of [[2, 1], [3, -1]]) { const x = X[i]+R()*.08, h = .09+.06*R(), z = s*(.03+.05*R()), b = [[-.014, 0], [.014, .008], [.002, -.014]].map(([u, w]) => [x+u, an[i][0]+.02, w+s*.012]), e = [x+.05, h, z]; for (let k = 0; k < 3; k++) tri(b[k], b[(k+1)%3], e, .4); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(A), 2)); g.computeVertexNormals(); return g;
}
// hand-placed transition pieces (transitions.json) : rocks standing on the (stamped) ground where the terrain meets a wall. Disabled with ?transitions=0
// element : { type: 'rocher' | 'gros', c: [x, z] world, taille: width m, rot: degrees, graine: kit seed, haut: height/width ratio, enfonce: sink in metres under the lowest ground of the footprint (negative raises, for stacking) } ; optional top-level teinte: GLSL vec3 multiplying the rock colour
function poseTransitions(t, scene) {
  if (Q.get('transitions') === '0') return;
  fetch('transitions.json').then(r => r.ok ? r.json() : null, () => null).then(J => {
    if (!J?.elements?.length) return; const mat = matiere('roc_j', null, J.teinte ?? 'vec3(1.08)'), kit = {}, I = new Map(), haut = t.hauteurFine;
    for (const e of J.elements) { if (e.actif === false || e.type === 'glacis' || e.type === 'tronc') continue; const k = e.type + (e.graine ?? 1), g = kit[k] ??= e.type === 'gros' ? gros(e.graine ?? 1) : rocher(e.graine ?? 1);
      if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox, l = e.type === 'gros' ? g.userData.l : (bb.max.x-bb.min.x), h = e.type === 'gros' ? g.userData.h : (bb.max.y-bb.min.y);
      const w = e.taille/M/l, hh = (e.haut ?? .8)*e.taille/M/h, rot = (e.rot ?? 0)*Math.PI/180;
      let lo = 1e9; for (let a = 0; a < 8; a++) for (const rr of [.5, .25]) { const an = a*Math.PI/4+rot; lo = Math.min(lo, haut(e.c[0]+Math.cos(an)*rr*e.taille/M, e.c[1]+Math.sin(an)*rr*e.taille/M)); } lo = Math.min(lo, haut(e.c[0], e.c[1]));
      const y = lo-(e.enfonce ?? .4)/M-bb.min.y*hh;          // the lowest point of the rock is under the lowest ground of its footprint : it can never hang in the air
      const mx = new THREE.Matrix4().compose(new THREE.Vector3(e.c[0], y, e.c[1]), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rot, 0)), new THREE.Vector3(w, hh, w*.9));
      { const P = g.attributes.position, p = new THREE.Vector3(), H = []; for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i).applyMatrix4(mx); H.push((p.y-haut(p.x, p.z))*M); } const s = Math.max(...H); if (Q.get('dev') !== null) globalThis.__tr = (globalThis.__tr ?? []).concat([[e.c[0], e.c[1], e.taille, +s.toFixed(2), +(hh*h*M).toFixed(2)]]); if (s < .42*hh*h*M) continue; }          // almost buried : only a dark splinter would show on the snow (user, 27/12)
      if (!I.has(k)) I.set(k, []); I.get(k).push(mx); }
    for (const [k, L] of I) { const m = new THREE.InstancedMesh(kit[k], mat, L.length); L.forEach((mx, i) => m.setMatrixAt(i, mx)); m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}; m.name = 'transitions'; scene.add(m); m.updateMatrixWorld(true); }
    // fallen trunks of the meadow (R110) : { type:'tronc', c:[x, z], taille: length m, rot: degrees, graine: shape }, laid along the slope of the ground
    { const T = J.elements.filter(e => e.type === 'tronc' && e.actif !== false), bois = matiere('roc_tronc', null, 'vec3(1.25,.86,.56)');
      for (const gr of new Set(T.map(e => e.graine ?? 1))) { const L = T.filter(e => (e.graine ?? 1) === gr), m = new THREE.InstancedMesh(tronc(gr), bois, L.length);
        L.forEach((e, i) => { const l = e.taille/M, a = (e.rot ?? 0)*Math.PI/180, u = Math.cos(a), v = Math.sin(a), r = .045*l, P = [-.42, .42].map(k => new THREE.Vector3(e.c[0]+u*k*l, haut(e.c[0]+u*k*l, e.c[1]+v*k*l), e.c[1]+v*k*l)), d = P[1].clone().sub(P[0]).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d), c = P[0].add(P[1]).multiplyScalar(.5); c.y = Math.max(c.y, haut(e.c[0], e.c[1])-.3*r)+r*.62; m.setMatrixAt(i, new THREE.Matrix4().compose(c, q, new THREE.Vector3(l, l, l))); });
        m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = false; m.receiveShadow = true; m.raycast = () => {}; m.name = 'troncs'; scene.add(m); m.updateMatrixWorld(true); } }
    // glacis : a sloping stone plinth along a wall foot. { type:'glacis', ligne:[[x,z],...] (wall foot, world), normale:[nx,nz] (towards the outside), haut: m above the ground at the wall, run: horizontal m, enfonce: m under the ground at the outer edge }
    for (const e of J.elements) { if (e.actif === false || e.type !== 'glacis') continue; const P = [], N = e.normale, run = (e.run ?? 3)/M; let n = 0;
      const pts = []; for (let i = 0; i+1 < e.ligne.length; i++) { const [a, b] = e.ligne[i], [c, d] = e.ligne[i+1], L = Math.hypot(c-a, d-b), k = Math.max(1, Math.ceil(L*M/1.5)); for (let j = 0; j < k; j++) pts.push([a+(c-a)*j/k, b+(d-b)*j/k]); } pts.push(e.ligne[e.ligne.length-1]);
      const gy = pts.map(p => haut(p[0], p[1])), lis = gy.map((_, i) => { let a = 0, c = 0; for (let k = -5; k <= 5; k++) { const v = gy[i+k]; if (v !== undefined) { a += v; c++; } } return a/c; });
      const V = pts.map((p, i) => { const wy = lis[i]+(e.haut ?? 3)/M, ox = p[0]+N[0]*run, oz = p[1]+N[1]*run, oy = haut(ox, oz)-(e.enfonce ?? 1)/M; return [[p[0], wy, p[1]], [ox, Math.min(oy, wy-.5/M), oz]]; });
      for (let i = 0; i+1 < V.length; i++) { const [a0, a1] = V[i], [b0, b1] = V[i+1]; P.push(...a0, ...a1, ...b0, ...b0, ...a1, ...b1); n += 2; }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals();
      const m = new THREE.Mesh(g, matiere('glacis', e.couleur ?? 'vec3(.21,.17,.125)')); m.receiveShadow = true; m.castShadow = false; m.raycast = () => {}; m.frustumCulled = false; m.name = 'glacis'; scene.add(m); }
  });
}
export function poseFacette(t, scene, R) {
  mesure(R); if (!FAC || !POSES) return; poseTransitions(t, scene); const b = blocs(t.hauteurFine); for (const o of b.objets) { if (Q.get('sansblocs') === '1') continue; scene.add(o); o.updateMatrixWorld(true); t.groupe.userData.blocs = b.objets; }
  journal(`facettes : blocs ${b.tri} triangles, ${b.appels} appels, ${b.viol} points de bloc à moins de ${MARGE} m du bâti ; ${b.dalles} dalles de pied de mur, ${b.contact} blocs abaissés au pied du mur, ${b.skip} supprimés, ${b.rej} rejetés (un sommet à moins de 0,3 m du bâti ; sommets de blocs dans le bâti après rejet : 0 par construction)`); window.__fac = b; t.blocs = b;
}
function mesure(R) { if (!Q.has('cout')) return; const L = []; R.info.autoReset = false; let n = 0; const f = () => { n++; if (n > 20 && n <= 26) L.push([R.info.render.triangles, R.info.render.calls]); R.info.reset(); if (n === 26) { L.sort((a, b) => a[0]-b[0]); journal(`coût (facette=${Q.get('facette') ?? 1}) par image, ombres et reflet compris : ${L[3][0]} triangles, ${L[3][1]} appels`); } else requestAnimationFrame(f); }; requestAnimationFrame(f); }

// near / far seam: height difference between the drawn near mesh and the far terrain, along the edge of the near map
export function controleRaccord(m, g1, A1, hauteur, fine) {
  const [nz, nx] = g1.n, h1 = (x, z) => { const fi = (z-g1.Z0)/g1.PAS-.5, fj = (x-g1.X0)/g1.PAS-.5, i = Math.max(0, Math.min(nz-2, Math.floor(fi))), j = Math.max(0, Math.min(nx-2, Math.floor(fj))), v = fi-i, u = fj-j, a = A1[i*nx+j], b = A1[i*nx+j+1], c = A1[(i+1)*nx+j], d = A1[(i+1)*nx+j+1]; return a*(1-u)*(1-v)+b*u*(1-v)+c*(1-u)*v+d*u*v; };
  const x0 = m.X0+.01, x1 = m.X0+m.n[1]*m.PAS-.01, z0 = m.Z0+.01, z1 = m.Z0+m.n[0]*m.PAS-.01, R = [];
  for (const H of [hauteur, fine]) { let mx = 0, s = 0, n = 0, mp = null; for (let k = 0; k <= 400; k++) { const t = k/400; for (const [x, z] of [[x0+t*(x1-x0), z0], [x0+t*(x1-x0), z1], [x0, z0+t*(z1-z0)], [x1, z0+t*(z1-z0)]]) { const e = Math.abs(H(x, z)-h1(x, z))*M; if (e > mx) { mx = e; mp = [x.toFixed(2), z.toFixed(2)]; } s += e; n++; } } R.push(`max ${mx.toFixed(2)} m en ${mp}, moyen ${(s/n).toFixed(2)} m`); }
  journal(`raccord proche/lointain (écart de hauteur le long du bord de la map proche) : facetté ${R[0]} ; ancien relief fin ${R[1]}`);
}
