// Forbidden Forest creatures : three centaurs and two unicorns, hidden deep among the trees (60 to 160 m inside the wood), found by walking into the forest.
// Fixed places in the world. Rarely (every few minutes, one at a time, only when it is in view) a centaur takes a few steps between the trunks, stops, looks around, and goes back ;
// the first unicorn crosses between the trunks 100 m inside the wood south-east of Hagrid's hut (from the hut camera it may be glimpsed far away through a gap), grazes a moment and fades back.
// The second unicorn grazes among the trees further south-west, always there, seen only from close.
// Same low-poly painted look as the students and animals : standard material wired by equipe() (sun, castle shadows, house fog, night), flat facets.
// Cost : 5 small meshes (about 700 triangles each) + 5 contact shadows. Hidden (not drawn) when far, off screen or smaller than a few pixels ; poses are only computed for what is drawn and close enough to see it move.
//
// HOW TO USE (main page), like the other modules
//   import { CreaturesForet } from './magie/foret_creatures.js';
//   const cf = new CreaturesForet(scene, { qualite: 0|1|2, sol: (x, z) => height, reveil: () => one frame });   warm the shaders with cf.racine
//   every frame (not in the « far » branch) : const moved = cf.maj(dt, cam) ; cf.cadence = frames per second wanted (0 = none), cf.ev = an event is playing
//   far / low quality cut : cf.cache()   ;   cf.qualite(n), cf.dispose(), cf.etat()
// URL (checks, also in capture mode) : ?creatures=centaure | centaure:1 | centaure:2 | licorne | tout   forces the moment at once ; &creatures_t=<s> picks the second inside it (capture : a series of captures with growing creatures_t is a film of the moment) ; &creatures_ms=1 logs etat() every 10 s ; ?creatures=0 : module off
import { THREE, U, M, equipe } from '../common.js';
const COUCHE = 3, TAU = Math.PI*2, V3 = THREE.Vector3;
const cl = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (a, b, x) => { x = cl((x-a)/(b-a), 0, 1); return x*x*(3-2*x); }, mix = (a, b, t) => a+(b-a)*t;
// seconds (first moment, then pause between two, retry when nothing is in view) ; metres : drawn under « vu », idle loop under « net » ; pixels : hidden under « px », idle loop above « pxAnim »
const REGLE = { premier: [70, 140], pause: [170, 330], essai: 6, vu: 260, net: 45, px: 3, pxAnim: 40 };

// ---------- places (world units of the castle, 1 = 293 m), checked on the trees really shown (arbres_places_normal) : along every path 1.6 m or more from any trunk and out of the low crowns
// (spruces and big conifers : .9 R + .6 m ; twisted oaks .6 R ; broadleaves .5 R ; tall pines : trunk only), off roads and rocks (terrain masks), slope under 25 %
// centaurs : home among the trees, and the spot 4 m away (still among the trees) where they stop ; two together 80 to 100 m inside the wood south-east of the hut, one alone 120 m inside further south
// (depth : distance to the forest outline of the terrain ; at least 7 shown trunks within 12 m around each home)
const CENTAURES = [
  { home: [1.5780, -.7686], out: [1.5877, -.7783], coul: 0 },
  { home: [1.5576, -.8502], out: [1.5576, -.8365], coul: 1 },
  { home: [1.4964, -.9760], out: [1.5082, -.9692], coul: 2 }
];
// unicorn crossing : fades in at A behind the trunks, walks to B (64 m inside the wood, 100 m from the hut camera, in a narrow line of sight between the trunks), grazes, walks on to C behind other trunks and fades out
const LICORNE1 = [[1.4520, -.7993], [1.4284, -.7856], [1.4048, -.7719]];
// second unicorn : always there, grazing among the trees 105 m inside the wood, south-west of the hut
const LICORNE2 = { at: [1.1394, -1.0508], cap: 2.8 };

// ---------- geometry : rings [x, y, z, rx, ry] in metres, origin on the ground between the hooves, +Z forward, +X left
// aP = (part, weight, colour slot, 0) ; parts : 0 body, 1 neck / human torso, 2-5 legs (FL, FR, HL, HR ; weight = below the knee), 6 tail, 7 head, 8-9 arms (weight = forearm)
class Geo {
  constructor() { this.p = []; this.k = []; this.i = []; }
  v(p, k) { this.p.push(p[0], p[1], p[2]); this.k.push(k[0], k[1], k[2], 0); return this.p.length/3-1; }
  tube(R, m, kf, tw = 0) {
    const dir = a => { const A = R[Math.max(0, a-1)], B = R[Math.min(R.length-1, a+1)], d = [B[0]-A[0], B[1]-A[1], B[2]-A[2]], l = Math.hypot(...d) || 1; return d.map(x => x/l); };
    const cr = (a, b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]], nz = a => { const l = Math.hypot(...a) || 1; return a.map(x => x/l); };
    const rings = R.map((r, a) => { const d = dir(a), u = nz(cr(d, Math.abs(d[0]) < .9 ? [1, 0, 0] : [0, 1, 0])), w = cr(u, d); return Array.from({ length: m }, (_, i) => { const t = (i+.5)/m*TAU+tw*a, c = Math.cos(t), s = Math.sin(t), p = [0, 1, 2].map(j => r[j]+w[j]*c*r[3]+u[j]*s*r[4]); return this.v(p, kf(p, a/(R.length-1))); }); });
    for (let a = 0; a+1 < rings.length; a++) for (let i = 0; i < m; i++) { const j = (i+1)%m; this.i.push(rings[a][i], rings[a+1][i], rings[a][j], rings[a][j], rings[a+1][i], rings[a+1][j]); }
    for (const [a, s] of [[0, 1], [R.length-1, -1]]) { if (R[a][3] < .004) continue; const c = this.v(R[a].slice(0, 3), kf(R[a], a ? 1 : 0)); for (let i = 0; i < m; i++) { const j = (i+1)%m; this.i.push(...(s > 0 ? [c, rings[a][j], rings[a][i]] : [c, rings[a][i], rings[a][j]])); } } }
  fin() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('aP', new THREE.BufferAttribute(new Float32Array(this.k), 4)); g.setIndex(this.i); g.boundingSphere = new THREE.Sphere(new V3(0, 1.2, 0), 2.2); g.userData.triangles = this.i.length/3; return g; }
}
const SLOT = { robe: 0, crins: 1, peau: 2, cheveux: 3, corne: 4, sabot: 5 };
// pivots shared by the model and the shader
const PIV = { cou: [0, 1.32, .50], tete: [0, 1.93, .81], torse: [0, 1.52, .62], teteH: [0, 2.18, .67], hanches: [[.15, 1.05, .45], [-.15, 1.05, .45], [.16, 1.10, -.60], [-.16, 1.10, -.60]], genoux: [[.15, .52, .47], [-.15, .52, .47], [.16, .50, -.70], [-.16, .50, -.70]], queue: [0, 1.24, -.92], epaule: [.30, 2.04, .66], coude: [.33, 1.76, .665] };
// a wavy strand (tail lock, mane lock) : points along a curve f(t) -> [x, y, z], radius r(t)
const meche = (f, r, n) => Array.from({ length: n+1 }, (_, i) => { const t = i/n, p = f(t), q = r(t); return [p[0], p[1], p[2], q, q*.8]; });
// horse body shared by both : long barrel, deep chest (poitrail) pushed forward and low, round croup, muscled thighs and forearms, hocks, fetlocks, wide hooves
function cheval(g, licorne) {
  const lx = licorne ? .88 : 1, corps = p => [0, 0, SLOT.robe];
  g.tube([[0, 1.22, -.93, .05, .06], [0, 1.25, -.87, .18*lx, .19], [0, 1.23, -.73, .27*lx, .30], [0, 1.19, -.50, .29*lx, .33], [0, 1.15, -.20, .285*lx, .35], [0, 1.16, .12, .28*lx, .35], [0, 1.22, .40, .27*lx, .33], [0, 1.20, .58, .235*lx, .30], [0, 1.12, .70, .175*lx, .22], [0, 1.06, .76, .09*lx, .12], [0, 1.03, .78, .02, .03]], 9, corps);
  const sabot = (k, y0, y1) => p => [k, sm(y0, y1, p[1]), p[1] < .052 ? SLOT.sabot : SLOT.robe], fx = licorne ? .14 : .15, hx = licorne ? .145 : .16, e = licorne ? .97 : 1;
  for (const [i, s] of [[0, 1], [1, -1]]) { const x = s*fx; g.tube([[x, 1.10, .45, .11*e, .14*e], [x, .92, .48, .10*e, .12*e], [x, .72, .48, .07*e, .08*e], [x, .55, .47, .052*e, .06*e], [x, .48, .47, .048*e, .054*e], [x, .20, .47, .037*e, .041*e], [x, .12, .48, .045*e, .048*e], [x, .065, .505, .041*e, .044*e], [x, .05, .515, .055*e, .06*e], [x, 0, .53, .064*e, .07*e]], 6, sabot(2+i, .60, .46)); }
  for (const [i, s] of [[2, 1], [3, -1]]) { const x = s*hx; g.tube([[x, 1.12, -.62, .12*e, .17*e], [x, .88, -.52, .11*e, .15*e], [x, .67, -.62, .075*e, .09*e], [x, .53, -.71, .055*e, .07*e], [x, .46, -.69, .046*e, .055*e], [x, .20, -.665, .037*e, .041*e], [x, .12, -.65, .045*e, .048*e], [x, .065, -.625, .041*e, .044*e], [x, .05, -.615, .055*e, .06*e], [x, 0, -.60, .064*e, .07*e]], 6, sabot(2+i, .60, .47)); }
  const queue = (dx, ph, L, R) => g.tube(meche(t => [dx+.035*Math.sin(t*5.5+ph), 1.24-L*Math.pow(t, 1.1), -.92-.24*t-.06*Math.sin(t*Math.PI)+.025*Math.sin(t*7+ph)], t => R*(.45+.9*Math.sin(Math.PI*Math.min(1, t*1.25+.12)))*(1-.75*t)+.006, 9), 6, (p, t) => [6, t, SLOT.crins]);
  if (licorne) { queue(0, 0, .95, .10); queue(.045, 1.7, .86, .075); queue(-.045, 3.1, .9, .075); queue(0, 4.4, .78, .06); } else { queue(0, 0, 1.0, .085); queue(.03, 2.2, .9, .06); }
}
function geoLicorne() {
  const g = new Geo(), wc = p => Math.pow(cl((p[1]-1.30)/.64, 0, 1), .8); cheval(g, true);
  g.tube([[0, 1.25, .46, .135, .22], [0, 1.46, .62, .115, .17], [0, 1.64, .71, .095, .135], [0, 1.80, .77, .082, .11], [0, 1.93, .81, .072, .09]], 7, p => [1, wc(p), SLOT.robe]);
  // mane : wavy locks along the crest, falling on the left side, each lock follows the neck where it grows
  const crete = t => [0, 1.45+.58*t, .40+.40*t-.06*Math.sin(t*Math.PI)];
  for (let k = 0; k < 9; k++) { const t = k/8, c = crete(t), w = wc(c), sd = k%3 === 2 ? -.6 : k%2 ? .75 : 1, L = .40-.14*t; g.tube(meche(u => [c[0]+sd*(.035+.13*u)+.025*Math.sin(u*6+k), c[1]+.025-L*u, c[2]-.06*u+.02*Math.sin(u*5+k*1.3)], u => .062*(1-.65*u)+.007, 5), 5, () => [1, w, SLOT.crins]); }
  g.tube(meche(u => [.01*Math.sin(u*4), 2.03-.07*u, .84+.12*u], u => .035*(1-.6*u)+.005, 3), 4, () => [7, 1, SLOT.crins]);
  g.tube([[0, 1.99, .815, .068, .07], [0, 1.965, .93, .085, .095], [0, 1.88, 1.05, .07, .078], [0, 1.78, 1.15, .055, .06], [0, 1.725, 1.20, .045, .046], [0, 1.71, 1.215, .01, .01]], 6, () => [7, 1, SLOT.robe]);
  for (const s of [1, -1]) g.tube([[s*.04, 2.01, .85, .026, .016], [s*.05, 2.09, .84, .016, .01], [s*.055, 2.15, .83, .001, .001]], 4, () => [7, 1, SLOT.robe]);
  // horn : thin, twisted (four faces turned along its length)
  const b = [0, 2.0, .965], d = [0, .60, .80]; g.tube(Array.from({ length: 8 }, (_, i) => { const t = i/7; return [b[0], b[1]+d[1]*.46*t, b[2]+d[2]*.46*t, .017*(1-t)+.0006, .017*(1-t)+.0006]; }), 4, () => [7, 1, SLOT.corne], .75);
  return g.fin();
}
function geoCentaure(barbe) {
  const g = new Geo(), wt = p => sm(1.48, 2.05, p[1]); cheval(g, false);
  // human torso : broad shoulders, chest, narrow waist ; rises from the horse chest
  g.tube([[0, 1.30, .55, .22, .22], [0, 1.52, .62, .20, .17], [0, 1.66, .65, .172, .13], [0, 1.80, .66, .20, .145], [0, 1.93, .675, .25, .165], [0, 2.03, .665, .29, .15], [0, 2.10, .655, .225, .12], [0, 2.145, .655, .08, .065]], 9, p => [1, wt(p), SLOT.peau]);
  g.tube([[0, 2.12, .665, .066, .061], [0, 2.22, .675, .062, .062]], 6, () => [7, 1, SLOT.peau]);
  g.tube([[0, 2.20, .68, .07, .08], [0, 2.26, .69, .095, .105], [0, 2.34, .685, .10, .11], [0, 2.41, .675, .085, .09], [0, 2.46, .67, .045, .05], [0, 2.475, .668, .01, .01]], 7, () => [7, 1, SLOT.peau]);
  g.tube([[0, 2.335, .785, .014, .01], [0, 2.30, .805, .02, .016], [0, 2.285, .797, .004, .004]], 4, () => [7, 1, SLOT.peau]);
  // long hair over the back of the head and down to the shoulder blades
  g.tube([[0, 2.49, .66, .03, .02], [0, 2.47, .655, .105, .10], [0, 2.40, .63, .118, .104], [0, 2.28, .60, .125, .08], [0, 2.14, .585, .145, .06], [0, 2.00, .58, .135, .04], [0, 1.91, .585, .09, .02]], 7, () => [7, 1, SLOT.cheveux]);
  if (barbe) g.tube([[0, 2.30, .76, .072, .03], [0, 2.24, .778, .078, .036], [0, 2.16, .768, .062, .03], [0, 2.09, .748, .036, .02], [0, 2.06, .738, .005, .005]], 6, () => [7, 1, SLOT.cheveux]);
  for (const [i, s] of [[8, 1], [9, -1]]) g.tube([[s*.28, 2.06, .66, .085, .085], [s*.31, 1.95, .66, .076, .08], [s*.325, 1.84, .66, .068, .07], [s*.33, 1.76, .665, .058, .06], [s*.335, 1.66, .69, .06, .058], [s*.34, 1.54, .72, .045, .04], [s*.34, 1.50, .73, .05, .028], [s*.34, 1.42, .74, .032, .018], [s*.34, 1.40, .74, .005, .005]], 6, p => [i, sm(1.80, 1.72, p[1]), SLOT.peau]);
  return g.fin();
}

// ---------- shader : the rig in model space (metres), then the mesh matrix places it in the world
const V3S = v => `vec3(${v.map(x => x.toFixed(4)).join(',')})`;
const RIG = `attribute vec4 aP;uniform vec4 uAng[10];uniform float uSouffle;uniform vec3 uCou;flat varying vec4 vK;varying vec3 vQ;
vec3 rX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
vec3 rY(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x+s*v.z,v.y,-s*v.x+c*v.z);}
vec3 rZ(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(c*v.x-s*v.y,s*v.x+c*v.y,v.z);}
vec3 chaine(vec3 p,float w){vec4 a=uAng[1];return uCou+rY(rX(p-uCou,a.x*w),a.y*w);}
vec3 rig(vec3 p){int k=int(aP.x+.5);float w=aP.y;
 if(k==0){float b=1.-smoothstep(.30,.70,abs(p.z+.05));p.xy=vec2(p.x*(1.+uSouffle*b),1.17+(p.y-1.17)*(1.+.6*uSouffle*b));return p;}
 if(k>=2&&k<=5){vec3 g=k==2?${V3S(PIV.genoux[0])}:k==3?${V3S(PIV.genoux[1])}:k==4?${V3S(PIV.genoux[2])}:${V3S(PIV.genoux[3])},h=k==2?${V3S(PIV.hanches[0])}:k==3?${V3S(PIV.hanches[1])}:k==4?${V3S(PIV.hanches[2])}:${V3S(PIV.hanches[3])};vec4 a=uAng[k];p=g+rX(p-g,a.y*w);return h+rX(p-h,a.x);}
 if(k==6){vec3 h=${V3S(PIV.queue)};vec4 a=uAng[6];return h+rY(rX(p-h,a.x*w),a.y*w);}
 if(k==1)return chaine(p,w);
 if(k==7){vec4 a=uAng[7];vec3 h=uCou.y>1.4?${V3S(PIV.teteH)}:${V3S(PIV.tete)};p=h+rY(rX(p-h,a.x),a.y);return chaine(p,1.);}
 float s=k==8?1.:-1.;vec4 a=uAng[k];vec3 c=${V3S(PIV.coude)}*vec3(s,1.,1.),e=${V3S(PIV.epaule)}*vec3(s,1.,1.);p=c+rX(p-c,-a.z*w);p=e+rZ(rX(p-e,-a.x),a.y*s);return chaine(p,1.);}`;
function matiere(u) {
  return equipe(new THREE.MeshStandardMaterial({ roughness: .9, flatShading: true, side: THREE.DoubleSide, name: 'creature_foret' }), 'creature_foret', { uniforms: u,
    vPars: RIG, vCorps: 'vK=aP;vQ=position;transformed=rig(position);',
    fPars: 'uniform vec3 uCoul[6];uniform float uVu,uLum,uBas;flat varying vec4 vK;varying vec3 vQ;',
    couleur: `if(uVu<.996){vec2 g=floor(gl_FragCoord.xy);if(uVu<.004||fract(52.9829*fract(dot(g,vec2(.06711056,.00583715))))>=uVu)discard;}int s=int(vK.z+.5);vec3 c=s==0?uCoul[0]:s==1?uCoul[1]:s==2?uCoul[2]:s==3?uCoul[3]:s==4?uCoul[4]:uCoul[5];
 int k=int(vK.x+.5);if(uBas>0.&&k<=1&&(s==0||s==2)&&vQ.z>.25&&abs(vQ.x)<.34)c=mix(uCoul[0],uCoul[2],smoothstep(1.43,1.60,vQ.y));
 if(s==0){c*=mix(1.,.80+.20*smoothstep(.85,1.35,vQ.y),.6);c*=mix(1.,1.-uBas,smoothstep(.40,.22,vQ.y));}
 if(uBas>0.&&k==7&&s==2&&vQ.z>.74){float x=abs(vQ.x);float e=smoothstep(.016,.009,length(vec2(x-.036,(vQ.y-2.345)*1.3)));float br=smoothstep(.006,.0,abs(vQ.y-2.372))*step(x,.065);float mo=smoothstep(.005,.0,abs(vQ.y-2.262))*step(x,.028);c=mix(c,uCoul[3]*.6,max(e*.85,max(br*.45,mo*.5)));}
 diffuseColor.rgb=c;rugosite=s==4?.5:.9;`,
    sortie: 'if(uBas>0.)outgoingLight-=(reflectedLight.directSpecular+reflectedLight.indirectSpecular)*.8;',
    emission: 'if(uLum>0.){float r=1.-abs(dot(normal,normalize(vViewPosition)));diffuseColor.rgb*=mix(vec3(1.,.975,.99),vec3(.95,.99,1.05),r*r)*(1.+.035*sin(vQ.y*11.+vQ.z*7.));totalEmissiveRadiance+=diffuseColor.rgb*uLum*(.12+1.05*uNuit)*(.55+.45*r*r);}' });
}
function matiereOmbre(u) {
  return equipe(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'creature_foret_ombre' }), 'creature_foret_ombre', { uniforms: u,
    vPars: 'varying vec2 vO;', vCorps: 'vO=position.xz;', fPars: 'uniform float uVu;varying vec2 vO;', couleur: 'diffuseColor=vec4(1.);',
    sortie: '{float r=length(vO*2.);float a=.42*(1.-smoothstep(.18,1.,r))*uVu;if(a<.004)discard;outgoingLight=vec3(0.);diffuseColor.a=a;}' });
}
// linear colours ; the centaurs are set from renders in full sun (their sheen is damped in the shader) : dark bay, black, dark chestnut, matt skin
const PALETTES = {
  centaure: [
    [[.0024, .0013, .0008], [.0012, .0010, .0009], [.0085, .0048, .0030], [.0014, .0010, .0009], [0, 0, 0], [.0018, .0016, .0014]],
    [[.0016, .0014, .0013], [.0010, .0009, .0008], [.0062, .0036, .0024], [.0010, .0009, .0008], [0, 0, 0], [.0016, .0014, .0013]],
    [[.0036, .0019, .0011], [.0018, .0013, .0010], [.0095, .0056, .0035], [.0024, .0016, .0012], [0, 0, 0], [.0020, .0017, .0015]]
  ],
  licorne: [[.215, .22, .245], [.25, .25, .275], [0, 0, 0], [0, 0, 0], [.21, .195, .165], [.085, .080, .076]]
};
const al = (a, b) => a+Math.random()*(b-a);

export class CreaturesForet {
  constructor(scene, o = {}) {
    this.racine = new THREE.Group(); this.racine.name = 'creatures_foret'; scene.add(this.racine); this.sol = o.sol || (() => -.3); this.reveil = o.reveil || null; this.q = o.qualite ?? 1;
    this.t = 0; this.cadence = 0; this.ev = false; this.jeux = []; this.suite = performance.now()/1000+al(...REGLE.premier); this.minuteur = 0; this.ms = 0; this.cam = null;
    this.calme = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.geo = { licorne: geoLicorne(), centaure: geoCentaure(false), centaureB: geoCentaure(true) }; this.plan = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI/2); this.c = [];
    CENTAURES.forEach((d, i) => this.ajoute({ sorte: 'centaure', geo: i === 1 ? this.geo.centaureB : this.geo.centaure, coul: PALETTES.centaure[d.coul], echelle: 1, home: d.home, out: d.out, graine: i*1.7+.3, ombre: [1.25, 2.3] }));
    this.ajoute({ sorte: 'licorne', geo: this.geo.licorne, coul: PALETTES.licorne, echelle: .92, chemin: LICORNE1, graine: 4.1, absente: true, ombre: [1.05, 2.1] });
    this.ajoute({ sorte: 'licorne', geo: this.geo.licorne, coul: PALETTES.licorne, echelle: .9, home: LICORNE2.at, cap: LICORNE2.cap, graine: 7.9, ombre: [1.05, 2.1] });
    this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sph = new THREE.Sphere();
    const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search); this.force = Q.get('creatures'); this.forceT = Q.has('creatures_t') ? +Q.get('creatures_t') : null; this.capture = Q.has('capture'); this.journal = Q.has('creatures_ms'); this.tJ = 0;
    // drawn once by the shader warm-up, hidden again by the first maj() or cache()
    for (const c of this.c) { this.pose(c, 0); c.m.visible = true; }
  }
  ajoute(d) {
    const u = { uAng: { value: Array.from({ length: 10 }, () => new THREE.Vector4()) }, uSouffle: { value: 0 }, uCou: { value: new V3(...(d.sorte === 'centaure' ? PIV.torse : PIV.cou)) }, uCoul: { value: d.coul.map(c => new V3(...c)) }, uVu: { value: 1 }, uLum: { value: d.sorte === 'licorne' ? 1 : 0 }, uBas: { value: d.sorte === 'centaure' ? .35 : 0 } };
    const m = new THREE.Mesh(d.geo, matiere(u)); m.frustumCulled = false; m.receiveShadow = true; m.layers.set(COUCHE); m.matrixAutoUpdate = false;
    const om = new THREE.Mesh(this.plan, matiereOmbre(u)); om.scale.set(d.ombre[0], 1, d.ombre[1]); om.position.set(0, .03, -.02); om.updateMatrix(); om.matrixAutoUpdate = false; om.frustumCulled = false; om.layers.set(COUCHE); m.add(om); this.racine.add(m);
    const c = { ...d, m, om, u, x: 0, z: 0, cap: d.cap ?? 0, ph: 0, vu: d.absente ? 0 : 1, etat: null, px: 0, d: 1e9, vue: false };
    if (d.home) { c.x = d.home[0]; c.z = d.home[1]; if (d.out) c.cap = Math.atan2(d.out[0]-d.home[0], d.out[1]-d.home[1]); }
    else { c.x = d.chemin[1][0]; c.z = d.chemin[1][1]; c.cap = Math.atan2(d.chemin[2][0]-d.chemin[0][0], d.chemin[2][1]-d.chemin[0][1]); }
    c.home0 = [c.x, c.z, c.cap]; this.c.push(c);
  }
  qualite(n) { this.q = n; for (const c of this.c) c.om.visible = n > 0 || c.sorte === 'licorne'; }
  cache() { for (const c of this.c) c.m.visible = false; this.cadence = 0; }
  // ---------- one moment : a centaur's walk out and back, or the unicorn's crossing (seg : durations of the steps, s)
  lance(c, t0 = 0) {
    if (c.sorte === 'centaure') { const L = Math.hypot(c.out[0]-c.home[0], c.out[1]-c.home[1])/M, T1 = L/1.0*1.45, P = 12, R = 4.2; c.etat = { k: 'sortie', L, seg: [T1, P, R, T1, R], t: t0 }; }
    else { const C = c.chemin, L1 = Math.hypot(C[1][0]-C[0][0], C[1][1]-C[0][1])/M, L2 = Math.hypot(C[2][0]-C[1][0], C[2][1]-C[1][1])/M; c.etat = { k: 'passage', L1, L2, seg: [L1/.75*1.4, 14, L2/.75*1.4], t: t0 }; }
    c.etat.tot = c.etat.seg.reduce((a, b) => a+b, 0); if (!this.jeux.includes(c)) this.jeux.push(c); this.ev = true;
  }
  // body place from the moment : position, heading, walk phase ; returns the walk amount and where we are in the moment
  deplace(c, dt) {
    const e = c.etat, H = c.home0; if (!e) { c.x = H[0]; c.z = H[1]; c.cap = H[2]; return { walk: 0, pause: -1 }; }
    const S = e.seg; let a = 0, i = 0; while (i < S.length && e.t > a+S[i]) a += S[i++]; const f = i < S.length ? (e.t-a)/S[i] : 1;
    const ease = x => x*x*x*(x*(x*6-15)+10), dE = x => 30*x*x*(1-x)*(1-x), ang = (A, B) => Math.atan2(B[0]-A[0], B[1]-A[1]);
    const avance = (A, B, s, L, T) => { const k = ease(s); c.x = mix(A[0], B[0], k); c.z = mix(A[1], B[1], k); const v = dE(s)*L/T; return Math.min(1, v/.75); };
    const tourne = (p, a0, s, T) => { c.x = p[0]; c.z = p[1]; c.cap = a0+Math.PI*ease(s); return .55*Math.sin(Math.PI*s); };
    // walk phase from the distance covered (and the turns) : exact at any second, so time-stepped captures show the real gait
    { const P = e.k === 'sortie' ? [e.L/1.55, 0, .35*Math.PI, e.L/1.55, .35*Math.PI] : [e.L1/1.55, 0, e.L2/1.55]; let ph = 0; for (let j = 0; j < i; j++) ph += P[j]; if (i < S.length) ph += P[i]*ease(f); c.ph = ph; }
    let walk = 0, pause = -1;
    if (e.k === 'sortie') {
      const h = c.home, o = c.out, out = ang(h, o); c.vu = 1;
      if (i === 0) { c.cap = out; walk = avance(h, o, f, e.L, S[0]); }
      else if (i === 1) { c.x = o[0]; c.z = o[1]; c.cap = out; pause = f; }
      else if (i === 2) walk = tourne(o, out, f, S[2]);
      else if (i === 3) { c.cap = out+Math.PI; walk = avance(o, h, f, e.L, S[3]); }
      else if (i === 4) walk = tourne(h, out+Math.PI, f, S[4]);
      else { c.x = h[0]; c.z = h[1]; c.cap = out; }
    } else {
      const C = c.chemin;
      if (i === 0) { c.cap = ang(C[0], C[1]); walk = avance(C[0], C[1], f, e.L1, S[0]); c.vu = sm(0, .35, f); }
      else if (i === 1) { c.x = C[1][0]; c.z = C[1][1]; c.cap = ang(C[0], C[1])+(ang(C[1], C[2])-ang(C[0], C[1]))*sm(.75, 1, f); pause = f; c.vu = 1; }
      else if (i === 2) { c.cap = ang(C[1], C[2]); walk = avance(C[1], C[2], f, e.L2, S[2]); c.vu = 1-sm(.55, 1, f); }
      else c.vu = 0;
    }
    return { walk, pause };
  }
  pose(c, dt) {
    const t = this.t+c.graine*37, A = c.u.uAng.value, d = this.deplace(c, dt), w = d.walk, L = (i, x, y, z = 0) => A[i].set(x, y, z, 0);
    for (const a of A) a.set(0, 0, 0, 0);
    // legs : 4-beat walk (LH, LF, RH, RF), knees fold during the swing ; at rest a slow weight shift and, now and then, a resting hind leg
    const O = [.25, .75, 0, .5], repos = sm(.55, .75, .5+.5*Math.sin(t*(c.sorte === 'centaure' ? .045 : .037)+c.graine*2));
    for (let i = 0; i < 4; i++) { const psi = TAU*(c.ph+O[i]), av = i < 2, sw = Math.max(0, Math.sin(psi)); let hip = (av ? .30 : .26)*Math.cos(psi)*w, kn = (av ? .95 : -.60)*sw*sw*w;
      hip += (1-w)*.025*Math.sin(t*.31+i*1.7+c.graine); if (i === 3) { hip -= (1-w)*repos*.04; kn -= (1-w)*repos*.26; } L(2+i, hip, kn); }
    c.u.uSouffle.value = (.010+.006*w)*Math.sin(t*TAU/(4.2-1.4*w)); c.bob = -.022*w*(.5+.5*Math.cos(2*TAU*c.ph));
    const swish = Math.pow(Math.max(0, Math.sin(t*.29+c.graine)), 10)*Math.sin(t*6.5);
    L(6, -.04+.05*w, .10*Math.sin(t*1.05+c.graine)+.30*swish+.06*w*Math.sin(TAU*c.ph));
    if (c.sorte === 'licorne') {
      // grazing, then head up and still, looking ; while walking the head nods with the stride
      const f = (t/27+c.graine*.13)%1, G = (1-w)*(d.pause >= 0 ? sm(.05, .2, d.pause)*(1-sm(.58, .70, d.pause)) : c.etat ? 0 : sm(0, .07, f)*(1-sm(.56, .64, f)));
      L(1, mix(.06+.03*Math.sin(t*.7), 1.08, G)+.07*w*Math.sin(2*TAU*c.ph), mix(.18*Math.sin(t*.13+c.graine), .12*Math.sin(t*.23), G));
      L(7, mix(-.05, .38+.05*Math.sin(t*3.1), G), mix(.30*Math.sin(t*.17+c.graine*3), .08*Math.sin(t*.5), G));
    } else {
      const k = d.pause >= 0 ? sm(0, .15, d.pause)*(1-sm(.85, 1, d.pause)) : 0, look = Math.sin(t*.11+c.graine)*.28*(1-k)+k*.45*Math.sin(d.pause*TAU*.9);
      L(1, .05+.03*Math.sin(t*.4+c.graine)+.06*w, look*(1-.6*w));
      L(7, -.04+.05*Math.sin(t*.23+c.graine)+.05*w, .25*Math.sin(t*.19+c.graine*2)*(1-.5*w)+k*.25*Math.sin(d.pause*TAU*1.3));
      const bras = .10+.05*Math.sin(t*.5+c.graine);
      L(8, bras+.25*w*Math.sin(TAU*c.ph), .10, .30+.10*Math.sin(t*.37)); L(9, bras-.25*w*Math.sin(TAU*c.ph), .10, .28+.10*Math.sin(t*.41+1));
    }
    this.place(c);
  }
  place(c) {
    const s = c.echelle*M, ca = Math.sin(c.cap), cb = Math.cos(c.cap), lf = .5*s, y0 = this.sol(c.x+ca*lf, c.z+cb*lf), y1 = this.sol(c.x-ca*lf, c.z-cb*lf), pitch = Math.atan2(y0-y1, 2*lf);
    const m = c.m; m.position.set(c.x, (y0+y1)/2+(c.bob ?? 0)*s, c.z); m.rotation.set(-pitch, c.cap, 0, 'YXZ'); m.scale.setScalar(s); m.updateMatrix(); m.matrixWorldNeedsUpdate = true; c.u.uVu.value = c.vu;
  }
  // ---------- per frame : visibility, rare moments, poses
  voit(c, cam, k) { const y = this.sol(c.x, c.z); this.sph.center.set(c.x, y+1.2*M, c.z); this.sph.radius = 2.4*M*c.echelle; c.d = cam.position.distanceTo(this.sph.center)/M; c.px = 2.4*c.echelle/(c.d+1e-3)*k; c.vue = c.d < REGLE.vu && c.px > REGLE.px && this.fr.intersectsSphere(this.sph); }
  maj(dt, cam) {
    const t0 = performance.now(), now = t0/1000; if (this.cam !== cam) { cam.layers.enable(COUCHE); this.cam = cam; } if (this.calme) dt = 0; this.t += dt;
    this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); this.fr.setFromProjectionMatrix(this.m4); const k = 450/Math.tan(cam.fov*Math.PI/360);
    for (const c of this.c) this.voit(c, cam, k);
    // forced moment (checks) : starts at once ; in capture mode it is shown at a telling second unless creatures_t is given
    if (this.force) { const [n, i] = this.force.split(':'), C = this.c.filter(c => c.out), L = n === 'tout' ? this.c.filter(c => c.out || c.chemin) : n === 'licorne' ? this.c.filter(c => c.chemin) : n === 'centaure' ? [C[+(i || 0)]] : []; this.force = null;
      for (const c of L.filter(Boolean)) { this.lance(c, 0); c.etat.t = this.forceT ?? (this.capture ? c.etat.seg[0]+(c.out ? 5 : 11) : 0); } if (this.capture && this.forceT !== null) this.t = this.forceT; }
    const vus = this.c.filter(c => c.out ? c.vue && c.px > 6 : c.chemin && this.passageVu(c, cam, k));
    if (!this.jeux.length && !this.calme && now > this.suite) { this.reessai = !vus.length; if (vus.length) { this.lance(vus[Math.floor(Math.random()*vus.length)]); this.suite = now+al(...REGLE.pause); } else this.suite = now+REGLE.essai; }
    for (const c of this.jeux) { c.etat.t += dt; if (c.etat.t > c.etat.tot) { c.etat = null; if (c.chemin) c.vu = 0; } } this.jeux = this.jeux.filter(c => c.etat); this.ev = this.jeux.length > 0;
    let bouge = false, anim = 0;
    for (const c of this.c) {
      const actif = !!c.etat; if (c.absente && !actif) { if (c.m.visible) bouge = true; c.m.visible = false; continue; }
      if (actif) { this.pose(c, dt); this.voit(c, cam, k); }
      const vis = c.vue && c.vu > .004; if (vis !== c.m.visible) bouge = true; c.m.visible = vis; if (!vis) continue;
      if (actif || this.q > 0 && c.d < REGLE.net && c.px > REGLE.pxAnim) { if (!actif) this.pose(c, dt); if (dt > 0) bouge = true; anim = Math.max(anim, actif ? 24 : 12); }
    }
    this.cadence = this.calme ? 0 : anim; this.attend(now); this.ms = .9*this.ms+.1*(performance.now()-t0); if (this.journal && now-this.tJ > 10) { this.tJ = now; window.__dev?.journal?.('créatures : ' + JSON.stringify(this.etat())); } return bouge;
  }
  passageVu(c, cam, k) { const B = c.chemin[1], y = this.sol(B[0], B[1]); this.sph.center.set(B[0], y+1.2*M, B[1]); this.sph.radius = 2.2*M; const d = cam.position.distanceTo(this.sph.center)/M; return d < 160 && 2.2/d*k > 6 && this.fr.intersectsSphere(this.sph); }          // the grazing spot of the crossing is in view
  // the page sleeps when nothing moves : wake it once when the next moment is due (never for the retries : those wait for the next frame the visitor causes)
  attend(now) { if (!this.reveil || this.reessai || this.jeux.length || this.minuteur || this.suite <= now) return; this.minuteur = setTimeout(() => { this.minuteur = 0; this.reveil(); }, (this.suite-now)*1000+50); }
  etat() { return { t: +this.t.toFixed(1), suite: Math.round(this.suite-performance.now()/1000), jeux: this.jeux.map(c => c.sorte+' '+c.etat.k+' '+c.etat.t.toFixed(1)), ms: +this.ms.toFixed(3), c: this.c.map(c => ({ s: c.sorte, vis: c.m.visible, d: Math.round(c.d), px: Math.round(c.px), x: +c.x.toFixed(4), z: +c.z.toFixed(4) })) }; }
  dispose() { clearTimeout(this.minuteur); this.racine.parent?.remove(this.racine); for (const g of Object.values(this.geo)) g.dispose(); this.plan.dispose(); for (const c of this.c) { c.m.material.dispose(); c.om.material.dispose(); } }
}
