// Roche taillée en bancs (roche_maillage.py) : relief arrondi aux dessus de bancs (rendu par le terrain) + parois à bord droit (ce maillage).
// Couleurs définies dans le monde (numéro de banc, orientation de la face) : rien ne dépend de la vue, du pixel ou du niveau de détail.
import { THREE, equipe, lit } from './commun.js';
import { PATTE } from './patte.js';
const Q = new URLSearchParams(location.search);
export const VARIANTE = Q.get('roche') ?? 'A';
const degonfle = async u => { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${u} : ${r.status}`); return new Uint8Array(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()); };
let META = null;
async function meta(nom) { return META?.terrain === nom ? META : (META = await lit(`../sorties/roche/${nom}/roche.json`).catch(() => null)); }
// relief modifié (dessus des bancs) : Af (hauteurs du terrain proche) et ses normales, sur place
export async function abaisse(nom, m, d) {
  const r = await meta(nom), f = r?.variantes?.[VARIANTE]?.relief; if (!f) return null; const z = await degonfle(`../sorties/roche/${nom}/${f.fichier}`), v = new Int16Array(z.buffer, z.byteOffset, z.byteLength/2), [nz, nx] = m.n, A = d.Af, no = d.no;
  for (let i = 0; i < f.n[0]; i++) for (let j = 0; j < f.n[1]; j++) { const c = v[i*f.n[1]+j]; if (c) { const k = (i+f.i0)*nx+j+f.j0; A[k] += c/100/293; d.H[k] = Math.max(0, Math.min(65535, d.H[k]+Math.round(c/100/293/m.hk))); } }          // H : lu par hauteur() (arbres, caméra)
  // normales recalculées sur la boîte (sans lissage : les dessus de bancs restent plans)
  for (let i = Math.max(1, f.i0-2); i < Math.min(nz-1, f.i0+f.n[0]+2); i++) for (let j = Math.max(1, f.j0-2); j < Math.min(nx-1, f.j0+f.n[1]+2); j++) { const q = i*nx+j, gx = (A[q+1]-A[q-1])/(2*m.PAS), gz = (A[q+nx]-A[q-nx])/(2*m.PAS), l = 127.5/Math.hypot(gx, 1, gz); no[4*q] = 128-gx*l; no[4*q+1] = 128+l; no[4*q+2] = 128-gz*l; }
  return r;
}
export async function chargeRoche(nom) {
  const r = await meta(nom), f = r?.variantes?.[VARIANTE]; if (!f) return null; const z = await degonfle(`../sorties/roche/${nom}/${f.fichier}`);
  const q = new Uint16Array(z.buffer.slice(z.byteOffset, z.byteOffset+f.nv*6)), nc = z.subarray(f.nv*6, f.nv*6+f.nf), ix = new Uint32Array(z.slice(f.nv*6+f.nf, f.nv*6+f.nf+f.ni*4).buffer), cc = z.subarray(f.nv*6+f.nf+f.ni*4);
  const V = new Float32Array(f.nv*3); for (let i = 0; i < f.nv; i++) for (let k = 0; k < 3; k++) V[3*i+k] = f.b0[k]+q[3*i+k]/65535*(f.b1[k]-f.b0[k]);
  // morceaux de ~150 m : chacun est écarté s'il sort du champ
  const K = 150/293, cles = new Map(), off = new Uint32Array(f.nf); let o = 0; for (let i = 0; i < f.nf; i++) { off[i] = o; const a = ix[o]; const c = Math.floor(V[3*a]/K)+','+Math.floor(V[3*a+2]/K); (cles.get(c) ?? cles.set(c, []).get(c)).push(i); o += nc[i]; }
  const geos = [];
  for (const L of cles.values()) { let nt = 0; for (const i of L) nt += nc[i]-2; const P = new Float32Array(nt*9), N = new Float32Array(nt*9), T = new Float32Array(nt*3); let t = 0;
    for (const i of L) { const n = nc[i], o = off[i], a = ix[o]; let nx = 0, ny = 0, nz = 0; for (let k = 1; k < n-1; k++) { const b = ix[o+k], c = ix[o+k+1], ux = V[3*b]-V[3*a], uy = V[3*b+1]-V[3*a+1], uz = V[3*b+2]-V[3*a+2], vx = V[3*c]-V[3*a], vy = V[3*c+1]-V[3*a+1], vz = V[3*c+2]-V[3*a+2]; nx += uy*vz-uz*vy; ny += uz*vx-ux*vz; nz += ux*vy-uy*vx; }
      const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      for (let k = 1; k < n-1; k++) { for (const [s, w] of [[0, a], [1, ix[o+k]], [2, ix[o+k+1]]]) { P.set(V.subarray(3*w, 3*w+3), 9*t+3*s); N.set([nx, ny, nz], 9*t+3*s); T[3*t+s] = cc[i]; } t++; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('aT', new THREE.BufferAttribute(T, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); geos.push(g); }
  const mat = equipe(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, name: 'roche', side: THREE.DoubleSide }), 'ro_' + VARIANTE, { vPars: 'attribute float aT;varying float vT;varying vec3 vNF;', vCorps: 'vT=aT;vNF=normal;', fPars: PATTE + 'varying float vT;varying vec3 vNF;uniform sampler2D uLumSol;uniform vec4 uLumCadre;',
    couleur: `vec3 q=pM*293.;vec3 nF=normalize(vNF);
 // deux ou trois tons de pierre, un par banc ; dessus un peu plus clairs et chauds, faces à l'ombre du ciel un peu plus froides
 vec3 c0=mix(P_ROCHE_S,P_ROCHE*1.12,.62),c=vT<.5?c0*vec3(1.07,1.04,.98):vT<1.5?c0*vec3(.97,.94,.90):c0*vec3(.90,.89,.88);          // même roche que le terrain peint, trois tons chauds proches
 c*=mix(vec3(.90,.93,1.),vec3(1.05,1.02,.97),smoothstep(-.2,.9,nF.y));
 float ru=1.;c=neigeS(c,q,nF,1.,.62,9.,ru);rugosite=ru;diffuseColor.rgb=c;`,
    sortie: `vec2 ul=(pM.xz-uLumCadre.xy)/uLumCadre.zw;vec3 lS=texture2D(uLumSol,ul).rgb;float mL=max(lS.r,lS.g);lS*=mix(1.,mL*mL/(mL*mL+.5),uNeige);outgoingLight+=diffuseColor.rgb*lS/(1.+mL*(.5+2.2*uNeige))*mix(1.9,1.15,uNeige)*uNuit;` });
  return geos.map(g => { const m = new THREE.Mesh(g, mat); m.name = 'roche'; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.raycast = () => {}; return m; });          // ajoutés un à un au groupe du terrain (libere() les détruit avec lui)
}
