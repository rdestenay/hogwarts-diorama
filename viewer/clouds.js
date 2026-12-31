// Clouds: a few volumetric cumulus, few in number, placed in a ring around the site. Each is a cluster of merged spheres
// (smooth surface, round lobes), flat base, lit in three tones: light top, side, cooler underside. They turn slowly around the castle.
//   const n = new Nuages(scene); n.regle(couverture)     // 0: fair weather (three or four clouds in the opening view); 1: overcast sky
// Coût : quelques dizaines de milliers de triangles, un appel par forme, aucun calcul de volume.
import { THREE, U, COD, CIBLE } from './common.js';
const ALEA = s => () => (s = s*48271%2147483647)/2147483647;
// a shape: lobes [x, y, z, r], then smooth surface of their union (logarithm of the sum of exponentials), flattened base
function forme(graine, large) {
  const al = ALEA(graine), L = [], n = 11+Math.floor(al()*5);
  for (let i = 0; i < n; i++) { const x = (i/(n-1)*2-1)*large*(.85+.15*al()), r = (.33-.19*Math.abs(x)/large)*(.6+.65*al()); L.push([x, r*.12, (al()-.5)*.5, r]); }
  for (let i = 0, m = 2+Math.floor(al()*2); i < m; i++) { const x = (al()-.5+(i%2 ? .25 : -.2))*large*.75, r = .20+.17*al(); L.push([x, .20+.22*al()-.25*Math.abs(x)/large, (al()-.5)*.3, r]); }          // two or three irregular bumps
  // value and exact gradient of the field in a single pass: v = log(sum of w)/K, w = exp(K(1-d/r))
  const K = 9, gv = p => { let s = 0, gx = 0, gy = 0, gz = 0; for (const [x, y, z, r] of L) { const a = p[0]-x, b = p[1]-y, c = p[2]-z, d = Math.max(Math.hypot(a, b, c), 1e-6), w = Math.exp(K*(1-d/r)), k = w/(d*r); s += w; gx -= a*k; gy -= b*k; gz -= c*k; } return [Math.log(s)/K, gx/s, gy/s, gz/s]; };
  const sph = new THREE.IcosahedronGeometry(1, 3).attributes.position.array, P = [], N = [];
  for (const [x, y, z, r] of L) for (let t = 0; t < sph.length; t += 9) {
    const T = [0, 1, 2].map(k => [x+sph[t+3*k]*r, y+sph[t+3*k+1]*r, z+sph[t+3*k+2]*r]);
    if (T.every(p => L.some(o => o[3] !== r || o[0] !== x ? Math.hypot(p[0]-o[0], p[1]-o[1], p[2]-o[2]) < o[3]*.93 : false))) continue;          // buried in a neighbour
    for (const p of T) { for (let i = 0; i < 3; i++) { const [v, ...d] = gv(p), q = d[0]*d[0]+d[1]*d[1]+d[2]*d[2]; for (let k = 0; k < 3; k++) p[k] -= v*d[k]/Math.max(q, 1e-6); }
      let d = gv(p).slice(1), l = Math.hypot(...d); d = d.map(c => -c/l); const b = Math.max(0, -.05-p[1]); if (b > 0) { p[1] = -.05-b*.12; d = d.map((c, k) => c*(1-Math.min(1, b*4))+(k === 1 ? -1 : 0)*Math.min(1, b*4)); l = Math.hypot(...d); d = d.map(c => c/l); }
      P.push(...p); N.push(...d); }
  }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return G;
}
// [azimuth (°, same convention as the sun), base height (°), distance, half-width, shape, rank (appears when the coverage exceeds it)]
// opening view (camera at -55°, looking toward 125°, title at top right around 92-103°): a large one on the left, a small one in the middle, a low one on the right under the title
// bases kept 2 degrees over the crests seen from the castle : lower down, a cloud half behind a ridge read as a white dome (review of 30/12)
const PLACE = [[150, 12.5, 17, 1.8, 0, 0], [136, 14.5, 20, .75, 1, .05], [104, 17.5, 16, 1.3, 2, .02], [170, 7, 19, 1.2, 3, .28],
  [20, 12.5, 15, 2.2, 1, .08], [62, 15, 14, 1.8, 4, .12], [205, 9.5, 16, 2.4, 2, .10], [252, 14.5, 15, 2.0, 0, .18], [300, 12.5, 17, 2.6, 3, .14], [338, 15, 14, 1.7, 5, .22],
  [166, 9.5, 16, 1.5, 2, .04], [176, 7.5, 19, .8, 1, .10],          // left part of the sky of cameras 1, 8 and 9
  [85, 26, 11, 1.6, 4, .30], [230, 32, 10, 1.5, 5, .34], [10, 38, 9, 1.4, 1, .40], [165, 30, 10, 1.6, 2, .45],
  [118, 8.5, 18, 1.8, 5, .55], [190, 12, 15, 2.2, 0, .5], [40, 16, 13, 2.0, 3, .58], [280, 18, 13, 2.1, 4, .62], [140, 14, 16, 2.0, 1, .7], [320, 22, 11, 1.8, 2, .75], [95, 12, 17, 1.9, 0, .82], [255, 28, 10, 1.7, 3, .9]];
const VS = `attribute vec4 aP,aQ;uniform float uAng,uCouv;uniform vec3 uC;varying vec3 vN,vW;varying float vH;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,-s,s,c);}
void main(){float k=smoothstep(aQ.z,aQ.z+.15,uCouv),sc=aP.w*k*(.85+.35*uCouv);vec3 p=position*vec3(1.2,.68,1.)*sc,n=normalize(normal*vec3(.83,1.47,1.));p.xz=rot(aQ.x)*p.xz;n.xz=rot(aQ.x)*n.xz;
 vec3 c=aP.xyz-uC;c.xz=rot(uAng)*c.xz;p.xz=rot(uAng)*p.xz;n.xz=rot(uAng)*n.xz;vec3 w=uC+c+p;vN=n;vW=w;vH=clamp(position.y*1.4+.3,0.,1.);gl_Position=k>.002?projectionMatrix*viewMatrix*vec4(w,1.):vec4(2.,2.,2.,1.);}`;
const FS = COD + `uniform vec3 uHorizon,uZenith,uAmbHaut,uDirect,uAstre,uLueur;uniform float uNuit,uCouvert;varying vec3 vN,vW;varying float vH;
// trois tons à bord net (un peu adouci) : dessous froid, flanc, dessus éclairé
void main(){vec3 N=normalize(vN);float l=dot(N,uAstre),t1=smoothstep(-.20,.10,l),t2=smoothstep(.30,.60,l);
 vec3 fr=(uHorizon*.40+uAmbHaut*.30+uZenith*.12)*mix(1.,.45,uNuit),cl=uHorizon*.30+uAmbHaut*.30+(uDirect*.27+uLueur*.25)*(1.-.9*uCouvert),mi=mix(fr,cl,.55);
 vec3 c=mix(mix(fr,mi,t1),cl,t2*(1.-.6*uCouvert));c*=mix(.84,1.,vH)*mix(1.,.55,uNuit);
 vec3 v=normalize(vW-cameraPosition);c+=uNuit*vec3(.022,.032,.055)*pow(1.-abs(dot(N,v)),2.5)*smoothstep(-.3,.4,l);          // nuit : bord argenté du côté de la lune
 c=mix(c,uHorizon*mix(1.,.8,uNuit),.42*(1.-smoothstep(.02,.25,v.y)));gl_FragColor=vec4(cod(c),1.);}`;
export class Nuages {
  constructor(scene) {
    this.u = { uAng: { value: 0 }, uCouv: { value: 0 }, uC: { value: CIBLE.clone() } }; this.groupe = new THREE.Group(); this.groupe.name = 'nuages'; scene.add(this.groupe);
    const mat = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.u }, vertexShader: VS, fragmentShader: FS, toneMapped: false }), LARGE = [1.25, .8, 1.1, 1.5, .75, 1.3];
    // drift: slow rotation around the site, without jumps (uDerive from the weather if present)
    const derive = () => { this.u.uAng.value = -(U.uDerive ? U.uDerive.value*.6 : U.uTemps.value*.00035); };
    // deferred construction, one shape per task: opening the page does not wait for the clouds
    const pose = (g, f) => { const L = PLACE.filter(p => p[4] === f); if (!L.length) return; const A = new Float32Array(4*L.length), Q = new Float32Array(4*L.length);
      L.forEach(([az, el, R, s, , rang], i) => { const a = az*Math.PI/180; A.set([CIBLE.x+Math.sin(a)*R, CIBLE.y+.25+Math.tan(el*Math.PI/180)*R, CIBLE.z+Math.cos(a)*R, s], 4*i); Q.set([a+Math.PI/2+(i%3-1)*.3, 0, rang, 0], 4*i); });
      const G = new THREE.InstancedBufferGeometry(); G.index = null; G.setAttribute('position', g.attributes.position); G.setAttribute('normal', g.attributes.normal); G.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 4)); G.setAttribute('aQ', new THREE.InstancedBufferAttribute(Q, 4)); G.instanceCount = L.length;
      const m = new THREE.Mesh(G, mat); m.frustumCulled = false; m.renderOrder = 30; m.raycast = () => {}; m.onBeforeRender = derive; this.groupe.add(m); };
    let f = 0; const suite = () => { if (f < 6) { pose(forme([11, 23, 37, 51, 67, 83][f], LARGE[f]), f); f++; setTimeout(suite, 30); } }; setTimeout(suite, 400);
  }
  regle(c, nuit = 0) { this.u.uCouv.value = Math.min(1, .22-.12*nuit+c); }
}
