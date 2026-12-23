// Animated Quidditch match above the stadium: two teams of seven, Quaffle, Bludgers, Golden Snitch.
// The trajectories (loop computed and checked by quidditch_3d/joueurs.py) are in a small texture; the shaders read everything from it based on time. Per-frame JavaScript: one visibility test and three uniforms.
// Outfits based on the teaser: burgundy robe with gold stripes, hood down the back, gold number; the yellow team is inferred from a yellow sleeve glimpsed in the shot of the stand.
import { THREE, U, BRUIT, CIEL } from './common.js';
import { DUREE, CAPTURE, N, MOBILES, ORIGINE, ROT, ECHELLE, DONNEES } from './players/paths.js';
import { BUTS, PLACES } from './players/crowd.js';
const COUCHE = 3, ALLURE = 1, PRES = 270, LOIN = 400, f1 = v => ({ value: v }), V = (x, y, z) => new THREE.Vector3(x, y, z);          // PRES, LOIN: distances (m) at which the match is fully there / absent, for a 42 degree field of view
const CENTRE = V(...ORIGINE).add(V(-4*ROT[0], 14, 4*ROT[1]).multiplyScalar(ECHELLE)), RAYON = 74*ECHELLE, M = ECHELLE;
const SC = 14.5, DC = 29;          // camera 35: moment shown first, length of one round (s)
const lis = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
// ---------- geometry: three poses of the right arm (broom handle, arm outstretched, ball clutched)
class Geo { constructor() { this.p = []; this.q = []; this.r = []; this.n = []; this.k = []; this.i = []; }
  s(p, n, k, q = p, r = p) { this.p.push(...p); this.q.push(...q); this.r.push(...r); this.n.push(...n); this.k.push(...k); return this.p.length/3-1; }
  // tube along a line of points [x, y, z, rayon, rayon2]; Q and R = same points in the other poses; k(t, a) = (sorte, u, v)
  tube(P, m, k, Q = P, R = P) { const an = L => L.map((c, i) => { const a = L[Math.max(0, i-1)], b = L[Math.min(L.length-1, i+1)], d = V(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize(), x = V(0, 1, 0).cross(d); if (x.lengthSq() < .02) x.set(1, 0, 0); x.normalize(); const y = d.clone().cross(x); return Array.from({ length: m+1 }, (_, j) => { const t = j/m*6.28319, e = x.clone().multiplyScalar(Math.cos(t)).addScaledVector(y, Math.sin(t)); return [[c[0]+x.x*Math.cos(t)*c[3]+y.x*Math.sin(t)*(c[4] ?? c[3]), c[1]+x.y*Math.cos(t)*c[3]+y.y*Math.sin(t)*(c[4] ?? c[3]), c[2]+x.z*Math.cos(t)*c[3]+y.z*Math.sin(t)*(c[4] ?? c[3])], [e.x, e.y, e.z]]; }); });
    const A = an(P), B = Q === P ? A : an(Q), C = R === P ? A : an(R), id = A.map((l, i) => l.map(([p, n], j) => this.s(p, n, k(i/(P.length-1), j/m), B[i][j][0], C[i][j][0]))); for (let i = 0; i+1 < id.length; i++) for (let j = 0; j < m; j++) this.i.push(id[i][j], id[i+1][j], id[i][j+1], id[i][j+1], id[i+1][j], id[i+1][j+1]); }
  boule(c, r, nl, nm, k) { const id = []; for (let a = 0; a <= nl; a++) { const l = []; for (let b = 0; b <= nm; b++) { const t = a/nl*Math.PI, f = b/nm*6.28319, n = [Math.sin(t)*Math.cos(f), Math.cos(t), Math.sin(t)*Math.sin(f)]; l.push(this.s([c[0]+n[0]*r[0], c[1]+n[1]*r[1], c[2]+n[2]*r[2]], n, k(n))); } id.push(l); } for (let a = 0; a < nl; a++) for (let b = 0; b < nm; b++) this.i.push(id[a][b], id[a+1][b], id[a][b+1], id[a][b+1], id[a+1][b], id[a+1][b+1]); }
  nappe(nu, nv, f, k) { const P = []; for (let a = 0; a <= nv; a++) P.push(Array.from({ length: nu+1 }, (_, b) => f(b/nu*2-1, a/nv))); const id = P.map((l, a) => l.map((p, b) => { const u = V(...l[Math.min(nu, b+1)]).sub(V(...l[Math.max(0, b-1)])), v = V(...P[Math.min(nv, a+1)][b]).sub(V(...P[Math.max(0, a-1)][b])), n = v.cross(u).normalize(); return this.s(p, [n.x, n.y, n.z], k(b/nu*2-1, a/nv)); })); for (let a = 0; a < nv; a++) for (let b = 0; b < nu; b++) this.i.push(id[a][b], id[a+1][b], id[a][b+1], id[a][b+1], id[a+1][b], id[a+1][b+1]); }
  fin() { const g = new THREE.InstancedBufferGeometry(), a = (k, v) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), 3)); a('position', this.p); a('aQ', this.q); a('aR', this.r); a('normal', this.n); a('aK', this.k); g.setIndex(this.i); return g; } }
// sortes: 0 broom handle, 1 twigs, 2 robe (u = side, v = length), 3 head, 4 trousers, 5 leather (boots, gloves, pads), 6 robe sleeve (v = length of the arm), 7 hood, 8 bat, 9 metal band, 10 bare hand
function geoJoueur() {
  const g = new Geo(), K = s => (a, b) => [s, b, a]; let sd = 5; const al = () => (sd = sd*16807%2147483647)/2147483647;
  g.tube([[0, .0, -.82, .03], [.012, .015, -.35, .026], [-.008, .035, .15, .024], [.01, .03, .65, .022], [0, .06, 1.02, .02], [0, .10, 1.2, .012]], 6, K(0));
  g.tube([[0, 0, -.80, .035], [0, 0, -.95, .075, .07], [0, -.01, -1.2, .12, .10], [0, -.02, -1.5, .07, .06], [0, -.02, -1.72, .012]], 8, K(1));
  for (let i = 0; i < 12; i++) { const a = i/12*6.283+al()*.4, r = .075+al()*.07, l = 1.5+al()*.4, c = Math.cos(a), s = Math.sin(a); g.tube([[c*.03, s*.03, -.8, .012], [c*r, s*r*.85, -1.15, .011], [c*r*(.75+al()*.5), s*r*.8-.02, -l, .003]], 3, K(1)); }
  g.tube([[0, 0, -.84, .05], [0, 0, -.90, .062]], 8, K(9)); g.tube([[0, 0, -.97, .082, .078], [0, 0, -1.01, .09, .085]], 8, K(9));
  // bust leaning forward
  g.tube([[0, .04, -.36, .13, .10], [0, .13, -.28, .185, .155], [0, .28, -.07, .18, .14], [0, .43, .14, .215, .15], [0, .52, .26, .19, .13], [0, .575, .33, .075, .07]], 10, (a, b) => [2, .3*Math.sin(b*6.283), a*.45]);
  for (const s of [-1, 1]) { g.tube([[s*.09, .10, -.24, .105, .10], [s*.17, .02, .0, .09, .085], [s*.19, -.07, .20, .07, .07], [s*.178, -.15, .13, .05, .05], [s*.165, -.25, -.06, .035, .035]], 7, K(4)); g.tube([[s*.19, -.035, .235, .062, .05], [s*.186, -.10, .215, .07, .066], [s*.178, -.165, .12, .062, .064], [s*.165, -.25, -.06, .055, .06], [s*.157, -.315, -.22, .046, .05], [s*.153, -.345, -.30, .05, .055], [s*.15, -.405, -.36, .05, .045], [s*.15, -.475, -.45, .046, .032], [s*.15, -.50, -.50, .012]], 7, K(5)); }
  // left arm (+x side) on the broom; right arm in three poses
  const bras = (s, P, Q, R) => { const ma = L => [[L[0][0], L[0][1], L[0][2], .10, .10], [(L[0][0]*2+L[1][0])/3, (L[0][1]*2+L[1][1])/3, (L[0][2]*2+L[1][2])/3, .095], [L[1][0], L[1][1], L[1][2], .082, .088], [(L[1][0]+L[2][0])/2, (L[1][1]+L[2][1])/2, (L[1][2]+L[2][2])/2, .082, .09], [L[1][0]+(L[2][0]-L[1][0])*.86, L[1][1]+(L[2][1]-L[1][1])*.86, L[1][2]+(L[2][2]-L[1][2])*.86, .088, .10]], mn = L => { const a = [0, 1, 2].map(i => L[1][i]+(L[2][i]-L[1][i])*.72), d = [0, 1, 2].map(i => L[2][i]-L[1][i]); const l = Math.hypot(...d), e = k => L[2].map((v, i) => v+d[i]/l*k); return [[...a, .045], [...L[2], .042], [...e(.05), .05, .04], [...e(.11), .012]]; };
    g.tube(ma(P), 8, (a, b) => [6, b, a], Q && ma(Q), R && ma(R)); g.tube(mn(P), 6, K(5), Q && mn(Q), R && mn(R)); };
  bras(1, [[.19, .49, .22], [.24, .27, .42], [.04, .09, .66]]);
  const RP = [[-.19, .49, .22], [-.25, .26, .36], [-.04, .085, .54]], RQ = [[-.20, .50, .22], [-.42, .56, .42], [-.60, .66, .68]], RR = [[-.19, .49, .22], [-.36, .27, .20], [-.30, .13, .42]]; bras(-1, RP, RQ, RR);
  const bat = L => { const [x, y, z] = L[2], c = L === RQ ? [-.35, .62, .70] : L === RR ? [-.2, .9, .3] : [-.75, .25, .6], l = Math.hypot(...c), d = c.map(v => v/l); return [[-.10, .018], [.0, .02], [.30, .032], [.52, .045], [.60, .038], [.62, .01]].map(([k, r]) => [x+d[0]*k, y+d[1]*k, z+d[2]*k, r]); }; g.tube(bat(RP), 7, K(8), bat(RQ), bat(RR));
  // head: the face looks ahead, slightly raised
  g.tube([[0, .54, .30, .062], [0, .64, .40, .055]], 7, K(10)); g.boule([0, .735, .455], [.088, .115, .105], 10, 14, n => [3, n[0], n[1]*.35+n[2]]); g.boule([0, .715, .565], [.014, .02, .022], 4, 6, () => [10, 0, 0]); for (const s of [-1, 1]) g.boule([s*.088, .725, .45], [.014, .03, .022], 4, 5, () => [10, 0, 0]);
  for (let i = 0; i < 16; i++) { const a = al()*6.283, h = al(), x = Math.cos(a)*.07*(1-h*.5), z = -.02+Math.sin(a)*.065, y = .075+h*.045; g.tube([[x, .735+y-.02, .455+z, .03], [x*1.25, .735+y+.015, .43+z, .022], [x*1.4, .735+y+.005, .38+z, .004]], 4, K(11)); }
  g.boule([0, .60, .24], [.135, .085, .12], 6, 10, n => [7, n[0], n[1]]); g.tube([[0, .60, .22, .12, .07], [0, .55, .08, .10, .05], [0, .49, -.04, .05, .03], [0, .46, -.10, .008]], 8, (a, b) => [7, b, -1]);
  // robe: tight at the shoulders, open at the front, it spreads out and floats behind; v = long, u = side
  g.nappe(16, 14, (u, v) => { const o = Math.pow(v, .85), l = .235+.20*o, a = u*(1.75-.75*o), y0 = .52-.36*o-.06*o*o, z0 = .28-1.42*o, h = .10+.02*Math.sin(v*3.1)-.02*o; return [Math.sin(a)*l, y0+(Math.cos(a)-.25)*h*1.2+Math.cos(u*9.4)*.022*o, z0+(1-Math.cos(a))*.05]; }, (u, v) => [2, u, v+1]);
  return g.fin();
}
// walking player seen in camera 35: long robe down to the ankles, hood, broom on the shoulder ; same kinds (aK.x) as geoJoueur, so the same colours
function geoMarcheur() {
  const g = new Geo(), K = s => (a, b) => [s, b, a]; let sd = 9; const al = () => (sd = sd*16807%2147483647)/2147483647;
  for (const s of [-1, 1]) g.tube([[s*.10, .02, -.10, .05, .04], [s*.10, .05, .06, .055, .05], [s*.10, .16, -.03, .05]], 6, K(5));
  g.nappe(22, 12, (u, v) => { const o = Math.pow(v, .8), a = u*2.55, l = .19+.23*o, f = 1+.07*o*Math.cos(a*6.); return [Math.sin(a)*l*f, 1.40-1.30*v+.03*Math.cos(a), -Math.cos(a)*(.10+.27*o)*f-.05*o]; }, (u, v) => [2, u, v+1]);
  g.tube([[0, .10, .02, .30, .22], [0, .70, .02, .22, .15], [0, 1.30, .01, .18, .12], [0, 1.44, .0, .07, .06]], 10, (a, b) => [2, .3*Math.sin(b*6.283), a*.45]);
  for (const s of [-1, 1]) g.tube([[s*.19, 1.33, 0, .085], [s*.27, 1.08, .02, .085], [s*.25, .86, .16, .10], [s*.24, .82, .20, .10]], 8, (a, b) => [6, b, a]);
  g.boule([0, 1.40, -.08], [.17, .09, .13], 6, 10, n => [7, n[0], n[1]]); g.tube([[0, 1.40, -.12, .13, .09], [0, 1.25, -.20, .09, .05], [0, 1.10, -.25, .02]], 8, (a, b) => [7, b, -1]);
  g.tube([[0, 1.44, .02, .06], [0, 1.54, .03, .055]], 7, K(10)); g.boule([0, 1.62, .04], [.088, .115, .10], 8, 12, () => [10, 0, 0]); g.boule([0, 1.645, .015], [.100, .110, .100], 8, 12, () => [11, 0, 0]);
  const B = t => [.13+.10*t, 1.02+.62*t, .42-1.02*t]; g.tube([[...B(-.15), .018], [...B(.5), .02], [...B(1), .022]], 6, K(0)); g.tube([[...B(.98), .035], [...B(1.15), .10, .08], [...B(1.32), .09, .07], [...B(1.5), .012]], 8, K(1));
  for (let i = 0; i < 8; i++) { const a = i/8*6.283, r = .05+al()*.05, c = Math.cos(a)*r, d = Math.sin(a)*r, q = (t, k) => { const b = B(t); return [b[0]+c*k, b[1]+d*k, b[2]+d*k*.6]; }; g.tube([[...q(1, .4), .010], [...q(1.2, 1.1), .010], [...q(1.5+al()*.12, 1.2), .003]], 3, K(1)); }
  return g.fin();
}
// the Snitch seen close (cameras 41, 43, 46, 47): engraved gold that mirrors the sky, a dark horizon and the grass; thin veined wings
const OR_VIF = `void main(){voile();vec3 n=normalize(vN3),v=normalize(uVif-cameraPosition);if(!gl_FrontFacing)n=-n;float al=1.;vec3 c;
 if(vK.x>.5){float w=abs(vL.x),ne=smoothstep(.30,.0,abs(fract((vL.z+w*.35)*3.2)-.5)-.36);c=eclaire(vec3(.80,.72,.50),n,1.);al=mix(.62,.26,vK.y)*(.72+.28*ne);}
 else{vec3 q=normalize(vL);float az=atan(q.z,q.y),s=q.x+.16*sin(az*3.),g1=abs(s)-.10,g2=abs(fract((az+q.x*1.9)*1.2732)-.5)-.45,k=max(smoothstep(.035,.0,abs(g1)),smoothstep(-.03,.03,g2)*smoothstep(.14,.24,abs(s))*smoothstep(.97,.80,abs(q.x)));
  vec3 e=reflect(v,normalize(n+.10*k*q));float h=e.y;vec3 ci=mix(vec3(.60,.60,.55),vec3(.78,.82,.86),smoothstep(.1,.9,h)),so=mix(vec3(.05,.05,.035),vec3(.20,.19,.07),smoothstep(-.05,-.7,h));
  c=mix(so,ci,smoothstep(-.06,.10,h))*vec3(1.,.74,.36)*.62+eclaire(vec3(.34,.20,.045),n,1.)*.55;c*=1.-.62*k;c+=uDirect*vec3(1.,.85,.55)*pow(max(dot(e,uAstre),0.),40.)*.5;}
 gl_FragColor=vec4(cod(c*vT+vF3),al);}`;
function geoBalles(a = 8, b = 12) { const g = new Geo(); g.boule([0, 0, 0], [1, 1, 1], a, b, n => [0, n[0], n[1]]); for (const s of [-1, 1]) { const q = [[.7, 0, .15], [2.6, .5, .5], [4.6, .5, .1], [3.4, .2, -.5], [1.6, 0, -.4]].map(p => g.s([s*p[0], p[1], p[2]], [0, 1, 0], [1, p[0]/4.6, s])); for (let i = 1; i < 4; i++) g.i.push(q[0], q[i], q[i+1]); } return g.fin(); }
const inst = (g, o) => { for (const k in o) { const [n, d] = o[k]; g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(d), n)); g.instanceCount = d.length/n; } return g; };
// ---------- common shader: reading trajectories (Catmull-Rom, like the check in joueurs.py)
const VS = `uniform highp sampler2D uTr;uniform float uT,uVoile;const float M=${M};const vec3 ORI=vec3(${ORIGINE.map(v => v.toFixed(7))});const vec2 RT=vec2(${ROT.map(v => v.toFixed(7))});
vec3 tourneS(vec3 p){return vec3(RT.x*p.x+RT.y*p.z,p.y,-RT.y*p.x+RT.x*p.z);}vec3 monde(vec3 p){return ORI+tourneS(p)*M;}
vec4 lit(int i,int l){return texelFetch(uTr,ivec2(i%${N},l),0);}
vec4 lieuA(int e,float t){float s=t*${(N/DUREE).toFixed(4)}+${N}.;int i=int(s);float f=fract(s);vec4 a=lit(i-1,e),b=lit(i,e),c=lit(i+1,e),d=lit(i+2,e);return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);}
vec4 lieu(int e){return lieuA(e,uT);}float vive(int e){return distance(lieuA(e,uT+.06).xyz,lieuA(e,uT-.06).xyz)*${(1.1/.12).toFixed(3)};}          // m/s
vec4 cap(int e){float s=uT*${(N/DUREE).toFixed(4)};int i=int(s)+${N};return mix(lit(i,e+${MOBILES}),lit(i+1,e+${MOBILES}),fract(s));}
float onde(float k,float ph){return sin(uT*floor(k*${(DUREE/120).toFixed(4)}+.5)*${(2*Math.PI/DUREE).toFixed(8)}+ph);}`;          // integer k: the loop closes seamlessly
const FS = `uniform float uVoile;
vec3 eclaire(vec3 c,vec3 n,float creux){float d=dot(n,uAstre);return c*((mix(uAmbBas,uAmbHaut,n.y*.5+.5)+vec3(.24,.155,.08)*uNuit*(.7-.3*n.y))*creux+uDirect*(.8*max(d,0.)+.2*max(d*.5+.5,0.)*creux));}
void voile(){if(uVoile<.999){vec2 p=floor(gl_FragCoord.xy);float s=fract(52.9829*fract(dot(p,vec2(.06711056,.00583715))));if(s>=uVoile)discard;}}`;
const matiere = (u, vs, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...u }, vertexShader: '#define SOMMET\n' + CIEL + VS + vs, fragmentShader: BRUIT + CIEL + FS + fs, toneMapped: false, side: THREE.DoubleSide, ...o });
// 3 x 5 digits for the numbers
const CHIFFRES = [0b111101101101111, 0b010110010010111, 0b111001111100111, 0b111001111001111, 0b101101111001001, 0b111100111001111, 0b111100111101111, 0b111001001010010, 0b111101111101111, 0b111101111001111];
export class Joueurs {
  // opts: qualite 0-2, calme (no movement), debut (seconds into the loop)
  constructor(scene, opts = {}) {
    this.calme = opts.calme ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); this.t = opts.debut ?? 3; this.cadence = 0; this.visible = false; this.racine = new THREE.Group(); this.racine.name = 'joueurs'; this.racine.matrixWorldAutoUpdate = false; this.racine.visible = false; scene.add(this.racine);
    const s = atob(DONNEES), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); const e = new Int16Array(o.buffer), f = new Float32Array(e.length), mi = e.length/2; for (let i = 0; i < e.length; i++) f[i] = i < mi ? e[i]/256 : e[i]/32767;
    this.tex = new THREE.DataTexture(f, N, MOBILES*2, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.u = { uTr: f1(this.tex), uT: f1(0), uVoile: f1(1), uPix: f1(900) }; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sph = new THREE.Sphere(CENTRE, RAYON); this.joueurs(); this.balles(); this.ombres(); this.eclat(); this.sillages(); this.public(); this.jets(); this.marche(); this.qualite(opts.qualite ?? 1);
  }
  ajoute(nom, o, ordre = 0) { o.name = 'joueurs_'+nom; o.frustumCulled = false; o.layers.set(COUCHE); o.renderOrder = ordre; o.matrixAutoUpdate = false; this.racine.add(o); this[nom+'M'] = o; }
  joueurs() {
    const num = [1, 10, 4, 9, 5, 6, 7, 1, 8, 3, 11, 2, 12, 6], I = [], L = []; for (let i = 0; i < 14; i++) { I.push(i, i < 7 ? 0 : 1, i%7, num[i]); L.push((i*.37+.13)%1, (i*.61+.2)%1, (i*.83)%1, .93+.1*((i*.47)%1)); }
    const m = matiere(this.u, `attribute vec3 aQ,aR,aK;attribute vec4 aI,aL;varying vec3 vK,vN3,vF3,vT,vL;flat varying vec4 vI,vA;
void main(){int e=int(aI.x+.5);vec4 l=lieu(e),c=cap(e);vec3 d=normalize(c.xyz),x=normalize(cross(vec3(0.,1.,0.),d)),y=cross(d,x);float r=l.w/64.*.97,cr=cos(r),sr=sin(r);vec3 X=x*cr-y*sr,Y=y*cr+x*sr;
 float b=c.w;vec3 p=mix(position,b>0.?aQ:aR,smoothstep(0.,1.,abs(b)));if(aK.x>7.5&&aK.x<8.5&&(aI.z<3.5||aI.z>5.5))p=vec3(0.,.05,.2);
 if(aK.x>1.5&&aK.x<2.5&&aK.z>1.){float v=aK.z-1.,w=v*v,h=aL.z*6.28;p.y+=w*(.085*onde(190.,-v*5.5+h+aK.y*1.2)+.04*onde(311.,-v*9.+aK.y*4.+h*2.)+.05);p.x+=w*(.07*onde(151.,-v*4.+h)+r*.30);p.x*=1.+.10*w*onde(97.,h);}
 float vi=smoothstep(15.,34.,vive(e));if(p.y>.08&&aK.x>1.5){float q=p.y-.08;p.z+=vi*q*(.30-.1*q);p.y=.08+q*(1.-.30*vi);}          // à pleine vitesse, le joueur se couche sur le balai
 p*=aL.w;vec3 P=l.xyz+vec3(0.,.05*onde(58.,aL.z*9.),0.)+X*p.x+Y*p.y+d*p.z;vec3 W=monde(P),q=W-cameraPosition;vN3=tourneS(X*normal.x+Y*normal.y+d*normal.z);vF3=brume(vec3(0.),q,cameraPosition.y);vT=brume(vec3(1.),q,cameraPosition.y)-vF3;vK=aK;vL=position;vI=aI;vA=aL;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      `varying vec3 vK,vN3,vF3,vT,vL;flat varying vec4 vI,vA;const int CH[10]=int[10](${CHIFFRES});
float chiffre(int n,vec2 p){if(p.x<0.||p.x>=3.||p.y<0.||p.y>=5.)return 0.;int i=int(p.y)*3+int(p.x);return float((CH[n]>>(14-i))&1);}
float bord(float x,float a,float b){float w=fwidth(x)+1e-4;return smoothstep(a-w,a+w,x)*(1.-smoothstep(b-w,b+w,x));}
void main(){voile();vec3 n=normalize(vN3);float k=floor(vK.x+.5),cr=1.;bool rob=k==2.&&vK.z>1.;if(!gl_FrontFacing)n=-n;
 bool g=vI.y<.5;vec3 T=g?vec3(.082,.007,.013):vec3(.40,.245,.018),D=g?vec3(.42,.215,.035):vec3(.030,.026,.022),c;
 if(k==0.)c=vec3(.055,.027,.015)*(.8+.5*bruit(vL*vec3(40.,40.,5.)));else if(k==1.)c=mix(vec3(.075,.034,.017),vec3(.16,.085,.038),bruit(vL*vec3(60.,60.,9.)))*(.7+.4*vK.z);else if(k==9.)c=vec3(.16,.12,.06);
 else if(k==2.||k==6.||k==7.){c=T*(.86+.28*bruit(vL*vec3(9.,9.,4.)+vI.x*7.));float o=0.;
  if(k==6.)o=max(bord(vK.z,.30,.36),bord(vK.z,.42,.48));else if(k==7.)o=vK.z>-.5?bord(abs(vK.y),.80,.93)*step(vK.z,.6):bord(abs(vK.y-.25),.0,.05);
  else if(rob){float v=vK.z-1.,u=vK.y;o=max(bord(v,.955,1.01),bord(abs(u),.93,1.01));vec2 q=vec2(-u*9.,(v-.28)*15.);int nu=int(vI.w+.5);float z=nu>9?max(chiffre(nu/10,vec2(q.x+3.5,q.y)),chiffre(nu%10,vec2(q.x-.5,q.y))):chiffre(nu,vec2(q.x+1.5,q.y));o=max(o,z);cr=.72+.28*smoothstep(0.,.25,v)-.12*cos(u*9.4)*v;if(vN3.y*(gl_FrontFacing?1.:-1.)<0.){c=mix(T*.55,D*.5,.35);o=0.;}}
  else cr=.8;c=mix(c,D,o);}
 else if(k==3.||k==11.){vec3 ch=vA.x<.3?vec3(.028,.018,.013):vA.x<.55?vec3(.10,.05,.022):vA.x<.75?vec3(.30,.19,.08):vec3(.22,.065,.022),pe=mix(vec3(.50,.31,.22),vec3(.16,.085,.05),step(.72,vA.y)*.9);float f=k==11.?1.:1.-smoothstep(.02,.10,vK.z-.10-.30*abs(vK.y));if(k==3.){if(vL.y>.795)f=1.;f*=1.-(1.-smoothstep(.695,.715,vL.y))*smoothstep(.40,.43,vL.z);}c=mix(pe,ch*(.8+.5*bruit(vL*vec3(90.,30.,30.))),f);if(k==3.&&f<.5){float y=length(vec2(abs(vL.x)-.034,(vL.y-.742)*1.3));c=mix(vec3(.02),c,smoothstep(.008,.013,y));c*=1.-.35*bord(vL.y,.764,.770)*step(.014,abs(vL.x))*step(abs(vL.x),.055);c=mix(c,c*vec3(.75,.42,.40),bord(vL.y,.672,.682)*step(abs(vL.x),.026));}}
 else if(k==10.)c=mix(vec3(.50,.31,.22),vec3(.16,.085,.05),step(.72,vA.y)*.9);else if(k==4.)c=g?vec3(.17,.145,.11):vec3(.06,.055,.05);else if(k==5.)c=vec3(.045,.027,.017)*(.8+.5*bruit(vL*30.));else c=vec3(.26,.15,.07);
 gl_FragColor=vec4(cod(eclaire(c,n,cr)*vT+vF3),1.);}`);
    this.ajoute('joueurs', new THREE.Mesh(inst(geoJoueur(), { aI: [4, I], aL: [4, L] }), m));
  }
  balles() {
    const m = matiere(this.u, `attribute vec3 aK;attribute vec3 aI;varying vec3 vK,vN3,vF3,vT,vL;flat varying float vS;
void main(){vec4 l=lieu(int(aI.x+.5));float a=uT*${(2*Math.PI/DUREE*260).toFixed(5)};vec3 p=position,n=normal;if(aK.x>.5){if(aI.z<1.5)p=vec3(0.);else{float b=onde(1900.,0.)*.9*aK.y;p.y+=b*3.;}}else{float c=cos(a),s=sin(a);p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z);n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);}
 vec3 W=monde(l.xyz+p*aI.y),q=W-cameraPosition;vN3=tourneS(n);vF3=brume(vec3(0.),q,cameraPosition.y);vT=brume(vec3(1.),q,cameraPosition.y)-vF3;vK=aK;vL=position;vS=aI.z;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      `varying vec3 vK,vN3,vF3,vT,vL;flat varying float vS;void main(){voile();vec3 n=normalize(vN3);if(!gl_FrontFacing)n=-n;vec3 c=vS<.5?vec3(.28,.035,.022)*(1.-.55*smoothstep(.10,.05,min(abs(vL.x),abs(vL.y)))):vS<1.5?vec3(.030,.028,.030):vK.x>.5?vec3(.75,.66,.42):vec3(.85,.55,.10);vec3 r=eclaire(c,n,1.);vec3 h=normalize(uAstre+vec3(0.,.4,0.));r+=uDirect*pow(max(dot(n,h),0.),24.)*(vS<.5?.05:.35);gl_FragColor=vec4(cod(r*vT+vF3),1.);}`);
    this.ajoute('balles', new THREE.Mesh(inst(geoBalles(), { aI: [3, [14, .17, 0, 15, .14, 1, 16, .14, 1, 17, .055, 2]] }), m));
  }
  // The Snitch where a film shot shows it. p: world position (or null), taille: radius in world units; vide: no match and empty stands (training scenes)
  vifFilm(p, taille = 1, vide = false) {
    if (!this.vifM) { const m = this.ballesM.material, u = { ...m.uniforms, uVif: { value: new THREE.Vector3() }, uTa: f1(1) }; this.uVif = u; const n = new THREE.ShaderMaterial({ uniforms: u, vertexShader: 'uniform vec3 uVif;uniform float uTa;\n' + m.vertexShader.replace('monde(l.xyz+p*aI.y)', 'uVif+tourneS(p*uTa)*M').replace('float a=uT', 'float a=.02*uT'), fragmentShader: 'uniform vec3 uVif;\n' + m.fragmentShader.replace(/void main\(\)\{[\s\S]*$/, OR_VIF), toneMapped: false, side: THREE.DoubleSide, transparent: true }); this.ajoute('vif', new THREE.Mesh(inst(geoBalles(18, 28), { aI: [3, [17, .055, 2]] }), n)); }
    this.vifM.visible = !!p; if (p) { this.uVif.uVif.value.copy(p); this.uVif.uTa.value = taille/M; } if (this.vide !== vide) { this.vide = vide; this.qualite(this.n); }
  }
  ombres() {          // soft spots on the lawn, in the direction of the celestial body
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]); inst(g, { aI: [1, Array.from({ length: 14 }, (_, i) => i)] });
    this.ajoute('ombres', new THREE.Mesh(g, matiere(this.u, `attribute float aI;varying vec2 vP;varying float vO;void main(){int e=int(aI+.5);vec4 l=lieu(e),c=cap(e);vec3 s=vec3(RT.x*uAstre.x-RT.y*uAstre.z,uAstre.y,RT.y*uAstre.x+RT.x*uAstre.z);vec3 o=l.xyz-s*(l.y-.3)/max(s.y,.08);vec2 d=normalize(c.xz),q=vec2(-d.y,d.x);float f=1.+l.y*.02;vec2 p=q*position.x*.55*f+d*(position.z*1.25*f-.2);vP=position.xz;vO=smoothstep(.10,.22,s.y)*(1.-uCouvert)*smoothstep(0.,.5,max(uDirect.r,uDirect.g))/f;
 vec2 b=o.xz+p;if(length(b-vec2(44.,0.))>77.||length(b-vec2(-78.,0.))>107.)vO=0.;vec3 W=monde(vec3(b.x,.32,b.y));gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      `varying vec2 vP;varying float vO;void main(){float a=(1.-smoothstep(.1,1.,length(vP)))*.8*vO*uVoile;if(a<.004)discard;gl_FragColor=vec4(0.,0.,0.,a);}`, { transparent: true, depthWrite: false })), 1);
  }
  eclat() {          // golden glint of the Golden Snitch: a brief sparkle, never continuous
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
    this.ajoute('eclat', new THREE.Points(g, matiere(this.u, `uniform float uPix;varying float vO;varying vec3 vC;void main(){float pr=uT-${CAPTURE.toFixed(2)},s=max(0.,onde(83.,1.)*onde(131.,0.)),e=step(0.,pr)*exp(-max(pr,0.)*.35),taille=.5+2.6*e;vC=vec3(1.,.72,.25);
 vO=(pow(s,3.)+e*(.8+.2*onde(900.,0.)))*uVoile;vec3 W=monde(lieu(17).xyz);gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);if(vO<.004)gl_Position=vec4(0.,0.,2.,1.);gl_PointSize=clamp(taille*M*projectionMatrix[1][1]*uPix*.5/gl_Position.w,3.,90.);}`,
      `varying float vO;varying vec3 vC;void main(){vec2 p=gl_PointCoord*2.-1.;float a=max(0.,1.-length(p)),c=a*a*a+.6*max(0.,1.-abs(p.x)*9.)*a+.6*max(0.,1.-abs(p.y)*9.)*a;vec3 l=vC*c*vO;if(l.r<.004)discard;vec3 e=cod(l*2.2);gl_FragColor=vec4(e,e.r);}`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 2);
    this.avant = R => { const t = R.getRenderTarget(); this.u.uPix.value = t ? t.height : R.domElement.height; }; this.eclatM.onBeforeRender = this.avant;
  }
  // camera 35 : the two teams walk out of the tunnel in two files, red on the left, yellow on the right ; the match is hidden meanwhile. uC = seconds since the first one left the tunnel, one round lasts DC seconds
  marche() {
    const num = [4, 5, 6, 2, 3, 9, 1, 4, 7, 8, 6, 5, 2, 1], I = [], L = []; for (let i = 0; i < 14; i++) { I.push(i, i < 7 ? 0 : 1, i%7, num[i]); L.push((i*.43+.62)%1, (i*.61+.2)%1, (i*.83)%1, .97+.08*((i*.47)%1)); }
    this.uC = f1(SC);
    const m = matiere({ ...this.u, uC: this.uC }, `uniform float uC;attribute vec3 aK;attribute vec4 aI,aL;varying vec3 vK,vN3,vF3,vT,vL;flat varying vec4 vI,vA;
void main(){bool g=aI.y<.5;float s=1.15*uC-aI.z*1.75-(g?0.:.55)-.35*aL.z,x=33.5-s,ph=s*4.3+aL.x*6.28;
 float y=mix(.12,.88,clamp((x-26.)/1.45,0.,1.)),z=(g?.95:-.95)+(aL.y-.5)*.5+(g?.5:-.5)*(1.-smoothstep(16.,26.,x))*aL.x;vec3 p=position;
 if(s<0.||x<4.){gl_Position=vec4(0.,0.,2.,1.);return;}
 if(aK.x>1.5&&aK.x<2.5&&aK.z>1.){float w=(aK.z-1.)*(aK.z-1.);p.x+=w*(.05*sin(ph)+.03*sin(ph*2.+aK.y*4.));p.z-=w*(.10+.05*sin(ph*2.+aK.y*3.));}
 if(aK.x>4.5&&aK.x<5.5)p.z+=.16*sin(ph)*sign(p.x);
 float t=.16*(aL.x-.5)+.04*sin(ph),c=cos(t),d=sin(t);p.xz=vec2(c*p.x+d*p.z,-d*p.x+c*p.z);vec3 n=vec3(c*normal.x+d*normal.z,normal.y,-d*normal.x+c*normal.z);p*=aL.w;p.y+=.025*abs(sin(ph));
 vec3 P=vec3(x-p.z,y+p.y,z+p.x),W=monde(P),q=W-cameraPosition;vN3=tourneS(vec3(-n.z,n.y,n.x));vF3=brume(vec3(0.),q,cameraPosition.y);vT=brume(vec3(1.),q,cameraPosition.y)-vF3;vK=aK;vL=position;vI=aI;vA=aL;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`, '');
    m.fragmentShader = this.joueursM.material.fragmentShader; this.ajoute('cortege', new THREE.Mesh(inst(geoMarcheur(), { aI: [4, I], aL: [4, L] }), m)); this.cortegeM.visible = false;
    // trodden snow: the ring track and the halfway line, brown through the snow (winter only)
    const g = new THREE.BufferGeometry(), v = [], k = [], ix = [], ruban = (n, f, l) => { const o = v.length/3; for (let i = 0; i <= n; i++) { const a = f(i/n), b = f(i/n+.001), dx = b[0]-a[0], dz = b[1]-a[1], e = Math.hypot(dx, dz); for (const c of [-1, 1]) { v.push(a[0]-dz/e*c*l, .15, a[1]+dx/e*c*l); k.push(c, a[0], a[1]); } if (i < n) ix.push(o+2*i, o+2*i+1, o+2*i+2, o+2*i+2, o+2*i+1, o+2*i+3); } };
    ruban(40, t => { const a = (t-.5)*.7; return [-3.528+29.19*Math.cos(a), 58.36*Math.sin(a)]; }, .42); ruban(20, t => [25.3-24*t, 0], .34); for (let i = 0; i < 6; i++) { const o = v.length/3, x0 = 26+i*.29, x1 = i < 5 ? x0+.29 : 31.5, y = i < 5 ? .19+i*.17 : .93, w = i < 5 ? 1.7 : 1.95; for (const [x, z] of [[x0, -w], [x1, -w], [x1, w], [x0, w]]) { v.push(x, y, z); k.push(z/w, i < 5 ? i/5 : .5, 99); } ix.push(o, o+2, o+1, o, o+3, o+2); }          // steps and tunnel floor: trodden dark
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(v), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(k), 3)); g.setIndex(ix);
    this.ajoute('traces', new THREE.Mesh(g, matiere(this.u, `attribute vec3 aK;varying vec3 vK,vL,vF3,vT;void main(){vK=aK;vL=position;vec3 W=monde(position),q=W-cameraPosition;vF3=brume(vec3(0.),q,cameraPosition.y);vT=brume(vec3(1.),q,cameraPosition.y)-vF3;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      `varying vec3 vK,vL,vF3,vT;void main(){float n=bruit(vL*vec3(3.1,1.,3.1))*.6+bruit(vL*vec3(9.,1.,9.)+7.)*.4,a=smoothstep(1.05,.45,abs(vK.x)+(n-.5)*1.1)*(.55+.45*n)*.85*smoothstep(.2,.7,uNeige)*uVoile;bool so=vK.z>90.;if(so)a=smoothstep(1.08,.80,abs(vK.x)+(n-.5)*.35)*(.80+.2*n)*smoothstep(.2,.7,uNeige)*uVoile;if(a<.01)discard;vec3 c=so?mix(vec3(.055,.050,.046),vec3(.13,.115,.10),n):mix(vec3(.20,.145,.09),vec3(.40,.33,.25),n);gl_FragColor=vec4(cod(eclaire(c,normalize(vec3(0.,1.,0.)),1.)*vT+vF3),a);}`, { transparent: true, depthWrite: false })), 1); this.tracesM.visible = false;
  }
  cortege(oui, fige = false) { this.fige = fige; if (this.sort === !!oui) return; this.sort = !!oui; if (oui) this.uC.value = SC; this.cortegeM.visible = this.tracesM.visible = this.sort; this.qualite(this.n); }
  qualite(n) { this.n = n = Math.max(0, Math.min(2, n | 0)); this.ombresM.visible = n > 0; this.eclatM.visible = n > 0; this.sillagesM.visible = n > 0; this.jetsM.material.uniforms.uPas.value = [12, 20, 30][n]; this.publicM.geometry.instanceCount = Math.round(this.places*[.5, .8, 1][n]); if (this.sort || this.vide) for (const k of ['joueurs', 'balles', 'ombres', 'eclat', 'sillages', 'public', 'jets']) this[k+'M'].visible = false; else for (const k of ['joueurs', 'balles', 'public', 'jets']) this[k+'M'].visible = true; return this; }
  sillages() {          // air streak behind fast players: ribbon that follows their past trajectory
    const K = 14, g = new THREE.InstancedBufferGeometry(), p = [], i = []; for (let a = 0; a <= K; a++) { p.push(a/K, -1, 0, a/K, 1, 0); if (a < K) i.push(2*a, 2*a+1, 2*a+2, 2*a+2, 2*a+1, 2*a+3); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setIndex(i); inst(g, { aI: [1, Array.from({ length: 14 }, (_, i) => i)] });
    this.ajoute('sillages', new THREE.Mesh(g, matiere(this.u, `attribute float aI;varying vec2 vP;varying float vO;void main(){int e=int(aI+.5);float a=position.x*.55;vec3 A=lieuA(e,uT-a).xyz,B=lieuA(e,uT-a-.03).xyz,d=A-B;vec3 o=monde(A-normalize(d+1e-6)*1.5),q=normalize(cross(tourneS(d)+1e-7,o-cameraPosition));vP=position.xy;float loin=distance(o,cameraPosition)/M*2.6/projectionMatrix[1][1];vO=smoothstep(20.,36.,vive(e))*(1.+.9*smoothstep(60.,260.,loin));gl_Position=projectionMatrix*viewMatrix*vec4(o+q*position.y*(.10+.22*position.x+.0016*loin*smoothstep(30.,120.,loin))*M,1.);}`,
      `varying vec2 vP;varying float vO;void main(){float a=(1.-vP.x)*smoothstep(0.,.08,vP.x)*(1.-vP.y*vP.y)*.20*vO*uVoile;if(a<.004)discard;vec3 c=cod(uAmbHaut*.8+uDirect*.35);gl_FragColor=vec4(c*a,a);}`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 2);
  }
  jets() {          // the capture: columns of fire and pink powder that light up in a wave along the edge of the stands. Volume computed by ray marching in each column (density, shadow, fire light), no particles.
    // feet on the back rail of the two stands (quidditch_3d/stade.py : pt_lac and pt_col at depth D_T-.15, height HB) ; angles read on the film frame of camera 36
    const L = []; let sd = 11; const al = () => (sd = sd*16807%2147483647)/2147483647, t0 = CAPTURE+.35, G = Math.PI/180, HB = 14.7;
    const lac = (a, t) => L.push(55.17-106.16*Math.cos(a*G), HB+(Math.abs(a) < 4 ? 1.9 : 0), 106.16*Math.sin(a*G), t), col = (u, t) => L.push(-3.53+47.49*Math.cos(u*G), HB, 76.66*Math.sin(u*G), t);
    for (let i = 0; i < 16; i++) lac(-22.3+45*i/15, t0+i/15*1.9);
    for (let i = 0; i < 13; i++) col(34-69*i/12, t0+i/12*1.9);
    this.jetsT = L.filter((_, i) => i%4 === 3);
    // capture scene : 10 evenly spaced jets per side, lit one after the other (w >= 500 marks them ; the vertex shader shows only one family at a time)
    for (let i = 0; i < 10; i++) { lac(20.5-4.75*i, 1000+t0+i*.25); col(-35.5+7.5*i, 1000+t0+i*.25); }
    const A = []; for (let i = 0; i < L.length/4; i++) A.push(al(), .84+.30*al(), al());
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); inst(g, { aJ: [4, L], aG: [3, A] });
    this.ajoute('jets', new THREE.Mesh(g, matiere({ ...this.u, uPas: f1(14), uJH: f1(1), uJL: f1(1), uSc: f1(0) }, `uniform float uJH,uSc;attribute vec4 aJ;attribute vec3 aG;flat varying vec3 vG,vO0,vDer;flat varying float vAge;varying vec3 vD,vF3,vT;
vec3 versS(vec3 p){return vec3(RT.x*p.x-RT.y*p.z,p.y,RT.y*p.x+RT.x*p.z);}
void main(){float sw=step(500.,aJ.w),a=uT-aJ.w+1000.*sw;vAge=a;vG=aG;if(a<0.||a>13.||abs(sw-uSc)>.5){gl_Position=vec4(0.,0.,2.,1.);return;}
 vec3 der=vec3(.55,0.,.85)*(1.5*a*a/(a+3.));vDer=der;vec3 cam=versS(cameraPosition-ORI)/M-aJ.xyz;float JJ=max(1.,uJH);vec3 ce=der*.72+vec3(0.,11.5*JJ,0.),v=normalize(ce-cam),r=normalize(vec3(-v.z,0.,v.x)+vec3(1e-5,0.,0.)),u=cross(r,v);float le=5.6+.5*length(der),co=sqrt(max(0.,1.-v.y*v.y));
 vec3 P=ce+r*position.x*le+u*position.y*(13.*co+le*abs(v.y))*JJ;vO0=cam;vD=P-cam;vec3 W=monde(P+aJ.xyz),q=W-cameraPosition;vF3=brume(vec3(0.),q,cameraPosition.y);vT=brume(vec3(1.),q,cameraPosition.y)-vF3;gl_Position=projectionMatrix*viewMatrix*vec4(W,1.);}`,
      `uniform float uPas,uJH,uJL;flat varying vec3 vG,vO0,vDer;flat varying float vAge;varying vec3 vD,vF3,vT;
const vec2 RS=vec2(${ROT.map(v => v.toFixed(7))});
float ha(float n){return fract(sin(n*91.345+vG.x*47.13)*47453.547);}
void main(){float a=vAge,H=17.*uJH*vG.y*(1.-exp(-2.3*a))+.22*a+.01;
 // repère cisaillé : le vent couche la colonne, le rayon reste une droite
 vec3 o=vO0,d=normalize(vD);vec3 k=vDer*(.7/17.);o-=vDer*.3+k*o.y;d-=k*d.y;
 float R0=min(4.9,3.05+.50*a)*uJL,A=dot(d.xz,d.xz),B=dot(o.xz,d.xz),C=dot(o.xz,o.xz)-R0*R0,D=B*B-A*C;if(D<=0.)discard;D=sqrt(D);float t0=(-B-D)/A,t1=(-B+D)/A,ya=(-.2-o.y)/d.y,yb=(24.*max(1.,uJH)-o.y)/d.y;t0=max(max(t0,min(ya,yb)),0.);t1=min(t1,max(ya,yb));
 float tr=1.,fin=1.-smoothstep(8.,13.,a),vieux=smoothstep(.8,5.,a),feu=smoothstep(0.,.05,a)*(1.-smoothstep(1.05,1.95,a));vec3 col=vec3(0.),L=normalize(vec3(RS.x*uAstre.x-RS.y*uAstre.z,uAstre.y,RS.y*uAstre.x+RS.x*uAstre.z));
 vec3 amb=uAmbHaut*.75+uAmbBas*.35+vec3(.05,.03,.02)*uNuit,alb=mix(vec3(.56,.092,.140),vec3(.66,.29,.325),vieux);
 if(t1>t0){float n=uPas,dt=(t1-t0)/n,j=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))));
  for(float i=0.;i<n;i++){vec3 p=o+d*(t0+(i+j)*dt);float y=p.y,f=y/H;vec2 c=p.xz+(.12+.10*a)*uJL*vec2(sin(y*.42+vG.x*40.+a*.5),cos(y*.36+vG.z*40.-a*.4));float r=length(c);
   // feu : entonnoir étroit au pied, langues qui montent vite
   if(feu>0.&&y<7.){float nf=bruit(vec3(p.xz*1.15+vG.xz*30.,y*.55-a*9.))*.65+bruit(vec3(p.xz*2.6,y*1.2-a*15.+vG.x*9.))*.35,rf=.30+.36*y,e=clamp(1.22-r/rf*(1.-.25*smoothstep(1.,4.,y))-y/5.6+(nf-.5)*(1.5+.42*y),0.,1.)*feu*smoothstep(7.,4.,y);vec3 ce=mix(vec3(1.,.27,.045),vec3(1.,.62,.22),smoothstep(.10,.80,e));e*=e;col+=tr*ce*e*5.6*dt;tr*=exp(-e*.55*dt);}
   // poudre
   float ra=(1.05+.75*smoothstep(0.,.22,f))*(1.+.12*a)*uJL*(1.+.3*f*step(uJL,.99));if(r>ra*1.6||f>1.3)continue;
   float st=bruit(vec3(c*2.7/(1.+.1*a)+vG.xz*20.,f*.9+a*.1))*.7+bruit(vec3(c*6./(1.+.1*a)+vG.zx*20.,f*1.6))*.3,n2=bruit(vec3(c*.85/(1.+.12*a)+vG.zx*30.,f*mix(5.,9.,vieux)-a*.12)),n3=bruit(vec3(c*2.1+vG.xz*50.,f*mix(9.,22.,vieux)-a*.3)),nn=n2*.62+n3*.38;
   float de=smoothstep(1.08,.42,r/ra+(nn-.5)*(1.2+.6*vieux)+(st-.5)*.7*(1.-.6*vieux))*smoothstep(1.02,.80,f+(st-.5)*1.5*(1.-.4*vieux)+.10*r)*smoothstep(-.02,.03+.22*vieux,f+(n3-.5)*.12*vieux);
   de*=mix(1.,smoothstep(.12,.75,nn+.25*(1.-vieux)),.55+.4*vieux)*exp(-max(a-1.5,0.)*.30)*fin*(1.-.90*feu*smoothstep(6.5,.8,y+(nn-.5)*4.));if(de<.004)continue;
   vec3 ps=p+L*1.1;float om=exp(-2.4*smoothstep(1.25,.2,length(ps.xz)/ra)*(.25+1.5*nn)*(1.-.5*vieux));
   vec3 lu=amb*(.55+.45*smoothstep(-1.,1.2,(r/ra)+(y/H-.5)))+uDirect*om*.85+vec3(1.,.50,.16)*feu*2.6*exp(-max(y-1.5,0.)*.40);
   float q=exp(-de*1.75*dt);col+=tr*(1.-q)*alb*lu;tr*=q;if(tr<.015)break;}}
 // traînées incandescentes : fines, portées par la colonne ; largeur jamais sous le pixel, éclat réduit d'autant
 float px=length(vD)*length(fwidth(normalize(vD)))*.5,w=max(.030,px*.75),ec=.030/w;vec3 br=vec3(0.);
 if(a<3.2)for(float i=0.;i<11.;i++){float h1=ha(i+1.),h2=ha(i+21.),an=h1*6.283,vit=.72+.55*h2;vec2 s=vec2(cos(an),sin(an))*(.25+1.35*sqrt(ha(i+41.)));float ar=max(a-.12*ha(i+61.),0.),y=17.*uJH*vG.y*vit*(1.-exp(-2.5*ar))-1.1*ar*ar;s*=.35+.75*min(1.,y/9.);float tt=dot(s-o.xz,d.xz)/A;vec3 p=o+d*tt;float dx=length(p.xz-s),dy=y-p.y,q=exp(-dx*dx/(w*w));float lo=2.8*exp(-ar*.8)+.15,tn=step(0.,dy)*exp(-dy/lo)*.30+exp(-dy*dy/(w*w*3.))*(1.2+.8*sin(a*37.+i*9.));br+=q*tn*mix(vec3(1.,.50,.34),vec3(1.,.86,.70),exp(-ar))*smoothstep(0.,.08,ar)*(1.-smoothstep(1.3+1.4*h2,1.9+1.4*h2,ar));}
 col+=br*5.*sqrt(ec)*(.35+.65*tr);
 // lueur autour du foyer
 {float tt=-B/A;vec3 p=o+d*tt;vec2 g=vec2(length(p.xz),p.y-1.6);float l=length(g);col+=vec3(1.,.40,.12)*feu*(.55*exp(-l*l*.10)+.12*exp(-l*.4))*smoothstep(R0,R0*.35,abs(g.x));}
 float al=1.-tr;if(al<.003&&max(col.r,col.g)<.003)discard;col=col*vT+vF3*al;float m=max(al,.02);vec3 e=cod(col/m)*m;gl_FragColor=vec4(e,al)*uVoile;}`, { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })), 3);
  }
  public() {          // seated spectators: two triangles each, silhouette drawn by the fragment; they stand up at goals and at the catch
    const s = atob(PLACES), o = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) o[i] = s.charCodeAt(i); const e = new Int16Array(o.buffer), n = this.places = e.length/3, p = new Float32Array(e.length); for (let i = 0; i < e.length; i++) p[i] = e[i]/128;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); inst(g, { aP: [3, p] }); g.instanceCount = n;
    this.ajoute('public', new THREE.Mesh(g, matiere({ ...this.u, uJoie: this.uJoie = f1(V(0, 0, 0)) }, `uniform vec3 uJoie;attribute vec3 aP;varying vec2 vP;varying vec3 vF3,vT,vN3;flat varying vec4 vA;flat varying float vD;varying float vL;
void main(){vec4 h=fract(sin(vec4(dot(aP,vec3(12.99,78.23,37.72)),dot(aP,vec3(39.35,11.14,83.16)),dot(aP,vec3(73.16,52.24,9.15)),dot(aP,vec3(26.65,33.71,61.9))))*43758.5453);float eq=h.x<.46?0.:h.x<.80?1.:2.;
 float j=clamp((eq<.5?uJoie.x:eq<1.5?uJoie.y:max(uJoie.x,uJoie.y)*.6)*1.5-h.y*.5,0.,1.),saut=j*abs(sin(uT*(6.5+2.*h.z)+h.w*6.3));
 vec3 W=monde(aP),q=W-cameraPosition;vec2 c=normalize(vec2(q.z,-q.x));float l=.40*(.92+.16*h.z),H=(.98+.12*h.w)*(1.+.42*j);vec3 o=W+(vec3(c.x,0.,c.y)*-position.x*l+vec3(0.,position.y*H-.12+.16*saut,0.)+vec3(c.x,0.,c.y)*.03*onde(40.+floor(h.w*30.),h.z*6.3))*M;
 vP=vec2(position.x*l,position.y*(.98+.12*h.w)*(1.+.42*j));vL=j;vA=vec4(eq,h.yzw);vec3 a=normalize(vec3(-aP.x,0.,-aP.z));vN3=tourneS(normalize(a+vec3(0.,.9,0.)));q=o-cameraPosition;vD=dot(tourneS(a),q);vF3=brume(vec3(0.),q,cameraPosition.y);vT=brume(vec3(1.),q,cameraPosition.y)-vF3;gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}`,
      `uniform vec3 uJoie;varying vec2 vP;varying vec3 vF3,vT,vN3;flat varying vec4 vA;flat varying float vD;varying float vL;
float seg(vec2 p,vec2 a,vec2 b){vec2 d=b-a;return length(p-a-d*clamp(dot(p-a,d)/dot(d,d),0.,1.));}
void main(){vec2 p=vP;float y=p.y-.42*vL*.62,te=length((p-vec2(0.,.80+.26*vL))*vec2(1.12,.92)),co=max(abs(p.x)-mix(.235,.15,smoothstep(.42,.68,y)),y-.68),s=sign(p.x),br=vL>.15?seg(vec2(abs(p.x),p.y),vec2(.17,.60+.26*vL),vec2(.27+.05*sin(vA.z*9.),(.60+.26*vL)+.42*vL))-.045:1.;
 if(te>.115&&co>0.&&br>0.)discard;voile();vec3 n=normalize(vN3+vec3(0.,.25*y,0.));float g=vA.y;vec3 R=vA.x<.5?vec3(.16,.016,.020):vA.x<1.5?vec3(.42,.25,.025):vec3(.05,.07,.10),O=vA.x<.5?vec3(.42,.22,.04):vA.x<1.5?vec3(.035,.03,.028):vec3(.20,.20,.21),c=g<.55?vec3(.022,.021,.026)+.02*vA.z:g<.8?vec3(.09,.065,.045)*(.6+vA.w):R;
 if(te<=.115){vec3 pe=mix(vec3(.46,.29,.21),vec3(.15,.08,.05),step(.75,vA.w)),ch=vA.z<.35?vec3(.03,.02,.015):vA.z<.7?vec3(.11,.06,.028):vec3(.30,.19,.09);c=mix(pe,ch,vD>0.?1.:smoothstep(.015,.035,p.y-.80-.26*vL));if(vA.w<.28)c=mix(c,R,step(.03,p.y-.80-.26*vL));}
 else{float f=abs(y-.64);if(f<.05)c=mix(R,O,step(.5,fract(p.x*9.)));else if(vD<=0.&&abs(p.x-.06)<.035&&y<.64&&y>.34)c=mix(R,O,step(.5,fract(y*9.)));c*=.55+.45*smoothstep(0.,.45,y);if(br<=0.&&p.y>.9+.26*vL)c=vec3(.40,.25,.18);}
 gl_FragColor=vec4(cod((eclaire(c,n,.8)+c*vec3(1.,.42,.14)*uJoie.z*.7)*vT+vF3),1.);}`)));
  }
  // dt: seconds since the previous frame; returns true if the match is visible and moving; this.cadence = useful frames per second
  maj(t, dt, ambiance, cam) {
    const z = cam.projectionMatrix.elements[5]/2.6, v = 1-lis(PRES*z, LOIN*z, Math.max(0, cam.position.distanceTo(CENTRE)/M-40)); this.cadence = 0; this.visible = this.racine.visible = v > .01 && this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsSphere(this.sph);
    if (!this.calme) this.t = (this.t+Math.min(Math.max(dt || 0, 0), .25)*ALLURE)%DUREE; if (this.relance && !this.calme && this.t > CAPTURE+14 && this.t < CAPTURE+30) { this.t = 3; this.relance = false; } if (!this.visible) return false; cam.layers.enable(COUCHE); this.u.uT.value = this.t; this.joie(); this.u.uVoile.value = v; if (this.calme) return false; if (this.sort && !this.fige) this.uC.value = (this.uC.value+Math.min(Math.max(dt || 0, 0), .25))%DC; this.cadence = 30; return true;
  }
  joie() { const j = [0, 0], t = this.t, f = (d, l) => lis(0, .6, d)*(1-lis(l*.5, l, d)); for (const [x, e] of BUTS) j[e] = Math.max(j[e], f(t-x, 5.5)); j[0] = Math.max(j[0], f(t-CAPTURE, 17)); let l = 0; if (t > CAPTURE && t < CAPTURE+5) for (const x of this.jetsT) { const a = t-x; l += lis(0, .05, a)*(1-lis(1.05, 1.95, a)); } this.uJoie.value.set(j[0], j[1], l/this.jetsT.length); }
  // restart the capture sequence : the pink jets rise about 3.5 s later (s = seconds already played, for captures) ; nothing under reduced motion or on the lowest quality ; once the powder has cleared the match starts again from the beginning
  declenche(s = 0) { if (this.calme || this.n < 1) return false; this.t = (CAPTURE-3.15+s+DUREE)%DUREE; this.relance = true; return true; }
  // lower, slimmer and more spaced jets for the capture scene ; the normal match keeps its full-height columns
  profil(scene) { const u = this.jetsM.material.uniforms; u.uSc.value = scene ? 1 : 0; u.uJH.value = scene ? 1.25 : 1; u.uJL.value = scene ? .7 : 1; }
  dispose() { this.racine.removeFromParent(); for (const o of [...this.racine.children]) { o.geometry.dispose(); o.material.dispose(); } this.tex.dispose(); }
}
