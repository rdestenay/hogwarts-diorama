// Aragog and the acromantulas, deep in the Forbidden Forest: a dark hollow between the trunks, webs strung from tree to tree and low veils on the ground, a few spiders around Aragog and some half hidden in the undergrowth.
// Fixed places in the world (chosen by araignees_places.py from the trees really shown: a narrow hollow under the spruces at the far end of the detailed forest map, 345 m from Hagrid's hut, 325 m inside the wood). Nothing depends on the camera to decide where they are.
// Motion is rare, short and calm: a front leg that lifts, a palp, a spider that steps a metre away and comes back to the exact same place. At rest nothing is computed and nothing asks for a new frame.
// Far or outside the view: invisible, no draw call. In low quality the `loin` block of app.js already hides the whole magic group.
// Spiders use a standard material through equipe(): same light, same fog, same shadows received (nothing is drawn into the static shadow map nor the lake reflection).
// The shade of the lair is painted, not lit : the ground under it is multiplied towards dark earth and dead leaves, and the spiders and webs inside lose most of the direct sun.
// URL : ?araignees=0 removes everything (comparisons) ; ?araignees=1 forces a movement every few seconds and logs it in the server journal (checks) ;
//       ?araignees=pose freezes three movements half way ; ?araignees=film plays two movements on the capture clock (&t=20 is the start, then seconds).
// Control poses for captures : lair cible=1.646,-0.334,-1.662&dist=26&az=25&el=24&fov=50 ; Aragog close cible=1.646,-0.330,-1.662&dist=9&az=205&el=10&fov=45
import { THREE, U, M, equipe } from '../common.js';
import { matiere } from './tools.js';
const QS = typeof location === 'undefined' ? new URLSearchParams() : new URLSearchParams(location.search), MODE = QS.get('araignees');
export const SANS = MODE === '0';
const FORCE = MODE === '1', FILM = MODE === 'film', CAPTURE = QS.has('capture');
// written from araignees_places.py (sorties/terrain/finale, arbres_places_normal) : x, z in world units
const CENTRE = [1.646, -1.662], ARAGOG_CAP = 205;          /* Aragog faces the open side of the clearing (degrees from +z towards +x) */
const ACRO = [[1.6795, -1.6769, 319], [1.6423, -1.6814, 336], [1.6213, -1.6884, 58]];          /* around Aragog : x, z, heading */
const CACHEES = [[1.4782, -1.5701, 1.4826, -1.5667], [1.6229, -1.4613, 1.6311, -1.4749], [1.4242, -1.6766, 1.4191, -1.6831]];          /* half hidden : x, z, then the trunk it hugs */
const TOILES = [[1.6171, -1.665, 1.6377, -1.6491], [1.6377, -1.6491, 1.6631, -1.6348], [1.659, -1.679, 1.6771, -1.6571], [1.6349, -1.6951, 1.659, -1.679], [1.6171, -1.665, 1.6211, -1.6415], [1.6631, -1.6348, 1.6771, -1.6571], [1.6211, -1.6415, 1.6349, -1.625], [1.6098, -1.6094, 1.6349, -1.625], [1.599, -1.6971, 1.5979, -1.6688], [1.5979, -1.6688, 1.5851, -1.6431]];          /* trunk to trunk, nearest first */
const ISOLEES = [[1.4706, -1.5953, 1.4796, -1.6072], [1.6031, -1.4831, 1.6203, -1.4954], [1.393, -1.6809, 1.399, -1.658]];
const NI = 1+ACRO.length+CACHEES.length, RAYON_CREUX = 16;
// distances (m, for a 42° field) : the lair is drawn closer than LOIN_NID, a hidden spider closer than LOIN_CACHE ; movement only closer than PRES
const LOIN_NID = 110, LOIN_CACHE = 55, PRES = 45;
let graine = 7; const al = () => (graine = graine*16807%2147483647)/2147483647, en = (a, b) => a+(b-a)*al(), lis = x => { x = Math.min(1, Math.max(0, x)); return x*x*(3-2*x); };
// shade of the lair (0..1) at a world point, in GLSL : full within 8 m of the centre, none beyond 16 m
const OMBRE = `float ombreNid(vec3 w){return 1.-smoothstep(8.,16.,length(w.xz-vec2(${CENTRE[0]},${CENTRE[1]}))*293.);}`;
// ---------- rig (metres, acromantula at scale 1 ; forward +z, up +y, ground y = 0) : 8 legs of four segments (knee raised above the body), then the two palps
const HANCHE = [], JAMBES = [];
{ const PHI = [30, 64, 108, 146], RZ = [.55, .38, .20, .02], RL = [1.8, 1.55, 1.5, 1.75], GENOU = [1.58, 1.52, 1.48, 1.54];
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const f = s*PHI[k]*Math.PI/180, d = [Math.sin(f), Math.cos(f)], h = [s*.27, .78, RZ[k]], R = RL[k], at = (q, y) => [h[0]+d[0]*q*R, y, h[2]+d[1]*q*R];
    HANCHE.push([...h, f]); JAMBES.push([h, at(.36, GENOU[k]), at(.54, GENOU[k]-.16), at(.86, .34), at(1, 0)]); }
  for (const s of [-1, 1]) { const h = [s*.13, .70, .70]; HANCHE.push([...h, s*.25]); JAMBES.push([h, [s*.20, .64, .96], [s*.23, .28, 1.08]]); } }
// ---------- geometry : flat faces, one colour per face (non indexed), aG = (leg 0..9 or -1, part, 0)
class Corps {
  constructor() { this.p = []; this.c = []; this.g = []; }
  tri(a, b, c, col, g) { for (const v of [a, b, c]) { this.p.push(...v); this.c.push(col.r, col.g, col.b); this.g.push(...g); } }
  // ellipsoid : centre, radii, rings, sectors, colour of a face from its centre
  ovo(o, r, nl, ns, teinte, g, bosse = 0) { const P = []; for (let i = 0; i <= nl; i++) { const t = i/nl*Math.PI, row = []; for (let j = 0; j < ns; j++) { const f = (j+.5*(i%2))/ns*2*Math.PI, k = i && i < nl ? 1+bosse*(al()-.5) : 1; row.push([o[0]+r[0]*Math.sin(t)*Math.sin(f)*k, o[1]+r[1]*Math.cos(t)*k, o[2]+r[2]*Math.sin(t)*Math.cos(f)*k]); } P.push(row); }
    for (let i = 0; i < nl; i++) for (let j = 0; j < ns; j++) { const a = P[i][j], b = P[i][(j+1)%ns], c = P[i+1][j], d = P[i+1][(j+1)%ns], m = [(a[0]+d[0])/2, (a[1]+d[1])/2, (a[2]+d[2])/2]; if (i) this.tri(a, c, b, teinte(m), g); if (i < nl-1) this.tri(b, c, d, teinte(m), g); } return P; }
  // tapered prism between two points ; col(face, how much the face looks up)
  tige(a, b, r0, r1, n, col, g) { const d = new THREE.Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize(), u = new THREE.Vector3(0, 1, 0).cross(d); if (u.lengthSq() < 1e-4) u.set(1, 0, 0); u.normalize(); const v = d.clone().cross(u), R = (o, r, j) => { const t = j/n*2*Math.PI; return [o[0]+(u.x*Math.cos(t)+v.x*Math.sin(t))*r, o[1]+(u.y*Math.cos(t)+v.y*Math.sin(t))*r, o[2]+(u.z*Math.cos(t)+v.z*Math.sin(t))*r]; };
    for (let j = 0; j < n; j++) { const c = col(j, Math.sin((j+.5)/n*2*Math.PI)*Math.sign(v.y || 1)), A = R(a, r0, j), B = R(a, r0, j+1), C = R(b, r1, j), D = R(b, r1, j+1); this.tri(A, C, B, c, g); this.tri(B, C, D, c, g); this.tri(b, D, C, c, g); } }
  fin() { const g = new THREE.InstancedBufferGeometry(), a = (k, v, n = 3) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); a('position', this.p); a('color', this.c); a('aG', this.g); g.computeVertexNormals(); return g; }
}
const C = h => new THREE.Color(h), jit = (c, d) => { const h = {}; c.getHSL(h); return new THREE.Color().setHSL(h.h, h.s, Math.max(.005, h.l*(1+(al()-.5)*2*d))); };
function araignee(vieux) {
  const g = new Corps(), CORPS = vieux ? C('#1a1411') : C('#1c1611'), DOS = vieux ? C('#221b16') : C('#261d16'), VENTRE = C('#0f0b09'), PATTE = vieux ? C('#2b2521') : C('#211913'), GRIS = C('#625d56'), SOMBRE = C('#14100d');
  const teinte = (base, dos) => m => { const c = jit(m[1] > dos ? DOS.clone().lerp(base, .45) : m[1] < dos-.25 ? VENTRE : base, .16); return al() < .2 ? c.multiplyScalar(.82) : c; };
  g.ovo([0, .80, .30], [.36, .25, .45], 6, 9, teinte(CORPS, .9), [-1, 0, 0], vieux ? .16 : .10);          /* cephalothorax */
  g.ovo([0, .93, -.66], [.57, .47, .74], 7, 11, teinte(CORPS, 1.0), [-1, 0, 0], vieux ? .22 : .12);          /* abdomen */
  g.tige([0, .86, -.05], [0, .86, .06], .17, .2, 6, () => jit(SOMBRE, .1), [-1, 0, 0]);          /* waist */
  for (const s of [-1, 1]) g.tige([s*.09, .74, .70], [s*.07, .47, .82], .065, .03, 5, () => jit(SOMBRE, .12), [-1, 0, 0]);          /* chelicerae */
  const OEIL = vieux ? C('#45494b') : C('#0b0908'), ko = vieux ? .8 : 1;          /* Aragog is blind : dull milky eyes */
  for (const [x, y, z, r] of [[-.06, .99, .62, .035], [.06, .99, .62, .035], [-.13, .96, .60, .025], [.13, .96, .60, .025], [-.04, 1.02, .55, .02], [.04, 1.02, .55, .02], [-.16, .93, .55, .02], [.16, .93, .55, .02]]) g.ovo([x, y, z], [r*ko, r*ko, r*ko], 2, 4, () => jit(OEIL, .05), [-1, 0, 0]);
  // legs : femur up to the raised knee, patella, tibia down, tarsus slightly flared at the foot ; Aragog's are greying on top only
  JAMBES.forEach((J, i) => { const palpe = i > 7, r = palpe ? [.05, .04, .026] : [.064, .052, .042, .028], bout = palpe ? .022 : .034;
    for (let s = 0; s+1 < J.length; s++) { const bande = (j, h) => jit(vieux ? PATTE.clone().lerp(GRIS, .42*Math.max(0, h)*(al() < .7 ? 1 : .3)) : PATTE.clone().multiplyScalar(.85+.3*Math.max(0, h)), .12), r1 = s+2 < J.length ? r[s+1] : bout;
      g.tige(J[s], J[s+1], r[s]*(s ? 1 : 1.1), r1, 5, bande, [i, 1, 0]); if (s+2 < J.length) g.ovo(J[s+1], [r[s+1]*1.2, r[s+1]*1.2, r[s+1]*1.2], 2, 5, () => jit(SOMBRE, .15), [i, 1, 0]); } });
  // fur : rounded tufts half sunk in the back (no spikes), a little lighter brown than the skin
  const nt = vieux ? 34 : 10, POIL = vieux ? C('#241d18') : C('#251c15'); for (let k = 0; k < nt; k++) { const ab = al() < .72, t = en(.1, 1.5), f = en(-2.6, 2.6), o = ab ? [0, .93, -.66] : [0, .80, .30], R = ab ? [.57, .47, .74] : [.36, .25, .45], n = [Math.sin(t)*Math.sin(f), Math.cos(t), Math.sin(t)*Math.cos(f)], rr = (vieux ? en(.10, .16) : en(.07, .1))*(ab ? 1 : .7);
    g.ovo([o[0]+n[0]*(R[0]-rr*.45), o[1]+n[1]*(R[1]-rr*.45), o[2]+n[2]*(R[2]-rr*.45)], [rr, rr*.72, rr*1.15], 2, 5, () => jit(POIL, .18), [-1, 0, 0], .2); }
  return g.fin();
}
// ---------- shaders
const VPARS = `attribute vec3 aG;attribute vec4 aP,aQ;uniform vec4 uEt[${NI}],uPa[${NI}],uHip[10];
vec3 tourneA(vec3 v,vec3 a,float t){float c=cos(t),s=sin(t);return v*c+cross(a,v)*s+a*dot(a,v)*(1.-c);}`;
// aP : ground point (units), heading ; aQ : scale, ground slope x, z, spider index. uEt : step dx, dz (m), extra heading, gait phase ; uPa : lifted leg, lift, walking, palps
const VCORPS = `{int ii=int(aQ.w+.5);vec4 e=uEt[ii],f=uPa[ii];vec3 p=position;
 if(aG.x>-.5){int li=int(aG.x+.5);vec4 h=uHip[li];vec3 d=vec3(sin(h.w),0.,cos(h.w)),ax=normalize(cross(d,vec3(0.,1.,0.)));float lv=0.,sw=0.;
  if(li<8){float gr=mod(float(li<4?li:li+1),2.),ph=e.w*6.2832+gr*3.1416;sw=.20*sin(ph)*f.z;lv=max(0.,cos(ph))*.30*f.z;if(abs(float(li)-f.x)<.5){lv+=.62*f.y;sw+=.12*f.y;}}
  else lv=f.w*(li==8?.35:.28);
  vec3 q=p-h.xyz;q=tourneA(q,ax,lv);q=tourneA(q,vec3(0.,1.,0.),sw);p=h.xyz+q;}
 p.y+=.035*abs(sin(e.w*6.2832))*f.z-.012*f.y;
 float a=aP.w+e.z,c=cos(a),s=sin(a),c0=cos(aP.w),s0=sin(aP.w);vec3 o=p*aQ.x;vec3 w=vec3(c*o.x+s*o.z,o.y,-s*o.x+c*o.z)+vec3(c0*e.x+s0*e.y,0.,-s0*e.x+c0*e.y);
 w.y+=w.x*aQ.y+w.z*aQ.z;transformed=aP.xyz+w*${M};}`;
// spiders : inside the lair the sun barely gets through ; elsewhere (half hidden under the spruces) a quarter of it
const SORTIE = `{float om=mix(.72,.95,ombreNid(pM));outgoingLight-=reflectedLight.directDiffuse*om;outgoingLight*=1.-.5*om;}`;
// webs : position in world units ; aW = (u, v) in metres in the plane, length, height ; aS = seed, kind (0 orb, 1 tangle), hub u, hub v
const TOILE_V = `attribute vec4 aW,aS;varying vec4 vW,vS;varying vec3 vR;void main(){vW=aW;vS=aS;vR=position-cameraPosition;gl_Position=ecran(position);}`;
const TOILE_F = OMBRE + `varying vec4 vW,vS;varying vec3 vR;
float fil(float d,float w,float pm){return clamp((w+pm*.6-d)/pm,0.,1.)*min(1.,2.4*w/pm);}
void main(){vec2 x=vW.xy;float L=vW.z,Hh=vW.w,pm=max(length(fwidth(x)),1e-4),g=smoothstep(0.,.9,uNeige),w=.0065*(1.+1.1*g),k=0.;
 float bord=min(min(x.x,L-x.x),min(x.y,Hh-x.y));if(bord<0.)discard;
 vec2 q=x-vS.zw;float r=length(q),th=atan(q.y,q.x),R=min(min(vS.z,L-vS.z),min(vS.w,Hh-vS.w))*.97;
 if(vS.y<.5){float N=17.+floor(vS.x*6.),sp=th*N/6.2832+vS.x*7.,ds=abs(fract(sp)-.5)/N*6.2832*r;float an=.10+.04*vS.x,rr=r/an+.18*sin(th*3.+vS.x*20.),dr=abs(fract(rr)-.5)*an;
  k=max(fil(ds,w,pm)*step(.05,r),fil(dr,w*.8,pm)*step(.10,r))*step(r,R);
  for(int i=0;i<4;i++){vec2 cn=vec2(i==1||i==2?L:0.,i>1?Hh:0.)-vS.zw;float t=clamp(dot(q,cn)/dot(cn,cn),0.,1.);k=max(k,fil(length(q-cn*t),w,pm)*step(R*.9,r));}}
 else{for(int i=0;i<6;i++){float a=vS.x*40.+float(i)*1.7,s=.14+.06*float(i);vec2 n=vec2(cos(a),sin(a));float d=abs(fract(dot(x,n)/s+vS.x*float(i+3))-.5)*s;k=max(k,fil(d,w*.8,pm)*step(.45,bruit2(x*1.7+float(i)*3.1+vS.x*9.)));}k*=smoothstep(0.,.3,bord);}
 k*=smoothstep(.74,.62,bruit2(x*1.1+vS.x*13.))*smoothstep(0.,.08,bord);
 float pl=smoothstep(.9,.03,pm);k*=mix(.25,1.,pl);if(k<.004)discard;
 float om=ombreNid(cameraPosition+vR);vec3 Lu=(uAmbHaut*.80+uAmbBas*.20)*(1.-.45*om)+uDirect*(.22+.35*pow(max(dot(normalize(vR),uAstre),0.),6.))*(1.-.85*om);vec3 c=mix(vec3(.80,.81,.82),vec3(.93,.96,1.),g)*Lu+vec3(.020,.024,.032)*uNuit;
 float A=k*(.36+.34*g);gl_FragColor=vec4(cod(brume(c,vR,cameraPosition.y))*A,A);}`;
// hollow : the ground under the lair multiplied towards dark earth in shade, with blotches of dead leaves (what is drawn keeps its light and shadows) ; under snow, only a cold shade
const CREUX_V = `attribute vec3 aR;varying vec3 vA;void main(){vA=aR;vec3 r=position-cameraPosition;gl_Position=ecran(position-r*min(1.2*M/length(r),.5));}`;          /* pulled 1.2 m towards the eye : the terrain tiles may stand a little above the height grid */
const CREUX_F = `varying vec3 vA;void main(){float r=vA.x,n=bruit2(vA.yz*.35)*.6+bruit2(vA.yz*1.3)*.4,k=1.-smoothstep(.36,1.,r+(n-.5)*.3),ne=smoothstep(0.,.9,uNeige);
 float f=bruit2(vA.yz*3.1+7.)*.55+bruit2(vA.yz*7.3+3.)*.45;vec3 t=mix(vec3(.30,.19,.12)*(.6+.3*n),vec3(.52,.30,.15)*.62,smoothstep(.56,.74,f)*.7);t=mix(t,vec3(.58,.62,.72),ne);
 gl_FragColor=vec4(mix(vec3(1.),t,k*(1.-.2*ne)),1.);}`;
export class Araignees {
  constructor(m) {
    this.m = m; this.pret = false; this.cadence = 0; this.prochain = 8; this.ev = null;
    this.u = { uEt: { value: Array.from({ length: NI }, () => new THREE.Vector4()) }, uPa: { value: Array.from({ length: NI }, () => new THREE.Vector4(-1, 0, 0, 0)) }, uHip: { value: HANCHE.map(h => new THREE.Vector4(...h)) } };
    const mat = equipe(new THREE.MeshStandardMaterial({ name: 'araignee', vertexColors: true, flatShading: true, roughness: 1, metalness: 0, side: THREE.DoubleSide }), 'araignee', { uniforms: this.u, vPars: VPARS, vCorps: VCORPS, fPars: OMBRE, sortie: SORTIE });
    const I = n => ({ aP: new THREE.InstancedBufferAttribute(new Float32Array(4*n), 4), aQ: new THREE.InstancedBufferAttribute(new Float32Array(4*n), 4) });
    const ga = araignee(true), gb = araignee(false); this.iA = I(1); this.iB = I(NI-1); for (const [g, i, n] of [[ga, this.iA, 1], [gb, this.iB, NI-1]]) { g.setAttribute('aP', i.aP); g.setAttribute('aQ', i.aQ); g.instanceCount = n; }
    this.oA = new THREE.Mesh(ga, mat); this.oB = new THREE.Mesh(gb, mat); for (const o of [this.oA, this.oB]) o.receiveShadow = true;
    // sites : 0 lair, then one per hidden spider ; centre, radius (units), distance (m)
    this.S = [{ c: new THREE.Vector3(CENTRE[0], 0, CENTRE[1]), r: 15*M, loin: LOIN_NID, v: false }, ...CACHEES.map(([x, z]) => ({ c: new THREE.Vector3(x, 0, z), r: 5*M, loin: LOIN_CACHE, v: false }))]; for (const s of this.S) s.sp = new THREE.Sphere(s.c, s.r);
    // spiders : index, site, place, heading (rad), scale
    this.A = [{ i: 0, s: 0, x: CENTRE[0], z: CENTRE[1], cap: ARAGOG_CAP*Math.PI/180, k: 1.9, vieux: true }, ...ACRO.map(([x, z, c], j) => ({ i: 1+j, s: 0, x, z, cap: c*Math.PI/180, k: en(.92, 1.08) })), ...CACHEES.map(([x, z, tx, tz], j) => ({ i: 1+ACRO.length+j, s: 1+j, x: tx+(x-tx)*.7, z: tz+(z-tz)*.7, cap: Math.atan2(x-tx, z-tz)+en(-1.1, 1.1), k: en(.85, 1) }))];
    m.pose('araignees', this.oA, this.S[0].c, this.S[0].r, 1, 20, 2); m.pose('araignees', this.oB, this.S[0].c, this.S[0].r, 1, 20, 2);
    this.toiles(); this.creux();
  }
  // a web on four corners [x, z, height above the ground (m)] : A, B along the bottom, then B', A' ; kind 0 orb, 1 tangle
  une(Q, kind) { const n = this.wP.length/3, d = (a, b) => Math.hypot(a[0]-b[0], a[1]-b[1])/M, L = d(Q[0], Q[1]), H = Math.hypot(d(Q[0], Q[3]), Q[3][2]-Q[0][2]), s = al();
    Q.forEach((q, i) => { this.wP.push(q[0], 0, q[1]); this.wH.push(q[2]); this.wW.push(i === 1 || i === 2 ? L : 0, i > 1 ? H : 0, L, H); this.wS.push(s, kind, L*en(.4, .6), H*en(.42, .6)); }); this.wI.push(n, n+1, n+2, n, n+2, n+3); }
  toiles() {
    this.wP = []; this.wH = []; this.wW = []; this.wS = []; this.wI = [];
    const vers = (x, z, k) => { const d = Math.hypot(CENTRE[0]-x, CENTRE[1]-z); return [x+(CENTRE[0]-x)/d*k*M, z+(CENTRE[1]-z)/d*k*M]; }, bout = (ax, az, bx, bz) => { const d = Math.hypot(bx-ax, bz-az), o = .3*M; return [[ax+(bx-ax)/d*o, az+(bz-az)/d*o], [bx-(bx-ax)/d*o, bz-(bz-az)/d*o]]; };
    TOILES.forEach(([ax, az, bx, bz], j) => { const [A, B] = bout(ax, az, bx, bz), b = en(.2, 1.0), h = en(3.2, 5.2); this.une([[...A, b], [...B, b+en(-.2, .2)], [...B, h], [...A, h+en(-.4, .4)]], j%4 === 3 ? 1 : 0);
      if (j < 7) { const a = vers(...A, en(1.6, 2.6)), c = vers(...B, en(1.6, 2.6)); this.une([[...a, .05], [...c, .05], [...B, en(.5, .9)], [...A, en(.5, .9)]], 1); } });          /* low veils from the foot of the trunks down to the ground */
    ISOLEES.forEach(([ax, az, bx, bz]) => { const [A, B] = bout(ax, az, bx, bz), b = en(.4, .9), h = en(2.2, 3.2); this.une([[...A, b], [...B, b], [...B, h], [...A, h]], 0); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.wP), 3)); g.setAttribute('aW', new THREE.BufferAttribute(new Float32Array(this.wW), 4)); g.setAttribute('aS', new THREE.BufferAttribute(new Float32Array(this.wS), 4)); g.setIndex(this.wI);
    this.oT = new THREE.Mesh(g, matiere(TOILE_V, TOILE_F, { fciel: true })); this.m.pose('araigneesToiles', this.oT, this.S[0].c, this.S[0].r, 1, 20, 47);
  }
  creux() {
    const n = 20, P = [], R = [], I = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= n; j++) { const a = (i/n*2-1)*RAYON_CREUX, b = (j/n*2-1)*RAYON_CREUX; P.push(CENTRE[0]+a*M, 0, CENTRE[1]+b*M); R.push(Math.hypot(a, b)/RAYON_CREUX, a, b); }
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = i*(n+1)+j; I.push(k, k+1, k+n+1, k+1, k+n+2, k+n+1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aR', new THREE.BufferAttribute(new Float32Array(R), 3)); g.setIndex(I);
    const mt = matiere(CREUX_V, CREUX_F, { fciel: true }); Object.assign(mt, { blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 });
    this.oC = new THREE.Mesh(g, mt); this.m.pose('araigneesCreux', this.oC, this.S[0].c, this.S[0].r, 1, 20, 14);
  }
  // heights from the terrain, once it is known
  pose(sol) {
    const e = 1.5*M, h = (x, z) => sol(x, z); for (const s of this.S) s.c.y = h(s.c.x, s.c.z)+1.5*M;
    for (const a of this.A) { const [I, j] = a.i ? [this.iB, a.i-1] : [this.iA, 0], y = h(a.x, a.z), gx = Math.max(-.35, Math.min(.35, (h(a.x+e, a.z)-h(a.x-e, a.z))/(2*e))), gz = Math.max(-.35, Math.min(.35, (h(a.x, a.z+e)-h(a.x, a.z-e))/(2*e))); I.aP.setXYZW(j, a.x, y-.03*M, a.z, a.cap); I.aQ.setXYZW(j, a.k, gx, gz, a.i); }
    for (const I of [this.iA, this.iB]) { I.aP.needsUpdate = I.aQ.needsUpdate = true; }
    const p = this.oT.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))+this.wH[i]*M); p.needsUpdate = true;
    const q = this.oC.geometry.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, h(q.getX(i), q.getZ(i))+.2*M); q.needsUpdate = true;
    if (MODE === 'pose') { const E = this.u.uEt.value, F = this.u.uPa.value; F[0].set(0, 1, 0, .8); E[1].set(.05, .6, .2, .25); F[1].set(-1, 0, 1, 0); F[2].set(4, 1, 0, 0); }          /* check of the rig : movements frozen half way */
    this.pret = true;
  }
  // dm : seconds since the last call ; zoom : field factor (1 at 42°). Returns the frames per second wanted (0 at rest).
  maj(dm, cam, calme, zoom, fr) {
    if (!this.pret) { if (!this.m.sol) return 0; this.pose(this.m.sol); }
    let vu = false; const pres = []; for (const s of this.S) { const d = Math.max(0, s.c.distanceTo(cam.position)-s.r)/M; s.v = d < s.loin*zoom && fr.intersectsSphere(s.sp); s.d = d; if (s.v) vu = true; }
    const nid = this.S[0].v; this.oA.visible = this.oC.visible = nid; this.oB.visible = this.oT.visible = vu;
    if (!vu) { if (this.ev) this.finit(); return 0; }
    if (FILM) { const t = Math.max(0, U.uTemps.value-20); this.joue({ a: this.A[0], sorte: 'patte', t, jambe: 0 }); this.joue({ a: this.A[3], sorte: 'pas', t, cote: 1, D: 1.1, P: 1.5 }); return 0; }          /* capture check : two movements on the capture clock */
    if (calme || (CAPTURE && !FORCE)) return 0;
    for (const a of this.A) if (this.S[a.s].v && this.S[a.s].d < PRES*zoom) pres.push(a);
    if (!this.ev) { if (!pres.length || !(dm > 0)) return 0; this.prochain -= dm; if (this.prochain > 0) return 0; this.lance(pres[Math.floor(al()*pres.length)]); }
    const v = this.ev; v.t += dm; if (this.joue(v)) { this.finit(); return 15; }          /* one more frame, at rest */
    return this.S[v.a.s].d < 35*zoom ? 24 : 15;
  }
  lance(a) { const r = al(), sorte = a.vieux ? (r < .55 ? 'patte' : r < .85 ? 'palpe' : 'tourne') : (r < .6 ? 'patte' : 'pas'); this.ev = { a, sorte, t: 0, jambe: al() < .5 ? 0 : 4, cote: al() < .5 ? -1 : 1, D: en(.8, 1.4), P: en(3, 6) }; this.note('debut ' + sorte + ' ' + a.i); }
  finit() { if (this.ev) { const i = this.ev.a.i; this.u.uEt.value[i].set(0, 0, 0, 0); this.u.uPa.value[i].set(-1, 0, 0, 0); this.note('fin ' + this.ev.sorte + ' ' + i + ' ' + this.ev.t.toFixed(2) + ' s'); } this.ev = null; this.prochain = FORCE ? en(1.5, 3) : en(20, 45); }
  note(t) { if (FORCE) fetch('/api/journal', { method: 'POST', body: 'ARAIGNEES ' + t }).catch(() => {}); }          /* checks only (?araignees=1, local server) */
  // one short movement ; true when it is over (the spider is back at its exact place)
  joue(v) { const t = v.t, e = this.u.uEt.value[v.a.i], f = this.u.uPa.value[v.a.i];
    if (v.sorte === 'patte') { const T = 2.6; f.set(v.jambe, Math.sin(Math.PI*Math.min(1, t/T))**2, 0, 0); return t > T; }
    if (v.sorte === 'palpe') { const T = 2.2, x = Math.min(1, t/T); f.set(-1, 0, 0, Math.sin(Math.PI*x*2)**2); return t > T; }
    // tourne : Aragog shifts his weight and turns a little, then back ; pas : a step away then back, same place, same heading
    const T1 = v.sorte === 'tourne' ? 2.2 : 2.4, D = v.sorte === 'tourne' ? 0 : v.D, Y = v.cote*(v.sorte === 'tourne' ? .14 : .30), tot = 2*T1+v.P, x = t < T1 ? lis(t/T1) : t < T1+v.P ? 1 : t < tot ? 1-lis((t-T1-v.P)/T1) : 0, mv = t < T1 ? Math.sin(Math.PI*t/T1) : t > T1+v.P && t < tot ? Math.sin(Math.PI*(t-T1-v.P)/T1) : 0;
    const k = v.a.k, pasL = .55*k; e.set(Math.sin(Y*x)*D*x*.5, D*x, Y*x, (D ? D*x/pasL : x*1.2)*(t > T1+v.P ? -1 : 1)+(t > T1+v.P ? 2*(D ? D/pasL : 1.2) : 0)); f.set(-1, 0, Math.min(1, mv*1.6), 0); return t > tot; }
}
