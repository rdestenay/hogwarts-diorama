// Outils communs aux effets de magie : temps partagé, morceaux de shader, matières, géométrie.
import { THREE, U, M, Y_LAC, BRUIT, CIEL } from '../commun.js';
export const V = (x, y, z) => new THREE.Vector3(x, y, z), f1 = v => ({ value: v }); export let sd = 361864785; export const al = () => (sd = sd*16807%2147483647)/2147483647, en = (a, b) => a+(b-a)*al(), lis = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
// ---------- morceaux de shader
export const G = { uMT: f1(0), uPix: f1(900), uAube: f1(0) };
export const VS = `uniform float uMT,uPix,uAube;const float M=${M},YL=${Y_LAC.toFixed(4)};
float ha(float x){return fract(sin(x*12.9898)*43758.5453);}
vec2 tourne(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
vec4 ecran(vec3 p){return projectionMatrix*viewMatrix*vec4(p,1.);}
// image d'un point dans l'eau, posée sur la surface du lac : la profondeur reste juste
float dP=0.;          // distance réelle de l'image dans l'eau : sinon le reflet grossirait près de la caméra
vec3 miroir(vec3 p){vec3 r=vec3(p.x,2.*YL-p.y,p.z)-cameraPosition;dP=length(r);float k=(cameraPosition.y-YL)/max(cameraPosition.y-YL+p.y-YL,1e-5);return cameraPosition+r*k*.997;}
// point lumineux : jamais plus petit que mini pixels, l'intensité baisse d'autant ; vN = rayon du noyau dans la pastille
varying float vN,vF;void pastille(vec3 p,float noyau,float halo,float mini){gl_Position=ecran(p);float k=projectionMatrix[1][1]*uPix*.5*M/max(dP>0.?dP:gl_Position.w,1e-5),n=noyau*k,N=max(n,mini*.5),S=clamp(halo*k,N*2.6,260.);gl_PointSize=S;vN=min(N*2./S,.9);vF=min(1.,n*n/(N*N));}`;
// mélange par « 1 - source » sur les couleurs comprimées : des dizaines de lueurs superposées ne débordent jamais
export const FL = `const float PLAFOND=5.;vec4 lueur(vec3 c){c*=min(1.,PLAFOND/max(max(c.r,max(c.g,c.b)),1e-4));vec3 e=cod(c);return vec4(e,max(e.r,max(e.g,e.b)));}`;
export const FP = `varying float vN,vF;float grain(){float d=length(gl_PointCoord-.5)*2.;return exp(-d*d/(vN*vN))*vF;}float aura(){float d=length(gl_PointCoord-.5)*2.;d=max(0.,1.-d);return d*d*d;}`;
export const matiere = (vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...G, ...(o.u || {}) }, vertexShader: (o.lum ? CIEL : '') + VS + vs, fragmentShader: BRUIT + FL + (o.point ? FP : '') + (o.fciel ? CIEL : '') + fs, toneMapped: false, transparent: !o.opaque, depthWrite: !!o.opaque || !!o.ecrit, side: THREE.DoubleSide, ...(o.opaque ? {} : { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }) });
// ---------- géométrie : positions en mètres, normale, aK = (sorte, a, b)
export class Geo { constructor() { this.p = []; this.n = []; this.k = []; this.i = []; }
  s(p, n, k) { this.p.push(...p); this.n.push(...n); this.k.push(...k); return this.p.length/3-1; }
  // tube passant par des anneaux [x, y, z, rx, ry] (couchés le long de z, ou debout si haut)
  tube(A, m, k, haut = null) { const q = A.map(([x, y, z, rx, ry], a) => Array.from({ length: m }, (_, i) => { const t = i/m*6.2832, c = Math.cos(t), s = Math.sin(t); return haut ? this.s([x+c*rx, y, z+s*ry], [c, .2, s], k) : this.s([x+c*rx, y+s*ry, z], [c, s, a === 0 ? -.5 : a === A.length-1 ? .5 : 0], k); })); for (let a = 0; a+1 < q.length; a++) for (let i = 0; i < m; i++) { const j = (i+1)%m; this.i.push(q[a][i], q[a+1][i], q[a][j], q[a][j], q[a+1][i], q[a+1][j]); } }
  boite(x, y, z, a, b, c, k) { for (const [n, u, v] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) for (const s of [-1, 1]) { const q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([g, h]) => this.s([0, 1, 2].map(d => [x, y, z][d]+[a, b, c][d]*(n[d]*s+u[d]*g+v[d]*h)), n.map(e => e*s), k)); this.i.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  face(P, n, k) { const q = P.map((p, i) => this.s(p, n, Array.isArray(k[0]) ? k[i] : k)); for (let i = 1; i+1 < q.length; i++) this.i.push(q[0], q[i], q[i+1]); }
  fin() { const g = new THREE.InstancedBufferGeometry(), a = (k, v) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)); a('position', this.p); a('normal', this.n); a('aK', this.k); g.setIndex(this.i); return g; } }
export const inst = (g, o) => { for (const k in o) { const [n, d] = o[k]; g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(d), n)); g.instanceCount = d.length/n; } return g; };
export const carre = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };
export const pts = o => { const g = new THREE.BufferGeometry(); for (const k in o) { const [n, d] = o[k]; g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(d), n)); } return g; };
export const RIEN = `{gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=0.;vN=.5;vF=0.;vC=vec3(0.);return;}`;
