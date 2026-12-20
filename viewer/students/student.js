// Student in wizard robe: common model (walkers, flying lesson). Generic silhouette, no real face.
// Frame: origin between the feet, +Y up, facing +Z, left = +X, 1 unit = 1 m, height 1.55 m (adjust the size with the scale). No dependency on the page, except matiereEleve().
//   geoEleve(niveau)  0 close (600 triangles at most), 1 medium, 2 far ; geoHagrid(niveau) : Hagrid, a separate model (wider, mane and beard, without the student accessories), same levels and same material ; geoBalai(niveau) : the broom on its own, handle along Z, origin at the seat, twigs towards -Z
// Attributs : position, normal,
//   aPartie (1) dominant part: 0 torso, 1 head, 2 left arm, 3 right arm, 4 left leg, 5 right leg
//   aHaut   (3) progressive weights head, left arm, right arm; aBas (3) weights left leg, right leg, knee
//   aSorte  (3) material (see SORTES), then two detail coordinates
// PIVOTS gives the joints; elevePose() (GLSL_POSE) applies them. A single rotation per joint, angle = weight x angle: the robe follows without tearing.
import { THREE, U, equipe } from '../common.js';
export const PARTIES = { torse: 0, tete: 1, brasG: 2, brasD: 3, jambeG: 4, jambeD: 5 };
export const PIVOTS = { tete: [0, 1.29, 0], brasG: [.155, 1.225, -.01], brasD: [-.155, 1.225, -.01], jambeG: [.085, .80, 0], jambeD: [-.085, .80, 0], genouG: [.085, .435, 0], genouD: [-.085, .435, 0], mainG: [.205, .755, .05], mainD: [-.205, .755, .05], HAUTEUR: 1.55, CUISSE: .37, TIBIA: .365 };
export const SORTES = { robe: 0, peau: 1, cheveux: 2, pantalon: 3, chaussure: 4, echarpe: 5, coiffe: 6, capuche: 7, sac: 8, manche: 9, bois: 10, brindilles: 11, criniere: 12 };
const hz = (a, b) => { const x = Math.sin(a*12.9898+b*78.233)*43758.5453; return x-Math.floor(x); };
const li = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
class Geo {
  constructor(forme) { this.p = []; this.n = []; this.h = []; this.b = []; this.k = []; this.q = []; this.i = []; this.forme = forme; }
  // grid (nu x nv) of points f(u, v); ferme: u loops; sens: interior point from which the face must point away; peau(p) = { h: top weight, b: bottom weight, q: part }; sorte(u, v, p) = [s, a, b]
  grille(nu, nv, f, ferme, dedans, peau, sorte) {
    const P = [], N = [], n0 = this.p.length/3, m = ferme ? nu : nu+1, id = (a, b) => a*m+(ferme ? b%nu : b), T = [], vide = t => { const [A, B, C] = t.map(i => P[i]), u = B.map((v, i) => v-A[i]), w = C.map((v, i) => v-A[i]); return Math.hypot(u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]) < 1e-7; };
    const P0 = this.forme ? [] : P; for (let a = 0; a <= nv; a++) for (let b = 0; b < m; b++) { const q = f(b/nu, a/nv, b, a); if (this.forme) { P0.push(q); P.push(this.forme(q)); } else P.push(q); }
    for (let a = 0; a < nv; a++) for (let b = 0; b < nu; b++) for (const t of [[id(a, b), id(a+1, b), id(a, b+1)], [id(a, b+1), id(a+1, b), id(a+1, b+1)]]) if (!vide(t)) T.push(t);
    P.forEach(() => N.push([0, 0, 0])); let s = 0;
    for (const t of T) { const [A, B, C] = t.map(i => P[i]), u = B.map((v, i) => v-A[i]), w = C.map((v, i) => v-A[i]), n = [u[1]*w[2]-u[2]*w[1], u[2]*w[0]-u[0]*w[2], u[0]*w[1]-u[1]*w[0]], d = dedans(A); for (const i of t) for (let k = 0; k < 3; k++) N[i][k] += n[k]; s += n.reduce((x, v, k) => x+v*(A[k]-d[k]), 0); }
    const g = s < 0 ? -1 : 1, cle = p => p.map(v => Math.round(v*2e3)).join(), M = new Map(); P.forEach((p, i) => { const c = cle(p), v = M.get(c); if (v) for (let k = 0; k < 3; k++) v[k] += N[i][k]; else M.set(c, [...N[i]]); });          // coincident points (poles): a single normal
    P.forEach((p, i) => { const n = M.get(cle(p)), l = Math.hypot(...n) || 1, w = peau(P0[i]); this.p.push(...p); this.n.push(...n.map(v => g*v/l)); this.h.push(...(w.h || [0, 0, 0])); this.b.push(...(w.b || [0, 0, 0])); this.q.push(w.q || 0); this.k.push(...sorte((i%m)/nu, Math.floor(i/m)/nv, P0[i])); });
    for (const t of T) this.i.push(...(g > 0 ? t : [t[0], t[2], t[1]]).map(v => v+n0)); }
  // tube vertical : L = [x, y, z, rx, rz] de haut en bas
  colonne(L, m, peau, sorte, pli = 0) { const f = (u, v, b, a) => { const [x, y, z, rx, rz] = L[a], t = (b+.5)/m*6.28319, c = 1+pli*(b%2 ? 1 : -1)*li(.95, .25, y); return [x+Math.sin(t)*rx*c, y, z+Math.cos(t)*rz*c]; }; this.grille(m, L.length-1, f, true, p => { const l = L.reduce((q, r) => Math.abs(r[1]-p[1]) < Math.abs(q[1]-p[1]) ? r : q); return [l[0], p[1], l[2]]; }, peau, sorte); }
  fin() { const g = new THREE.BufferGeometry(), a = (k, v, n) => g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(v), n)); a('position', this.p, 3); a('normal', this.n, 3); a('aPartie', this.q, 1); a('aHaut', this.h, 3); a('aBas', this.b, 3); a('aSorte', this.k, 3); g.setIndex(this.i); g.userData.triangles = this.i.length/3; return g; }
}
const TETE = () => ({ h: [1, 0, 0], q: 1 });
const ROBE = p => { const w = li(.88, .50, p[1]), g = li(-.13, .13, p[0]), k = li(.50, .22, p[1])*(p[2] < 0 ? .5 : .12); return { b: [w*g, w*(1-g), k], q: w < .5 ? 0 : g >= .5 ? 4 : 5 }; };
const JAMBE = s => p => { const k = li(.47, .40, p[1]); return { b: s > 0 ? [1, 0, k] : [0, 1, k], q: s > 0 ? 4 : 5 }; };
const BRAS = s => p => { const w = .35+.65*li(1.235, 1.12, p[1]); return { h: s > 0 ? [0, w, 0] : [0, 0, w], q: s > 0 ? 2 : 3 }; };
// Hagrid's build, on top of the instance width (aU.y) : wider shoulders, chest and belly, belly forward, bigger boots ; the head is left as it is. Monotone in x and z at each height, so nothing new crosses.
const HY = [.24, .50, .76, .97, 1.16, 1.245, 1.29, 1.33], HX = [1.20, 1.27, 1.34, 1.38, 1.32, 1.22, 1.08, 1], HF = [1.15, 1.30, 1.55, 1.75, 1.50, 1.18, 1.05, 1], HB = [1.10, 1.14, 1.20, 1.24, 1.25, 1.15, 1.05, 1];
const hl = (T, y) => { if (y <= HY[0]) return T[0]; for (let i = 1; i < HY.length; i++) if (y < HY[i]) return T[i-1]+(T[i]-T[i-1])*li(HY[i-1], HY[i], y); return T[T.length-1]; };
const FORME_H = p => [p[0]*hl(HX, p[1]), p[1], p[2]*hl(p[2] > 0 ? HF : HB, p[1])];
export function geoEleve(niveau = 0) { return corps(niveau, false); }
export function geoHagrid(niveau = 0) { return corps(niveau, true); }
function corps(niveau, H) {
  const g = new Geo(H ? FORME_H : undefined), N = niveau;
  // robe: shoulders, barely marked waist, wide hem at mid-calf
  const L = [[0, 1.285, -.01, .062, .055], [0, 1.245, -.012, .150, .085], [0, 1.16, -.005, .183, .112], [0, .97, 0, .172, .124], [0, .76, -.004, .205, .160], [0, .50, -.015, .248, .212], [0, .24, -.03, .292, .262]];
  g.colonne(N === 0 ? L : N === 1 ? [L[0], L[1], L[3], L[5], L[6]] : [L[1], L[3], L[6]], [12, 7, 4][N], ROBE, (u, v, p) => [0, p[0], p[1]], N === 0 ? .055 : 0);
  if (N === 2) { g.colonne([[0, 1.55, 0, .02, .02], [0, 1.42, 0, .105, .11], [0, 1.27, 0, .05, .05]], 4, TETE, (u, v, p) => [1, p[0], p[1]]); for (const s of [-1, 1]) g.grille(1, 1, (u, v) => [s*.085+(u-.5)*.1, v ? 0 : .40, v ? .03 : 0], false, () => [0, .2, -1], JAMBE(s), () => [3, 0, 0]); return g.fin(); }
  // head, neck, nose; the top and back of the skull are painted as hair
  const lo = N ? 6 : 10, la = N ? 4 : 6, C = [0, 1.425, .005], tete = (u, v, e) => { const t = v*Math.PI, a = u*6.28319, w = li(.50, .95, v), m = 1-.22*w, c = Math.cos(a); return [C[0]+Math.sin(t)*Math.sin(a)*.084*m*e, C[1]+Math.cos(t)*.122*e, C[2]+.012*w+Math.sin(t)*c*(c < 0 ? .108-.02*w : .098)*m*e]; };
  g.grille(lo, la, (u, v) => tete(u, v, 1), true, () => C, TETE, (u, v, p) => [1, p[0], p[1]]);
  if (!N) { g.colonne([[0, 1.34, -.01, .042, .045], [0, 1.25, -.015, .052, .05]], 6, TETE, () => [1, 0, 1.30]); g.grille(2, 1, (u, v) => v ? [(u-.5)*.028, 1.396, u === .5 ? .119 : .094] : [0, 1.436, .098], false, () => C, TETE, () => [1, 0, 1.40]); }
  // hair: cap, then sheet of long hair (folded back if the student has short hair)
  if (!H) { if (!N) g.grille(8, 3, (u, v) => { const a = (u-.5)*6.28319+Math.PI, d = Math.cos(a), q = tete(u+0, 0, 1), m = .30+.30*li(.75, -.5, d); const p = tete(a/6.28319, v*m, 1.15+.05*Math.sin(u*31.+v*9)*v); return v ? p : [0, q[1]+.020, -.004]; }, true, () => C, TETE, () => [2, 0, 0]);
  g.grille(N ? 2 : 4, N ? 1 : 2, (u, v) => { const a = (u-.5)*2.5; return [Math.sin(a)*(.108+.02*v), 1.45-.30*v, -.01-Math.cos(a)*(.105+.03*v)]; }, false, p => [0, p[1], .05], p => ({ h: [1-.6*li(1.36, 1.15, p[1]), 0, 0], q: 1 }), (u, v) => [2, 1, v]); }
  // Hagrid only : one bushy mass, hair and beard, framing the face ; nose, eyes and cheekbones stay clear, the beard falls on the chest
  else { const nu = N ? 9 : 11, nv = N ? 3 : 5, cr = (u, v, b, a) => { const t = u*6.28319, w = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), fr = li(.75, 1.5, w), yb = 1.50-.02*li(0, .7, w)+(1.215-1.48)*fr-.03*hz(b, 7)*fr, y = yb+(1.566-yb)*Math.cos(v*1.5708), e = Math.max(0, y-1.43)/.136, s = Math.pow(Math.max(0, 1-Math.pow(e, 2.6)), 1/2.6), d = li(1.43, 1.28, y), j = 1+(.14*hz(b, a)+.05*(b%2))*v, c = Math.cos(t); return [Math.sin(t)*(.118+.014*d)*s*j, y, -.008+c*(c > 0 ? .114 : .126+.012*d)*s*j]; };
    g.grille(nu, nv, cr, true, p => [0, Math.min(p[1], 1.45), -.008], p => ({ h: [1-.5*li(1.36, 1.18, p[1]), 0, 0], q: 1 }), (u, v) => [12, hz(u*17, v*5), 0]);
    const R = [[1.380, 0, .086, .103, .10], [1.300, .008, .116, .142, .085], [1.235, .02, .110, .135, .07], [1.160, .03, .098, .122, .05], [1.095, .05, .030, .072, .03]], RR = N ? [R[0], R[2], R[4]] : [R[0], R[1], R[3], R[4]], Z = RR.length-2;
    g.grille(N ? 8 : 12, RR.length-1, (u, v, b, a) => { const [y0, zc, rx, rf, rb] = RR[a], t = u*6.28319, w = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))), c = Math.cos(t), j = a ? 1+.20*(hz(b, a+3)-.5)+.06*(b%2) : 1, y = a ? y0-(a === Z ? .045*(1-b%2)+.02*hz(b, 11) : .014*(hz(b, a)-.5)) : y0-.018*li(0, .45, w)+.088*li(.45, 1.55, w); return [Math.sin(t)*rx*j, y, zc+c*(c > 0 ? rf : rb)*j]; }, true, p => [0, p[1], .02], p => ({ h: [1-.5*li(1.30, 1.08, p[1]), 0, 0], q: 1 }), (u, v) => [12, hz(u*13, v*7), v]); }
  // arms: wide sleeves at the wrist, hands; legs and shoes
  for (const s of [-1, 1]) {
    g.colonne([[s*.150, 1.245, -.01, .050, .060], [s*.196, 1.02, -.012, .056, .062], [s*.208, .80, .035, .070, .085]], N ? 4 : 6, BRAS(s), (u, v) => [9, v, 0]);
    if (!N) g.colonne([[s*.205, .835, .04, .030, .034], [s*.205, .765, .05, .028, .040], [s*.200, .695, .058, .006, .012]], 4, BRAS(s), () => [1, 0, 1.30]);
    g.colonne(N ? [[s*.085, .62, 0, .06, .06], [s*.085, .40, 0, .05, .05], [s*.085, .02, .02, .045, .075]] : [[s*.085, .66, 0, .070, .075], [s*.085, .435, .004, .055, .058], [s*.085, .07, -.01, .048, .052]], N ? 3 : 5, JAMBE(s), () => [3, 0, 0]);
    if (!N) g.grille(5, 2, (u, v, b) => { const t = (b+.5)/5*6.28319, r = [.04, .048, .022][Math.round(v*2)]; return [s*(.085+.006*v)+Math.sin(t)*r, Math.max(0, .042-.012*v+Math.cos(t)*r*1.05), [-.062, .04, .15][Math.round(v*2)]]; }, true, p => [s*.085, .035, p[2]], JAMBE(s), () => [4, 0, 0]); }
  // hood down the back (lining in the house colour), scarf, headwear (hat or beanie, folded away if absent), bag : students only
  if (H) return g.fin();
  g.grille(N ? 2 : 4, N ? 1 : 2, (u, v) => { const a = (u-.5)*2.6; return [Math.sin(a)*(.125-.075*v*v), 1.275-.21*v+.015*Math.cos(a), -.045-Math.cos(a)*(.075+.035*Math.sin(v*3))]; }, false, p => [0, p[1], 0], () => ({}), (u, v) => [7, u, v]);
  g.colonne([[0, 1.335, -.005, .062, .060], [0, 1.295, 0, .098, .092], [0, 1.25, 0, .105, .092]], N ? 5 : 8, () => ({ h: [.3, 0, 0] }), (u, v) => [5, u*9, 0]);
  if (!N) for (const s of [-1, 1]) g.grille(1, 2, (u, v) => [s*.048+(u-.5)*.062, 1.27-[0, .13, .34-.07*s][Math.round(v*2)], [.098, .130, .146][Math.round(v*2)]], false, p => [p[0], p[1], 0], () => ({}), (u, v) => [5, v*5, 1]);
  g.grille(N ? 5 : 8, 3, (u, v, b, a) => { const t = u*6.28319, r = [.205, .112, .062, .002][a]; return [Math.sin(t)*r, [1.478, 1.492, 1.63, 1.80][a], Math.cos(t)*r-[0, 0, .012, .05][a]]; }, true, p => [0, 1.3, 0], TETE, (u, v) => [6, Math.round(v*3), u]);
  if (!N) g.grille(4, 1, (u, v, b) => { const t = (b+.5)/4*6.28319; return [-.235+Math.sin(t)*.05, v ? .68 : .88, -.02+Math.cos(t)*.15]; }, true, p => [-.235, p[1], -.02], () => ({}), () => [8, 0, 0]);
  return g.fin();
}
export function geoBalai(niveau = 0) {
  const g = new Geo(), n = niveau ? 4 : 6, R = () => ({}), tu = (L, m, s) => g.grille(m, L.length-1, (u, v, b, a) => { const t = u*6.28319; return [Math.sin(t)*L[a][2], L[a][1]+Math.cos(t)*L[a][2], L[a][0]]; }, true, p => [0, L.reduce((q, r) => Math.abs(r[0]-p[2]) < Math.abs(q[0]-p[2]) ? r : q)[1], p[2]], R, (u, v) => [s, v, u]);
  tu([[-.62, 0, .016], [-.05, .004, .016], [.50, -.004, .015], [.92, .03, .011]], n, 10); tu([[-.56, 0, .022], [-.68, 0, .055], [-.86, -.004, .080], [-1.08, -.01, .050], [-1.18, -.012, .010]], n+2, 11); return g.fin();
}
// ---------- shaders
// Angles in radians, positive forward (arm, thigh); positive knee = foot backward; positive spread = arm away from the body.
export const GLSL_POSE = `
struct Pose{vec2 tete;vec2 brasG;vec2 brasD;vec4 jambes;float assis;};          // tete (tangage, lacet) ; bras (avant, écart) ; jambes (cuisse G, cuisse D, genou G, genou D) ; assis 0-1 : le pan arrière de la robe pend derrière au lieu de suivre les cuisses
Pose poseRepos(){return Pose(vec2(0.),vec2(0.),vec2(0.),vec4(0.),0.);}
void tourneX(inout vec3 p,inout vec3 n,float y,float z,float a){float c=cos(a),s=sin(a);vec2 q=p.yz-vec2(y,z);p.yz=vec2(y,z)+vec2(c*q.x+s*q.y,c*q.y-s*q.x);n.yz=vec2(c*n.y+s*n.z,c*n.z-s*n.y);}
void elevePose(inout vec3 p,inout vec3 n,vec3 haut,vec3 bas,Pose o){
 float w=bas.x+bas.y;if(w>0.){float g=dot(bas.xy,o.jambes.xy),k=mix(bas.z,max(bas.z,smoothstep(.56,.40,p.y)*smoothstep(-.1,.02,p.z)),o.assis)*dot(bas.xy,o.jambes.zw)/w;if(bas.z<.999&&w<.999||p.z<-.12)g*=1.-.72*o.assis*smoothstep(.02,-.16,p.z);if(k!=0.)tourneX(p,n,.435,0.,-k);tourneX(p,n,.80,0.,g);}
 float b=haut.y+haut.z;if(b>0.){vec2 a=haut.y>0.?o.brasG:o.brasD;float s=haut.y>0.?1.:-1.,e=a.y*b*s,c=cos(e),d=sin(e);tourneX(p,n,1.225,-.01,a.x*b);vec2 q=p.xy-vec2(.155*s,1.225);p.xy=vec2(.155*s,1.225)+vec2(c*q.x-d*q.y,d*q.x+c*q.y);n.xy=vec2(c*n.x-d*n.y,d*n.x+c*n.y);}
 if(haut.x>0.){float a=o.tete.y*haut.x,c=cos(a),s=sin(a);p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x);n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);tourneX(p,n,1.29,0.,-o.tete.x*haut.x);}}
// marche : ph = distance parcourue / foulee (en m du modèle, deux pas par foulée). Le pied posé recule exactement de la distance parcourue : il ne glisse pas.
vec2 piedMarche(float ph,float foulee){const float D=.56;float f=fract(ph),m=foulee*D*.5;if(f<D)return vec2(m*(1.-2.*f/D),0.);float u=(f-D)/(1.-D);return vec2(mix(-m,m,u*u*(3.-2.*u)),.085*sin(3.14159*u));}          // (avant, levée) de la cheville
vec2 jambeVers(float z,float h){float d=min(length(vec2(z,h)),.7345),k=3.14159-acos(clamp((.370*.370+.365*.365-d*d)/(2.*.370*.365),-1.,1.));return vec2(atan(z,h)+acos(clamp((.370*.370+d*d-.365*.365)/(2.*.370*d),-1.,1.)),k);}          // (cuisse, genou) pour une cheville à z en avant et h sous la hanche
vec3 jambeMarche(float ph,float foulee){vec2 q=piedMarche(ph,foulee);return vec3(jambeVers(q.x,.712-q.y),q.x);}
Pose poseMarche(float ph,float foulee,float amp){Pose o=poseRepos();vec3 g=jambeMarche(ph,foulee),d=jambeMarche(ph+.5,foulee);o.jambes=vec4(g.x,d.x,g.y,d.y)*amp;o.brasG=vec2(d.z*1.1*amp+.04,.05);o.brasD=vec2(g.z*1.1*amp+.04,.05);return o;}
// tenue : genre = (cheveux longs 0-1, coiffe 0 sans / 1 chapeau pointu / 2 bonnet, écharpe 0-1, sac 0-1) ; les pièces absentes se replient
void eleveTenue(inout vec3 p,inout vec3 n,vec3 k,vec4 genre){vec3 c=vec3(0.,1.40,0.);if(k.x==2.&&k.y>.5){if(genre.x<.02)p=c;else p.y=mix(1.45,p.y,genre.x);}
 else if(k.x==5.&&genre.z<.5)p=vec3(0.,1.2,0.);else if(k.x==8.&&genre.w<.5)p=vec3(0.,1.,0.);
 else if(k.x==6.){if(genre.y<.5)p=c;else if(genre.y>1.5){float r=k.y<.5?.114:k.y<1.5?.121:k.y<2.5?.085:.001;vec2 d=vec2(sin(k.z*6.28319),cos(k.z*6.28319));p=vec3(d.x*r,k.y<.5?1.455:k.y<1.5?1.50:k.y<2.5?1.565:1.60,d.y*r*1.1-.008);n=normalize(vec3(d.x,k.y*.5,d.y));}}}`;
// couleur: k = aSorte, q = rest position, id = vec4(hair random, skin random, house 0-3, misc), face = seen from outside
export const GLSL_COULEUR = `
vec3 maisonA(float m){return m<.5?vec3(.105,.016,.020):m<1.5?vec3(.016,.052,.036):m<2.5?vec3(.020,.032,.078):m<3.5?vec3(.215,.135,.032):vec3(.075,.044,.021);}          // m >= 4 : Hagrid, manteau brun          // Gryffondor, Serpentard, Serdaigle, Poufsouffle
vec3 maisonB(float m){return m<.5?vec3(.220,.135,.035):m<1.5?vec3(.170,.180,.180):m<2.5?vec3(.130,.085,.045):m<3.5?vec3(.026,.023,.022):vec3(.115,.072,.036);}
vec3 peauE(float h){return h<.45?vec3(.420,.270,.200):h<.65?vec3(.340,.205,.135):h<.82?vec3(.230,.120,.068):vec3(.110,.056,.034);}
vec3 crinH(float t){return vec3(.040,.020,.0105)*(.66+.68*t);}
vec3 cheveuxE(float h){return h<.30?vec3(.022,.015,.012):h<.58?vec3(.085,.043,.020):h<.76?vec3(.165,.100,.048):h<.93?vec3(.135,.052,.024):vec3(.300,.290,.270);}
vec3 eleveCouleur(vec3 k,vec3 q,vec4 id,bool face){float s=floor(k.x+.5);vec3 A=maisonA(id.z),B=maisonB(id.z),N=id.z>3.5?vec3(.058,.034,.017):vec3(.0150,.0145,.0175);
 if(s==0.){if(!face)return A*.30+N*.4;vec3 c=N*(.85+.3*step(.5,fract(q.x*11.))*step(q.y,1.));float x=abs(q.x),o=mix(.008,.060,smoothstep(1.0,1.27,q.y))+.028*smoothstep(.75,.2,q.y);
  if(q.z>.0&&x<o){c=q.y>1.10&&x<.020?mix(A,B,step(.5,fract(q.y*22.+q.x*6.))):q.y>1.19?vec3(.30,.30,.29):vec3(.034,.034,.039);}else if(q.z>0.&&x<o+.011)c=N*1.7;return c;}
 if(s==1.){vec3 p=peauE(id.y);float y=q.y-1.425,z=q.z-.005;if(y>-.115){if(id.z>3.5&&y<-.06&&z>0.&&abs(q.x)<.092)return crinH(.5);float c=y-.052-.02*sin(q.x*60.+id.x*20.)+(-z)*1.15;if(c>0.)return cheveuxE(id.x);if(z>.03){float x=abs(q.x),oe=length(vec2((x-.031)*.9,(y-.006)*1.5)),ir=length(vec2(x-.031,(y-.004)*1.15));p*=1.-.30*smoothstep(.026,.010,oe);p=mix(p,vec3(.045,.032,.026),.85*smoothstep(.0085,.0050,ir));p=mix(p,(id.z>3.5?crinH(.3):cheveuxE(id.x)*.6)+p*.25,.6*smoothstep(.0050,.0025,abs(y-.030+.10*(x-.03)*(x-.03)*8.))*step(.014,x)*step(x,.050));p=mix(p,p*vec3(.80,.55,.52),smoothstep(.0055,.0020,abs(y+.058))*smoothstep(.024,.016,x));p*=1.+.10*smoothstep(.02,.0,x)*step(-.04,y);}p*=mix(.72,1.,smoothstep(-.125,-.085,y));}return p;}
 if(s==2.)return cheveuxE(id.x);if(s==3.)return vec3(.026,.026,.030);if(s==4.)return vec3(.012,.010,.009);if(s==5.)return mix(A,B,step(.68,fract(k.y)));
 if(s==6.)return id.w<.45?N*1.8:mix(A,B,step(.62,fract(q.y*9.))*.5);if(s==7.)return k.z>.12&&abs(k.y-.5)<.36?A*.75:N*1.15;if(s==8.)return vec3(.075,.038,.018);if(s==9.)return face?N:A*.4;
 if(s==10.)return vec3(.085,.042,.020);if(s==12.)return crinH(k.y)*(face?1.:.8);return vec3(.150,.085,.038)*(.6+.8*fract(sin(floor(k.z*38.))*43.7));}`;
// Ready-to-use material (sun, castle shadows, mist and night lights of the page). To be placed on an InstancedBufferGeometry whose instances carry aId (vec4) and aGenre (vec4), plus your own attributes.
// placement: GLSL that defines  void place(out vec3 O, out mat3 B, out Pose o, out float vu)  -> O = feet in the page frame, B = columns left, up, forward, already multiplied by taille/293, vu = presence 0-1 (fade)
export function matiereEleve(cle, placement, uniforms = {}, o = {}) {
  const m = equipe(new THREE.MeshStandardMaterial({ roughness: .92, side: THREE.DoubleSide, name: 'eleve_'+cle }), 'eleve_'+cle, { uniforms,
    vPars: `attribute vec3 aHaut,aBas,aSorte;attribute vec4 aId,aGenre;uniform float uTemps;varying vec3 vK,vQ;flat varying vec4 vId;varying float vVu;vec3 mondeE;` + GLSL_POSE + placement,
    vNormale: `{vec3 O;mat3 B;Pose o;float vu;place(O,B,o,vu);vec3 p=position,n=objectNormal;vK=aSorte;vQ=position;vId=aId;vVu=vu;eleveTenue(p,n,aSorte,aGenre);elevePose(p,n,aHaut,aBas,o);${o.apres || ''}mondeE=vu<.004?vec3(0.,-9.,0.):O+B*p;objectNormal=normalize(B*n);}`,
    vCorps: 'transformed=mondeE;', fPars: `uniform sampler2D uLumSol;uniform vec4 uLumCadre;varying vec3 vK,vQ;flat varying vec4 vId;varying float vVu;` + GLSL_COULEUR,
    couleur: `if(vVu<.996){vec2 g=floor(gl_FragCoord.xy);if(fract(52.9829*fract(dot(g,vec2(.06711056,.00583715))))>=vVu)discard;}diffuseColor.rgb=eleveCouleur(vK,vQ,vId,gl_FrontFacing);`,
    sortie: `outgoingLight+=diffuseColor.rgb*texture2D(uLumSol,(pM.xz-uLumCadre.xy)/uLumCadre.zw).rgb*2.2*uNuit;` });
  return m;
}
// student geometry + instance attributes: { aId: [4, Float32Array], aGenre: [4, …], others… }
export function instances(g, attributs, usage) { const r = new THREE.InstancedBufferGeometry(); for (const k in g.attributes) r.setAttribute(k, g.attributes[k]); r.setIndex(g.index); for (const k in attributs) { const [n, d] = attributs[k], a = new THREE.InstancedBufferAttribute(d instanceof Float32Array ? d : new Float32Array(d), n); if (usage) a.setUsage(usage); r.setAttribute(k, a); r.instanceCount = d.length/n; } r.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3); return r; }
