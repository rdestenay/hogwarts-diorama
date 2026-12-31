// Outdoor magic, as permanent and calm presences: boats with lanterns, squid, patronus, phoenix, owls, smoke, fireflies. (No more mist sheets: they did not fit well with the rest.)
// Everything moves in the shaders from a single time (uMT). JavaScript per frame: one visibility test per effect, nothing per particle.
// Objects live on the COUCHE layer: so the lake reflection and the shadows never draw them (the lantern reflections are drawn separately).
import { THREE, U, M, Y_LAC, GROTTE } from './common.js';
import * as TER from './terrain.js';
const GEL = TER.uGel ?? { value: 0 };          // frozen lake: boats resting on the ice, without lantern trails
import { V, f1, al, en, lis, G, matiere, Geo, inst, carre, pts, RIEN } from './magic/tools.js';
import { LISIERE, TOITS } from './magic/places.js';
import { BOSQUET } from './magic/paths.js';
const FALAISE = [];          // the small lights of the bank belong to lampes.js now
import { Phenix } from './magic/phoenix.js';
import { Calamar } from './magic/squid.js';
import { Sirenes } from './magic/mermaids.js';
import { Chouettes } from './magic/owls.js';
import { Patronus } from './magic/patronus.js';
import { Fumee } from './magic/smoke.js';
export { VITRES, enchante } from './magic/windows.js';
export const COUCHE = 3;
const VOL = new THREE.Vector3(.508, -.055, -.735);          // the aviary
// ---------- path of the boats: from the middle of the lake to the foot of the cliff, passing near cameras 1, 8 and 9
const ROUTE = (() => { const c = new THREE.CatmullRomCurve3([[-.74, .13], [-.60, .30], [-.45, .385], [-.365, .392], [-.315, .345], [-.262, .270], [-.222, .185], [-.212, .105]].map(([x, z]) => V(x, 0, z)), false, 'centripetal'); return { p: c.getSpacedPoints(15).map(p => new THREE.Vector2(p.x, p.z)), l: c.getLength()/M }; })();
const LANT = [[.42, 1.02, 2.25], [-.42, 1.02, 2.25], [0, 1.05, -2.42]];          // two lanterns at the front, one at the back
const route = s => { const n = 15, u = Math.min(.9999, s)*n, i = Math.floor(u), f = u-i, p = k => ROUTE.p[Math.min(n, Math.max(0, k))], g = (a, b, c, d) => .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f); return ['x', 'y'].map(k => g(p(i-1)[k], p(i)[k], p(i+1)[k], p(i+2)[k])); };
const BARQUE = `uniform float uLan,uGel;attribute vec4 aB,aC;                       // aB : lieu x, z, hasard, taille ; aC : cap. Chaque barque dérive d'un demi-mètre et se balance, à son rythme ; uLan : lanternes allumées
vec3 bO;vec2 bD;float bV,bT,bG;
void pose(){float h=aB.z*60.;float mo=1.-uGel;vec2 p=aB.xy+vec2(sin(uMT*.13+h),cos(uMT*.10+h*1.7))*.45*M*mo;bD=normalize(aC.xy);float a=.10*sin(uMT*.085+h*2.3)*mo;bD=tourne(bD,a);
 bT=sin(uMT*.62+h)*.030*mo+.012*uGel;bG=sin(uMT*.47+aB.z*91.)*.020*mo;bO=vec3(p.x,YL+(sin(uMT*.54+aB.z*77.)*.035*mo-.02+.05*uGel)*M,p.y);bV=smoothstep(3.2,5.5,distance(cameraPosition,bO)/M);}
vec3 versMonde(vec3 l){l*=aB.w;l.xy=tourne(l.xy,bT);l.yz=tourne(l.yz,bG);return bO+vec3(l.x*-bD.y+l.z*bD.x,l.y,l.x*bD.x+l.z*bD.y)*M;}
float vacille(float i){float h=aB.z*50.+i*7.3;return .86+.10*sin(uMT*7.1+h*3.)*sin(uMT*3.3+h)+.06*sin(uMT*13.7+h*5.);}`;
function geoBarque() {
  const g = new Geo(), N = 11, K = 7, q = [];          // hull: cross profile sampled at both ends, pinched bow
  for (let a = 0; a < N; a++) { const t = a/(N-1)*2-1, z = t*2.5, l = .80*Math.pow(1-Math.pow(Math.abs(t), 2.6), .62)+(t < 0 ? .30*(-t)**6 : .02), h = .50+.26*t*t+(t > 0 ? .16*t**4 : 0), fond = -.16+.30*Math.pow(Math.abs(t), 3); q.push(Array.from({ length: K }, (_, i) => { const u = i/(K-1)*2-1, b = Math.abs(u), x = Math.sign(u)*l*Math.pow(b, .62), y = fond+(h-fond)*Math.pow(b, 2.1); return g.s([x, y, z], [Math.sign(u)*(.35+b*.6), .25-.5*(1-b), t*.5], [0, b, 0]); })); }
  for (let a = 0; a+1 < N; a++) for (let i = 0; i+1 < K; i++) g.i.push(q[a][i], q[a+1][i], q[a][i+1], q[a][i+1], q[a+1][i], q[a+1][i+1]);
  for (const s of [-1, 1]) for (let a = 0; a+1 < N; a++) { const i = s < 0 ? 0 : K-1, A = g.p.slice(3*q[a][i], 3*q[a][i]+3), B = g.p.slice(3*q[a+1][i], 3*q[a+1][i]+3), e = s*.06; g.face([[A[0]-e, A[1]+.05, A[2]], [A[0]+e, A[1]+.05, A[2]], [B[0]+e, B[1]+.05, B[2]], [B[0]-e, B[1]+.05, B[2]]], [0, 1, 0], [1, 0, 0]); g.face([[A[0]+e, A[1]-.05, A[2]], [A[0]+e, A[1]+.05, A[2]], [B[0]+e, B[1]+.05, B[2]], [B[0]+e, B[1]-.05, B[2]]], [s, 0, 0], [1, 0, 0]); }          // plat-bord
  for (const z of [-1.35, -.2, 1]) g.boite(0, .34, z, .66, .025, .13, [1, 0, 0]);
  // students in cloaks: flared bust, head or hood; the ferryman, taller, at the back
  for (const [x, z, h, c] of [[-.22, 1.02, .98, 1], [.24, .55, .92, 0], [-.2, -.25, .95, 0], [.2, -.75, 1, 1], [0, -1.5, 1.5, 2]]) { const k = h/.98, w = c === 2 ? 1.45 : 1, v = Math.sqrt(w); g.tube([[x, .30, z, .30*w, .27*w], [x, .62*k, z, .25*w, .20*w], [x, .88*k, z+.02, .20*w, .14*w], [x, .97*k, z+.03, .07, .07]], 7, [2, c, 0], 1); const t = .95*k-.95*v; g.tube([[x, t+.95*v, z+.03, .07, .07], [x, t+1.03*v, z+.04, .12*v, .125*v], [x, t+1.13*v, z+.03, .125*v, .13*v], [x, t+1.21*v, z, .085, .09], [x, t+1.24*v, z-.02, .02, .02]], 7, [c ? 2 : 3, c, 0], 1); }
  for (const [i, [x, y, z]] of LANT.entries()) { const b = i < 2 ? .62 : .58; g.tube([[x*.45, b-.1, z-.12, .022, .022], [x*.75, y+.22, z-.05, .018, .018], [x, y+.27, z, .016, .016]], 4, [4, 0, 0], 1); g.boite(x, y, z, .075, .11, .075, [5, i, 0]); g.boite(x, y-.125, z, .10, .018, .10, [4, 0, 0]); g.tube([[x, y+.11, z, .125, .125], [x, y+.22, z, .02, .02]], 4, [4, 0, 0], 1); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.boite(x+a*.08, y, z+c*.08, .012, .12, .012, [4, 0, 0]); }
  return g.fin();
}
// boats: [x, z, heading x, heading z, size], fitted to the image of the camera 1 film (pose of cameras_eau.json): each pair of lanterns lands on that of the film to within 8 px
const FLOTTES = { nl: [[-0.1199, 0.0251, 0.6308, -0.7759, 1.1], [-0.1492, 0.0231, 0.7464, -0.6655, 1.1], [-0.161, 0.0964, 0.5961, -0.8029, 1.1], [-0.2746, 0.0822, 0.7997, -0.6003, 1.1], [-0.2481, 0.1237, 0.7163, -0.6978, 1.1], [-0.2545, 0.2206, 0.617, -0.7869, 1.1]], nuit_barques: [[-0.1995, 0.0423, 0.9472, -0.3214, 1.0], [-0.1617, 0.0171, 0.9472, -0.3214, 1.0], [-0.1239, 0.0049, 0.8014, -0.5982, 1.0], [-0.1314, 0.0204, 0.6329, -0.7738, 1.0], [-0.1661, 0.0573, 0.5044, -0.8642, 1.0], [-0.1631, 0.0772, 0.363, -0.9316, 1.0]], nl0: [[-0.2878, 0.0925, 0.8769, -0.4807, 1.1], [-0.2608, 0.1356, 0.7595, -0.6505, 1.1], [-0.1659, 0.0388, 0.823, -0.568, 1.1], [-0.1365, 0.0426, 0.6831, -0.7303, 1.1], [-0.1742, 0.1109, 0.5966, -0.8025, 1.1], [-0.2659, 0.2328, 0.5987, -0.801, 1.1]] };          // nl0 : the six lantern pairs read on its own picture, cast on the lake, bows to the cave ; others : vie/barques.py : same pixels of the film through the new cameras
const CAL_PLAN = { '1m24': [[-0.3085, 1.7], .62, 0.204] };          // 1:24, under the stone bridge : the squid comes out of the water where the tentacle of the film does, for this shot only
const FILM = [[-0.3301, 0.3412, 0.5417, -0.8406, 0.95], [-0.2672, 0.2684, 0.2151, -0.9766, 0.95], [-0.2262, 0.2532, 0.4154, -0.9096, 0.95], [-0.2462, 0.3061, 0.1319, -0.9913, 0.95], [-0.2789, 0.3764, 0.5537, -0.8327, 0.95]], CALAMAR_ICI = [-.693, -.16];          // nearest water to the castle where the whole animal stays out of the night views from the lake
export class Magie {
  constructor(scene, opts = {}) {
    this.n = opts.qualite ?? 1; this.sol = opts.sol ?? null; this.calme = opts.calme ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); this.racine = new THREE.Group(); this.racine.name = 'magie'; this.racine.matrixWorldAutoUpdate = false; scene.add(this.racine); this.e = {}; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.cadence = 0; this.t1 = G.uMT.value; this.graine = opts.graine ?? 1; this.actif = {};
    this.uDir = f1(0);
    this.avant = R => { const t = R.getRenderTarget(); G.uPix.value = t ? t.height : R.domElement.height; };          // actual height of the current frame: points keep their size when the resolution changes
    this.barques(); this.Fu = new Fumee(this); this.Ch = new Chouettes(this); this.lucioles(); this.Pa = new Patronus(this); this.Ph = new Phenix(this); this.Cal = new Calamar(this); this.Si = new Sirenes(this); this.qualite(this.n);
    this.calPlan(null);
  }
  // c, r: bounding sphere; loin: distance (in units) beyond which the effect is no longer visible; ips: useful frame rate
  pose(nom, o, c, r, loin, ips, ordre) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.layers.set(COUCHE); o.renderOrder = ordre; o.visible = false; o.raycast = () => {}; o.name = 'magie_' + nom; o.onBeforeRender = this.avant; (this.e[nom] ??= { o: [], s: new THREE.Sphere(c, r), loin, ips }).o.push(o); this.racine.add(o); }
  // boats of a film shot (episode 2) : each shot has its own places, read on its image ; the others keep the last ones
  flotte(c) {
    const F = String(c) === 'c1' ? this.fl0 : FLOTTES[c]; if (!F || F === this.fl) return; this.fl = F; GROTTE.value.w = c === 'nuit_barques' ? 1 : 0;
    for (const o of this.e.barques.o) { const g = o.geometry, b = g.getAttribute('aB'), k = g.getAttribute('aC'); F.forEach(([x, z, dx, dz, t], i) => { b.setXYZW(i, x, z, (i*.377+.13)%1, t); k.setXYZW(i, dx, dz, 0, 0); }); b.needsUpdate = k.needsUpdate = true; g.instanceCount = F.length; }
    const s = this.e.barques.s; s.center.set(0, Y_LAC, 0); for (const f of F) { s.center.x += f[0]/F.length; s.center.z += f[1]/F.length; } s.radius = Math.max(...F.map(f => Math.hypot(f[0]-s.center.x, f[1]-s.center.z)))+.03;
  }
  barques() {
    // the film's boats (camera 1, reference image): position, heading and size fitted to the lanterns and the waterline of the film; never a path
    const B = [], C = []; FILM.forEach(([x, z, dx, dz, t]) => { B.push(x, z, al(), t); C.push(dx, dz, 0, 0); }); this.fl0 = this.fl = FILM.map((_, i) => [B[4*i], B[4*i+1], C[4*i], C[4*i+1], B[4*i+3]]); while (B.length < 32) { B.push(0, 0, 0, 1); C.push(0, 1, 0, 0); } this.nB = FILM.length;
    const u = { uGel: GEL, uLan: this.uLan = f1(0), uLant: f1(LANT.map(l => V(...l))) }, at = { aB: [4, B], aC: [4, C] }, c = V(-0.340, Y_LAC, 0.359), r = .1;
    this.pose('barques', new THREE.Mesh(inst(geoBarque(), at), matiere(BARQUE + `attribute vec3 aK;varying vec3 vK,vP,vN3,vR;varying vec4 vI;void main(){pose();vK=aK;vP=position;vN3=normal;vI=vec4(bV,vec3(vacille(0.),vacille(1.),vacille(2.))*uLan);vec3 p=versMonde(position+(aK.x>1.5&&aK.x<3.5?vec3(0.,.012*sin(uMT*.6+position.z*9.+aB.z*30.),0.):vec3(0.)));vR=p-cameraPosition;gl_Position=ecran(p);}`,
      `uniform float uLan;uniform vec3 uLant[3];varying vec3 vK,vP,vN3,vR;varying vec4 vI;void main(){if(vI.x<.999&&h2(gl_FragCoord.xy)>vI.x)discard;vec3 n=normalize(vN3);float k=vK.x;vec3 c=k<.5?vec3(.12,.066,.036)*(.75+.5*step(.12,fract(vK.y*4.5))):k<1.5?vec3(.26,.155,.08):k<2.5?vec3(.030,.028,.036):k<3.5?vec3(.30,.19,.13):vec3(.05,.045,.04);
vec3 L=mix(uAmbBas,uAmbHaut,n.y*.5+.5)*(.65-.2*uNuit)+uDirect*max(dot(n,uAstre),0.);vec3 f=vI.yzw;for(int i=0;i<3;i++){vec3 d=uLant[i]-vP;float q=dot(d,d);L+=vec3(1.,.43,.12)*f[i]*(.30+.70*max(abs(dot(n,d))/sqrt(q),0.))*.26/(.14+q);}c*=L;if(k>4.5)c=mix(vec3(.20,.15,.09)*L,vec3(2.5,.95,.22)*f[int(vK.y+.5)],smoothstep(0.,.3,uLan));gl_FragColor=vec4(cod(brume(c,vR,cameraPosition.y)),1.);}`, { u, opaque: true, fciel: true })), c, r, 3, 24, 12);
    // reflections: on the water, a broken streak under each lantern + the hull's shadow
    const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (const q of [3, 0, 1, 2]) { const b = P.length/3; for (let i = 0; i <= 8; i++) P.push(-1, i/8, q, 1, i/8, q); for (let i = 0; i < 8; i++) { const a = b+2*i; I.push(a, a+1, a+3, a, a+3, a+2); } } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
    this.pose('barques', new THREE.Mesh(inst(g, at), matiere(BARQUE + `uniform vec3 uLant[3];varying vec4 vU;varying vec3 vW;varying float vQ,vK2;void main(){pose();int q=int(position.z+.5);vec3 l=q<3?uLant[q]:vec3(0.,.62,0.);vec3 p=versMonde(l),c=cameraPosition;vec2 v=p.xz-c.xz;float D=length(v),H=max(c.y-YL,1e-4),h=p.y-YL;v/=D;float a=(H+h)/D,lj=smoothstep(.25,1.4,D),e=(.016+.062*smoothstep(.28,.02,a))*(1.-.86*lj)*(1.-.7*uGel);
 float lo=max(H/D*1.012,a-e),hi=a+e*1.9;if(q>2){lo=H/D*1.002;hi=(H+.85*M)/D;}float A=mix(lo,hi,position.y),d=H/A;float w=q<3?(.16+.11*position.y)*aB.w*M*d/D*1.35:mix(.8,2.5,abs(dot(vec2(-v.y,v.x),bD)))*M*d/D;w=max(w,.9*d/(projectionMatrix[1][1]*uPix*.5));
 vec2 o=c.xz+v*d+vec2(-v.y,v.x)*position.x*w;vec3 P=vec3(o.x,YL,o.y);vW=vec3(position.x*w/M+aB.z*40.+float(q)*9.,(D-d)/M,uMT);vK2=2.6/(1.+D/M*.02);vU=vec4(position.x,position.y,(a-lo)/(hi-lo),bV*(q<3?vacille(float(q))*uLan*(1.-.6*lj)*(1.-.72*uGel):1.));vQ=float(q);P=c+(P-c)*.9985;gl_Position=ecran(P);}`,
      `uniform float uGel;varying vec4 vU;varying vec3 vW;varying float vQ,vK2;void main(){float x=abs(vU.x),m=fwidth(vW.y);if(vQ>2.5){float a=smoothstep(1.,.45,x)*smoothstep(1.,.5,vU.y)*.62*vU.w;gl_FragColor=vec4(0.,0.,0.,a);return;}
 float k=vK2;float s=bruit(vec3(vW.x*.6+vW.z*.12,vW.y*k+vW.z*.35,vW.z*.3)),s2=bruit(vec3(vW.x*1.2-vW.z*.08,vW.y*k*2.-vW.z*.25,vW.z*.4+7.));float g=s*.62+s2*.38,net=clamp(1.3-m*k*1.6,0.,1.);float bord=smoothstep(1.,.25,abs(vU.x+(bruit(vec3(vW.y*k*.8-vW.z*.4,vW.z*.2,vW.x*.4+3.))-.5)*.7*net));g=mix(.26,smoothstep(.47,.74,g)*1.3,net);g=mix(g,.55,uGel);bord=mix(bord,smoothstep(1.,.2,abs(vU.x)),uGel);
 float d=(vU.y-vU.z)/(vU.y<vU.z?vU.z:1.-vU.z);float e=exp(-d*d*(d<0.?2.2:3.2))*smoothstep(1.,.8,vU.y)*smoothstep(0.,.06,vU.y);gl_FragColor=lueur(vec3(.62,.21,.045)*g*e*bord*vU.w);}`, { u })), c, r, 3, 24, 42);
    const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LANT.flat()), 3)); h.setAttribute('aI', new THREE.BufferAttribute(new Float32Array([0, 1, 2]), 1));
    this.pose('barques', new THREE.Points(inst(h, at), matiere(BARQUE + `attribute float aI;uniform float uBrume,uS3;varying float vA;void main(){pose();vec3 p=versMonde(position);vec3 r=p-cameraPosition;float d=length(r);p=cameraPosition+r*(1.-.35*M/d);pastille(p,.13,2.7,2.6);vA=uLan*bV*vacille(aI)*exp(-d*uBrume*.6);}`, `varying float vA;uniform float uS3;void main(){gl_FragColor=lueur(vA*(vec3(3.2,1.45,.42)*(1.-.35*uS3)*grain()+vec3(.80,.32,.085)*aura()*mix(.30,.10,uS3)));}`, { u, point: true })), c, r, 3, 24, 43);
  }
  lucioles() {
    // kind 0: firefly; 1: light dust; 2: warm, fixed glow of the shore grove (taken from the film)
    const P = [], R = [], K = [], B = [...BOSQUET.map(p => [...p.map(v => v/2930), 2]), ...FALAISE.map(p => [...p, 2])]; const met = (x, y, z, k) => { P.push(x, y, z); R.push(al(), al(), al(), al()); K.push(k); }; const L = []; const A = [[.1751, -.3693], [.2128, -.4194], [.224, -.3991], [.2535, -.4555]]; for (let i = 0; i < 7;) { const x = en(.228, .272), z = en(-.445, -.385); if (A.every(a => Math.hypot(a[0]-x, a[1]-z) > .021)) { L.push([x, -.1800+.0012*al(), z, 0]); i++; } }          // cloister courtyard: nothing in front of the animals (animaux.js)
    for (let i = 0; i < 24; i++) L.push([.18+.075*al(), -.1675+.002*al(), -.325+.06*al(), 0]); for (const [x, y, z] of LISIERE) for (let i = 0; i < 2; i++) L.push([x+en(-.022, .022), y+(1+4*al())*M, z+en(-.022, .022), 0]);
    for (let i = 0; i < 60; i++) L.push([.18+.075*al(), -.1675+.02*al()**1.5, -.325+.07*al(), 1]); for (let i = L.length-1; i > 0; i--) { const j = Math.floor(al()*(i+1)); [L[i], L[j]] = [L[j], L[i]]; } for (const l of [...B, ...L]) met(...l); this.nL = K.length;
    this.pose('lucioles', new THREE.Points(pts({ position: [3, P], aR: [4, R], aS: [1, K] }), matiere(`uniform float uDir,uNuit;uniform vec4 uSaison;attribute vec4 aR;attribute float aS;varying vec3 vC;void main(){float t=uMT;vec4 h=aR*6.28;vec3 p=position;vec3 r=position-cameraPosition;float d=length(r);vec3 c=vec3(0.);float no=.05,hl=.8,mi=2.2;
 if(aS<.5){p+=vec3(sin(t*.23+h.x)*1.6+sin(t*.61+h.y)*.5,sin(t*.31+h.z)*.7+sin(t*.83+h.w)*.2,cos(t*.19+h.w)*1.6+cos(t*.57+h.x)*.5)*M;float b=pow(max(0.,sin(t*(.55+.5*aR.x)+h.y)),3.);c=mix(vec3(1.35,1.15,.36),vec3(1.5,.95,.28),aR.z)*1.1*b*uNuit*(uSaison.y+.75*uSaison.x+.35*uSaison.z)*smoothstep(1.5,.5,d);no=.04;hl=.6;mi=1.6;}
 else if(aS<1.5){p+=vec3(sin(t*.11+h.x)*2.4+sin(t*.29+h.y)*.6,mod(aR.z*6.+t*.05,6.)-3.+sin(t*.17+h.z),cos(t*.09+h.w)*2.4)*M;float b=.35+.65*pow(.5+.5*sin(t*.7+h.w),2.);vec3 o=mix(vec3(1.7,1.15,.50),vec3(.75,.95,1.5),uSaison.w);c=o*b*(.22+.60*uDir+.12*uNuit)*smoothstep(.42,.10,d);no=.018;hl=.15;mi=1.5;}
else{c=vec3(1.9,.92,.30)*(.55+.35*aR.x)*uNuit;no=.11;hl=.9;mi=1.9;}
 c*=smoothstep(.25,1.,d/M)*exp(-d*.2);if(max(c.r,c.g)<.012)` + RIEN + `vC=c;pastille(p,no,hl,mi);}`, `varying vec3 vC;void main(){gl_FragColor=lueur(vC*(grain()*1.6+aura()*.10*sqrt(vF)));}`, { u: { uDir: this.uDir }, point: true })), V(.22, -.22, -.3), 1., 1.5, 20, 46);
  }
  qualite(n) {
    this.n = n = Math.max(0, Math.min(2, n | 0)); const q = (nom, v) => { for (const o of this.e[nom].o) o.geometry.instanceCount = v; }; q('barques', this.fl.length); this.Fu.qualite(n); this.Ch.qn = n; this.Cal.qualite(n); this.e.lucioles.o[0].geometry.setDrawRange(0, n > 1 ? this.nL : Math.floor(this.nL*.6)); return this;
  }
  toit(x, z) { const T = TOITS, i = Math.floor((z-T.z)/T.p), j = Math.floor((x-T.x)/T.p); return i >= 0 && j >= 0 && i < T.nz && j < T.nx ? T.h[i*T.nx+j]/200-.5 : -.5; }
  haut(x, z) { return Math.max(this.sol ? this.sol(x, z) : Y_LAC, this.toit(x, z), Y_LAC); }
  // screen position [x, y] if the point is in front of the camera and neither the terrain nor the castle hides it, otherwise null; b: accepted margin
  ecran(p, b = .9) { const c = this.cam; if (!c) return null; const q = p.clone().project(c); if (q.z > 1 || q.z < -1 || Math.abs(q.x) > b || Math.abs(q.y) > Math.min(.97, b)) return null; const C = c.position, n = 40; for (let i = 1; i < n; i++) { const k = i/n*.985, x = C.x+(p.x-C.x)*k, z = C.z+(p.z-C.z)*k; if (this.haut(x, z) > C.y+(p.y-C.y)*k+.002) return null; } return [q.x, q.y]; }
  // nothing left to trigger by hand (the phoenix leaves and returns on its own); kept for a page that would still call the old button
  evenement() { return false; }
  hasard() { return (this.graine = (this.graine*16807+11)%2147483647)/2147483647; }
  // t: seconds; amb: { heure, moment: 'dawn', 'day', 'dusk' or 'night'; if absent, it is deduced from the sun } (the rest comes from the shared uniforms); returns true if something animated is visible; this.cadence = useful frames per second
  calPlan(c) { const p = CAL_PLAN[c] ?? null; if (p === this.cp) return; this.cp = p; this.Cal.place(...(p ?? [CALAMAR_ICI, 2.4, Math.atan2(-.274, -.054)])); }          // c : film camera shown, or flown to
  maj(t, amb, cam) {
    const av = t-this.t1, dm = Math.min(.3, Math.max(0, av)), vif = av > 0 && av < .11; this.t1 = t;
    G.uMT.value = this.calme ? 40 : t; this.cam = cam; cam.layers.enable(COUCHE); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const zoom = cam.projectionMatrix.elements[5]/2.6, n = this.n, nuit = U.uNuit.value, y = U.uSoleil.value.y, sa = U.uSaison.value, matin = (amb?.heure ?? 12)%24 < 12, aube = G.uAube.value = lis(-.2, .02, y)*lis(.36, .10, y)*(matin ? 1 : .35); this.uDir.value = lis(-.02, .12, y)*(1-.8*U.uCouvert.value);
    const mo = this.moment = ['dawn', 'day', 'dusk', 'night'].includes(amb?.moment) ? amb.moment : nuit > .6 ? 'night' : y < .17 ? matin ? 'dawn' : 'dusk' : 'day'; this.uLan.value = { dawn: .7, day: 0, dusk: .85, night: 1 }[mo];
    const a = this.actif, calme = this.calme; a.calamar = a.calamarEau = GEL.value < .9;
    this.Cal.temps(G.uMT.value); this.Si.maj(G.uMT.value, cam); a.barques = U.uS3.value < .5 || U.uScene.value !== 3; a.patronus = a.phenix = a.chouettes = true; a.fumees = !calme; a.lucioles = n > 0 && (nuit > .05 || this.e.lucioles.s.center.distanceTo(cam.position) < .7);
    this.Fu.maj(calme ? 0 : dm, nuit, sa); const vole = this.Ph.maj(calme ? 0 : dm, mo, nuit), enVol = this.Ch.maj(dm, mo, vif, calme), dP = this.Pa.maj(G.uMT.value, mo); const p = this.e.patronus.s; p.center.copy(this.Pa.l.tete); p.radius = .04; this.e.phenix.s.center.copy(this.Ph.u.uP.value); this.e.phenix.s.radius = .04;
    // useful rate at rest: 8 frames per second are enough for what is far and slow, 20 up close, 24 for the phoenix flight, 15 for the owls
    let c = 0; for (const k in a) { const e = this.e[k], d = k === 'barques' ? this.pres(cam.position) : e.s.distanceToPoint(cam.position), v = a[k] && d < e.loin*zoom && this.fr.intersectsSphere(e.s); if (v && !calme && k !== 'chouettes' && k !== 'fumees') c = Math.max(c, d*293 < 70*zoom && k !== 'lucioles' ? 20 : 8); for (const o of e.o) o.visible = v; }
    if (!calme) { if (vole && this.e.phenix.o[0].visible) c = 24; else if ((enVol || this.Ch.nuVol) && this.e.chouettes.o[0].visible) c = Math.max(c, cam.position.distanceTo(VOL)*293 < 260*zoom ? 15 : 10); } if (this.e.sirenes.o[0].visible && !calme) c = Math.max(c, 15); this.cadence = c; return c > 0;
  }
  // distance to the nearest boat
  pres(p) { const B = this.e.barques.o[0].geometry.attributes.aB; let r = 1e9; for (let i = 0; i < B.count; i++) r = Math.min(r, Math.hypot(B.getX(i)-p.x, p.y-Y_LAC, B.getY(i)-p.z)); return r; }
  dispose() { this.racine.removeFromParent(); for (const k in this.e) for (const o of this.e[k].o) { o.geometry.dispose(); o.material.dispose(); } this.e = {}; }
}
