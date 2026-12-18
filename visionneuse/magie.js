// Magie extérieure, en présences permanentes et calmes : barques à lanternes, calamar, patronus, phénix, chouettes, fumées, lucioles. (Plus de nappes de brume : elles s'accordaient mal au reste.)
// Tout bouge dans les shaders à partir d'un seul temps (uMT). JavaScript par image : un test de visibilité par effet, rien par particule.
// Les objets vivent sur la couche COUCHE : le reflet du lac et les ombres ne les dessinent donc jamais (les reflets des lanternes sont dessinés à part).
import { THREE, U, M, Y_LAC } from './commun.js';
import * as TER from './terrain.js';
const GEL = TER.uGel ?? { value: 0 };          // lac gelé : barques posées sur la glace, sans traînées de lanterne
import { V, f1, al, en, lis, G, matiere, Geo, inst, carre, pts, RIEN } from './magie/outils.js';
import { LISIERE, TOITS } from './magie/places.js';
import { BOSQUET } from './magie/trajets.js';
import { Phenix } from './magie/phenix.js';
import { Calamar } from './magie/calamar.js';
import { Chouettes } from './magie/chouettes.js';
import { Patronus } from './magie/patronus.js';
import { Fumee } from './magie/fumee.js';
export { VITRES, enchante } from './magie/vitres.js';
export const COUCHE = 3;
const VOL = new THREE.Vector3(.5425, -.05, -.702);          // la volière
// ---------- trajet des barques : du milieu du lac jusqu'au pied de la falaise, en passant près des caméras 1, 8 et 9
const ROUTE = (() => { const c = new THREE.CatmullRomCurve3([[-.74, .13], [-.60, .30], [-.45, .385], [-.365, .392], [-.315, .345], [-.262, .270], [-.215, .185], [-.178, .105]].map(([x, z]) => V(x, 0, z)), false, 'centripetal'); return { p: c.getSpacedPoints(15).map(p => new THREE.Vector2(p.x, p.z)), l: c.getLength()/M }; })();
const LANT = [[.42, 1.02, 2.25], [-.42, 1.02, 2.25], [0, 1.05, -2.42]];          // deux lanternes à l'avant, une à l'arrière
const route = s => { const n = 15, u = Math.min(.9999, s)*n, i = Math.floor(u), f = u-i, p = k => ROUTE.p[Math.min(n, Math.max(0, k))], g = (a, b, c, d) => .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f); return ['x', 'y'].map(k => g(p(i-1)[k], p(i)[k], p(i+1)[k], p(i+2)[k])); };
const BARQUE = `uniform float uLan,uGel;attribute vec4 aB,aC;                       // aB : lieu x, z, hasard, taille ; aC : cap. Chaque barque dérive d'un demi-mètre et se balance, à son rythme ; uLan : lanternes allumées
vec3 bO;vec2 bD;float bV,bT,bG;
void pose(){float h=aB.z*60.;float mo=1.-uGel;vec2 p=aB.xy+vec2(sin(uMT*.13+h),cos(uMT*.10+h*1.7))*.45*M*mo;bD=normalize(aC.xy);float a=.10*sin(uMT*.085+h*2.3)*mo;bD=tourne(bD,a);
 bT=sin(uMT*.62+h)*.030*mo+.012*uGel;bG=sin(uMT*.47+aB.z*91.)*.020*mo;bO=vec3(p.x,YL+(sin(uMT*.54+aB.z*77.)*.035*mo-.02+.05*uGel)*M,p.y);bV=smoothstep(3.2,5.5,distance(cameraPosition,bO)/M);}
vec3 versMonde(vec3 l){l*=aB.w;l.xy=tourne(l.xy,bT);l.yz=tourne(l.yz,bG);return bO+vec3(l.x*-bD.y+l.z*bD.x,l.y,l.x*bD.x+l.z*bD.y)*M;}
float vacille(float i){float h=aB.z*50.+i*7.3;return .86+.10*sin(uMT*7.1+h*3.)*sin(uMT*3.3+h)+.06*sin(uMT*13.7+h*5.);}`;
function geoBarque() {
  const g = new Geo(), N = 11, K = 7, q = [];          // coque : profil en travers relevé aux deux bouts, étrave pincée
  for (let a = 0; a < N; a++) { const t = a/(N-1)*2-1, z = t*2.5, l = .80*Math.pow(1-Math.pow(Math.abs(t), 2.6), .62)+(t < 0 ? .30*(-t)**6 : .02), h = .50+.26*t*t+(t > 0 ? .16*t**4 : 0), fond = -.16+.30*Math.pow(Math.abs(t), 3); q.push(Array.from({ length: K }, (_, i) => { const u = i/(K-1)*2-1, b = Math.abs(u), x = Math.sign(u)*l*Math.pow(b, .62), y = fond+(h-fond)*Math.pow(b, 2.1); return g.s([x, y, z], [Math.sign(u)*(.35+b*.6), .25-.5*(1-b), t*.5], [0, b, 0]); })); }
  for (let a = 0; a+1 < N; a++) for (let i = 0; i+1 < K; i++) g.i.push(q[a][i], q[a+1][i], q[a][i+1], q[a][i+1], q[a+1][i], q[a+1][i+1]);
  for (const s of [-1, 1]) for (let a = 0; a+1 < N; a++) { const i = s < 0 ? 0 : K-1, A = g.p.slice(3*q[a][i], 3*q[a][i]+3), B = g.p.slice(3*q[a+1][i], 3*q[a+1][i]+3), e = s*.06; g.face([[A[0]-e, A[1]+.05, A[2]], [A[0]+e, A[1]+.05, A[2]], [B[0]+e, B[1]+.05, B[2]], [B[0]-e, B[1]+.05, B[2]]], [0, 1, 0], [1, 0, 0]); g.face([[A[0]+e, A[1]-.05, A[2]], [A[0]+e, A[1]+.05, A[2]], [B[0]+e, B[1]+.05, B[2]], [B[0]+e, B[1]-.05, B[2]]], [s, 0, 0], [1, 0, 0]); }          // plat-bord
  for (const z of [-1.35, -.2, 1]) g.boite(0, .34, z, .66, .025, .13, [1, 0, 0]);
  // élèves en cape : buste évasé, tête ou capuche ; le passeur, plus grand, à l'arrière
  for (const [x, z, h, c] of [[-.22, 1.02, .98, 1], [.24, .55, .92, 0], [-.2, -.25, .95, 0], [.2, -.75, 1, 1], [0, -1.5, 1.5, 2]]) { const k = h/.98, w = c === 2 ? 1.45 : 1, v = Math.sqrt(w); g.tube([[x, .30, z, .30*w, .27*w], [x, .62*k, z, .25*w, .20*w], [x, .88*k, z+.02, .20*w, .14*w], [x, .97*k, z+.03, .07, .07]], 7, [2, c, 0], 1); const t = .95*k-.95*v; g.tube([[x, t+.95*v, z+.03, .07, .07], [x, t+1.03*v, z+.04, .12*v, .125*v], [x, t+1.13*v, z+.03, .125*v, .13*v], [x, t+1.21*v, z, .085, .09], [x, t+1.24*v, z-.02, .02, .02]], 7, [c ? 2 : 3, c, 0], 1); }
  for (const [i, [x, y, z]] of LANT.entries()) { const b = i < 2 ? .62 : .58; g.tube([[x*.45, b-.1, z-.12, .022, .022], [x*.75, y+.22, z-.05, .018, .018], [x, y+.27, z, .016, .016]], 4, [4, 0, 0], 1); g.boite(x, y, z, .075, .11, .075, [5, i, 0]); g.boite(x, y-.125, z, .10, .018, .10, [4, 0, 0]); g.tube([[x, y+.11, z, .125, .125], [x, y+.22, z, .02, .02]], 4, [4, 0, 0], 1); for (const [a, c] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.boite(x+a*.08, y, z+c*.08, .012, .12, .012, [4, 0, 0]); }
  return g.fin();
}
// barques : [x, z, cap x, cap z, taille], calées sur l'image du film de la caméra 1 (pose de cameras_eau.json) : chaque paire de lanternes retombe sur celle du film à 8 px près
const FILM = [[-.3535, .3326, .176, .984, 1.34], [-.2886, .2862, -.649, -.761, .89], [-.2640, .2923, .984, .18, .75], [-.2838, .3371, -.357, -.934, .74], [-.2868, .3798, .202, -.979, 1.2]], CALAMAR_ICI = [.667, -2.14], CAM0 = [-.479, .509];
export class Magie {
  constructor(scene, opts = {}) {
    this.n = opts.qualite ?? 1; this.sol = opts.sol ?? null; this.calme = opts.calme ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); this.racine = new THREE.Group(); this.racine.name = 'magie'; this.racine.matrixWorldAutoUpdate = false; scene.add(this.racine); this.e = {}; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.cadence = 0; this.t1 = G.uMT.value; this.graine = opts.graine ?? 1; this.actif = {};
    this.uDir = f1(0);
    this.avant = R => { const t = R.getRenderTarget(); G.uPix.value = t ? t.height : R.domElement.height; };          // hauteur réelle de l'image en cours : les points gardent leur taille quand la résolution change
    this.barques(); this.Fu = new Fumee(this); this.Ch = new Chouettes(this); this.lucioles(); this.Pa = new Patronus(this); this.Ph = new Phenix(this); this.Cal = new Calamar(this); this.qualite(this.n);
    this.Cal.place(CALAMAR_ICI, 2.8, Math.atan2(CALAMAR_ICI[0]-CAM0[0], CALAMAR_ICI[1]-CAM0[1]));
  }
  // c, r : sphère englobante ; loin : distance (en unités) au-delà de laquelle l'effet ne se voit plus ; ips : cadence utile
  pose(nom, o, c, r, loin, ips, ordre) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.layers.set(COUCHE); o.renderOrder = ordre; o.visible = false; o.raycast = () => {}; o.name = 'magie_' + nom; o.onBeforeRender = this.avant; (this.e[nom] ??= { o: [], s: new THREE.Sphere(c, r), loin, ips }).o.push(o); this.racine.add(o); }
  barques() {
    // les barques du film (caméra 1, image de référence) : position, cap et taille ajustés sur les lanternes et la ligne d'eau du film ; jamais de trajet
    const B = [], C = []; for (const [x, z, dx, dz, t] of FILM) { B.push(x, z, al(), t); C.push(dx, dz, 0, 0); } this.nB = FILM.length;
    const u = { uGel: GEL, uLan: this.uLan = f1(0), uLant: f1(LANT.map(l => V(...l))) }, at = { aB: [4, B], aC: [4, C] }, c = V(-.29, Y_LAC, .33), r = .08;
    this.pose('barques', new THREE.Mesh(inst(geoBarque(), at), matiere(BARQUE + `attribute vec3 aK;varying vec3 vK,vP,vN3,vR;varying vec4 vI;void main(){pose();vK=aK;vP=position;vN3=normal;vI=vec4(bV,vec3(vacille(0.),vacille(1.),vacille(2.))*uLan);vec3 p=versMonde(position+(aK.x>1.5&&aK.x<3.5?vec3(0.,.012*sin(uMT*.6+position.z*9.+aB.z*30.),0.):vec3(0.)));vR=p-cameraPosition;gl_Position=ecran(p);}`,
      `uniform float uLan;uniform vec3 uLant[3];varying vec3 vK,vP,vN3,vR;varying vec4 vI;void main(){if(vI.x<.999&&h2(gl_FragCoord.xy)>vI.x)discard;vec3 n=normalize(vN3);float k=vK.x;vec3 c=k<.5?vec3(.12,.066,.036)*(.75+.5*step(.12,fract(vK.y*4.5))):k<1.5?vec3(.26,.155,.08):k<2.5?vec3(.030,.028,.036):k<3.5?vec3(.30,.19,.13):vec3(.05,.045,.04);
vec3 L=mix(uAmbBas,uAmbHaut,n.y*.5+.5)*(.65-.2*uNuit)+uDirect*max(dot(n,uAstre),0.);vec3 f=vI.yzw;for(int i=0;i<3;i++){vec3 d=uLant[i]-vP;float q=dot(d,d);L+=vec3(1.,.50,.17)*f[i]*(.30+.70*max(abs(dot(n,d))/sqrt(q),0.))*.26/(.14+q);}c*=L;if(k>4.5)c=mix(vec3(.20,.15,.09)*L,vec3(3.4,1.75,.60)*f[int(vK.y+.5)],smoothstep(0.,.3,uLan));gl_FragColor=vec4(cod(brume(c,vR,cameraPosition.y)),1.);}`, { u, opaque: true, fciel: true })), c, r, 3, 24, 12);
    // reflets : sur l'eau, une traînée brisée sous chaque lanterne + l'ombre de la coque
    const g = new THREE.InstancedBufferGeometry(), P = [], I = []; for (const q of [3, 0, 1, 2]) { const b = P.length/3; for (let i = 0; i <= 8; i++) P.push(-1, i/8, q, 1, i/8, q); for (let i = 0; i < 8; i++) { const a = b+2*i; I.push(a, a+1, a+3, a, a+3, a+2); } } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setIndex(I);
    this.pose('barques', new THREE.Mesh(inst(g, at), matiere(BARQUE + `uniform vec3 uLant[3];varying vec4 vU;varying vec3 vW;varying float vQ,vK2;void main(){pose();int q=int(position.z+.5);vec3 l=q<3?uLant[q]:vec3(0.,.62,0.);vec3 p=versMonde(l),c=cameraPosition;vec2 v=p.xz-c.xz;float D=length(v),H=max(c.y-YL,1e-4),h=p.y-YL;v/=D;float a=(H+h)/D,lj=smoothstep(.25,1.4,D),e=(.016+.062*smoothstep(.28,.02,a))*(1.-.86*lj)*(1.-.7*uGel);
 float lo=max(H/D*1.012,a-e),hi=a+e*1.9;if(q>2){lo=H/D*1.002;hi=(H+.85*M)/D;}float A=mix(lo,hi,position.y),d=H/A;float w=q<3?(.16+.11*position.y)*aB.w*M*d/D*1.35:mix(.8,2.5,abs(dot(vec2(-v.y,v.x),bD)))*M*d/D;w=max(w,.9*d/(projectionMatrix[1][1]*uPix*.5));
 vec2 o=c.xz+v*d+vec2(-v.y,v.x)*position.x*w;vec3 P=vec3(o.x,YL,o.y);vW=vec3(position.x*w/M+aB.z*40.+float(q)*9.,(D-d)/M,uMT);vK2=1.3/(1.+D/M*.02);vU=vec4(position.x,position.y,(a-lo)/(hi-lo),bV*(q<3?vacille(float(q))*uLan*(1.-.6*lj)*(1.-.72*uGel):1.));vQ=float(q);P=c+(P-c)*.9985;gl_Position=ecran(P);}`,
      `uniform float uGel;varying vec4 vU;varying vec3 vW;varying float vQ,vK2;void main(){float x=abs(vU.x),m=fwidth(vW.y);if(vQ>2.5){float a=smoothstep(1.,.45,x)*smoothstep(1.,.5,vU.y)*.62*vU.w;gl_FragColor=vec4(0.,0.,0.,a);return;}
 float k=vK2;float s=bruit(vec3(vW.x*.6+vW.z*.12,vW.y*k+vW.z*.35,vW.z*.3)),s2=bruit(vec3(vW.x*1.2-vW.z*.08,vW.y*k*2.-vW.z*.25,vW.z*.4+7.));float g=s*.62+s2*.38,net=clamp(1.3-m*k*1.6,0.,1.);float bord=smoothstep(1.,.25,abs(vU.x+(bruit(vec3(vW.y*k*.8-vW.z*.4,vW.z*.2,vW.x*.4+3.))-.5)*.7*net));g=mix(.26,smoothstep(.47,.74,g)*1.3,net);g=mix(g,.55,uGel);bord=mix(bord,smoothstep(1.,.2,abs(vU.x)),uGel);
 float d=(vU.y-vU.z)/(vU.y<vU.z?vU.z:1.-vU.z);float e=exp(-d*d*(d<0.?2.2:3.2))*smoothstep(1.,.8,vU.y)*smoothstep(0.,.06,vU.y);gl_FragColor=lueur(vec3(1.45,.66,.20)*g*e*bord*vU.w);}`, { u })), c, r, 3, 24, 42);
    const h = new THREE.InstancedBufferGeometry(); h.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LANT.flat()), 3)); h.setAttribute('aI', new THREE.BufferAttribute(new Float32Array([0, 1, 2]), 1));
    this.pose('barques', new THREE.Points(inst(h, at), matiere(BARQUE + `attribute float aI;uniform float uBrume;varying float vA;void main(){pose();vec3 p=versMonde(position);vec3 r=p-cameraPosition;float d=length(r);p=cameraPosition+r*(1.-.35*M/d);pastille(p,.13,3.4,2.6);vA=uLan*bV*vacille(aI)*exp(-d*uBrume*.6);}`, `varying float vA;void main(){gl_FragColor=lueur(vA*(vec3(3.2,1.65,.55)*grain()+vec3(.80,.32,.085)*aura()*.30));}`, { u, point: true })), c, r, 3, 24, 43);
  }
  lucioles() {
    // sorte 0 : luciole ; 1 : poussière de lumière ; 2 : lueur chaude et fixe du bosquet de la rive (relevée dans le film)
    const P = [], R = [], K = [], B = BOSQUET.map(p => [...p.map(v => v/2930), 2]); const met = (x, y, z, k) => { P.push(x, y, z); R.push(al(), al(), al(), al()); K.push(k); }; const L = []; const A = [[.1875, -.381], [.2215, -.4345], [.2335, -.4065], [.269, -.469]]; for (let i = 0; i < 7;) { const x = en(.258, .308), z = en(-.474, -.40); if (A.every(a => Math.hypot(a[0]-x, a[1]-z) > .021)) { L.push([x, -.1742+.0012*al(), z, 0]); i++; } }          // cour du cloître : rien devant les animaux (animaux.js)
    for (let i = 0; i < 24; i++) L.push([.18+.08*al(), -.1675+.002*al(), -.335+.06*al(), 0]); for (const [x, y, z] of LISIERE) for (let i = 0; i < 2; i++) L.push([x+en(-.022, .022), y+(1+4*al())*M, z+en(-.022, .022), 0]);
    for (let i = 0; i < 60; i++) L.push([.18+.08*al(), -.1675+.02*al()**1.5, -.335+.07*al(), 1]); for (let i = L.length-1; i > 0; i--) { const j = Math.floor(al()*(i+1)); [L[i], L[j]] = [L[j], L[i]]; } for (const l of [...B, ...L]) met(...l); this.nL = K.length;
    this.pose('lucioles', new THREE.Points(pts({ position: [3, P], aR: [4, R], aS: [1, K] }), matiere(`uniform float uDir,uNuit;uniform vec4 uSaison;attribute vec4 aR;attribute float aS;varying vec3 vC;void main(){float t=uMT;vec4 h=aR*6.28;vec3 p=position;vec3 r=position-cameraPosition;float d=length(r);vec3 c=vec3(0.);float no=.05,hl=.8,mi=2.2;
 if(aS<.5){p+=vec3(sin(t*.23+h.x)*1.6+sin(t*.61+h.y)*.5,sin(t*.31+h.z)*.7+sin(t*.83+h.w)*.2,cos(t*.19+h.w)*1.6+cos(t*.57+h.x)*.5)*M;float b=pow(max(0.,sin(t*(.55+.5*aR.x)+h.y)),3.);c=mix(vec3(1.35,1.15,.36),vec3(1.5,.95,.28),aR.z)*1.1*b*uNuit*(uSaison.y+.75*uSaison.x+.35*uSaison.z)*smoothstep(1.5,.5,d);no=.04;hl=.6;mi=1.6;}
 else if(aS<1.5){p+=vec3(sin(t*.11+h.x)*2.4+sin(t*.29+h.y)*.6,mod(aR.z*6.+t*.05,6.)-3.+sin(t*.17+h.z),cos(t*.09+h.w)*2.4)*M;float b=.35+.65*pow(.5+.5*sin(t*.7+h.w),2.);vec3 o=mix(vec3(1.7,1.15,.50),vec3(.75,.95,1.5),uSaison.w);c=o*b*(.22+.60*uDir+.12*uNuit)*smoothstep(.42,.10,d);no=.018;hl=.15;mi=1.5;}
else{c=vec3(1.9,.92,.30)*(.55+.35*aR.x)*uNuit;no=.11;hl=.9;mi=1.9;}
 c*=smoothstep(.25,1.,d/M)*exp(-d*.2);if(max(c.r,c.g)<.012)` + RIEN + `vC=c;pastille(p,no,hl,mi);}`, `varying vec3 vC;void main(){gl_FragColor=lueur(vC*(grain()*1.6+aura()*.10*sqrt(vF)));}`, { u: { uDir: this.uDir }, point: true })), V(.22, -.22, -.3), 1., 1.5, 20, 46);
  }
  qualite(n) {
    this.n = n = Math.max(0, Math.min(2, n | 0)); const q = (nom, v) => { for (const o of this.e[nom].o) o.geometry.instanceCount = v; }; q('barques', FILM.length); this.Fu.qualite(n); this.Ch.qn = n; this.Cal.qualite(n); this.e.lucioles.o[0].geometry.setDrawRange(0, n > 1 ? this.nL : Math.floor(this.nL*.6)); return this;
  }
  toit(x, z) { const T = TOITS, i = Math.floor((z-T.z)/T.p), j = Math.floor((x-T.x)/T.p); return i >= 0 && j >= 0 && i < T.nz && j < T.nx ? T.h[i*T.nx+j]/200-.5 : -.5; }
  haut(x, z) { return Math.max(this.sol ? this.sol(x, z) : Y_LAC, this.toit(x, z), Y_LAC); }
  // position à l'écran [x, y] si le point est devant la caméra et que ni le relief ni le château ne le cachent, sinon null ; b : bord accepté
  ecran(p, b = .9) { const c = this.cam; if (!c) return null; const q = p.clone().project(c); if (q.z > 1 || q.z < -1 || Math.abs(q.x) > b || Math.abs(q.y) > Math.min(.97, b)) return null; const C = c.position, n = 40; for (let i = 1; i < n; i++) { const k = i/n*.985, x = C.x+(p.x-C.x)*k, z = C.z+(p.z-C.z)*k; if (this.haut(x, z) > C.y+(p.y-C.y)*k+.002) return null; } return [q.x, q.y]; }
  // plus rien à déclencher à la main (le phénix part et revient seul) ; gardé pour une page qui appellerait encore l'ancien bouton
  evenement() { return false; }
  hasard() { return (this.graine = (this.graine*16807+11)%2147483647)/2147483647; }
  // t : secondes ; amb : { heure, moment : 'dawn', 'day', 'dusk' ou 'night' ; absent, il est déduit du soleil } (le reste vient des uniformes partagés) ; renvoie true si quelque chose d'animé est visible ; this.cadence = images par seconde utiles
  maj(t, amb, cam) {
    const av = t-this.t1, dm = Math.min(.3, Math.max(0, av)), vif = av > 0 && av < .11; this.t1 = t;
    G.uMT.value = this.calme ? 40 : t; this.cam = cam; cam.layers.enable(COUCHE); this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const zoom = cam.projectionMatrix.elements[5]/2.6, n = this.n, nuit = U.uNuit.value, y = U.uSoleil.value.y, sa = U.uSaison.value, matin = (amb?.heure ?? 12)%24 < 12, aube = G.uAube.value = lis(-.2, .02, y)*lis(.36, .10, y)*(matin ? 1 : .35); this.uDir.value = lis(-.02, .12, y)*(1-.8*U.uCouvert.value);
    const mo = this.moment = ['dawn', 'day', 'dusk', 'night'].includes(amb?.moment) ? amb.moment : nuit > .6 ? 'night' : y < .17 ? matin ? 'dawn' : 'dusk' : 'day'; this.uLan.value = { dawn: .7, day: 0, dusk: .85, night: 1 }[mo];
    const a = this.actif, calme = this.calme; a.calamar = a.calamarEau = GEL.value < .9; a.barques = a.patronus = a.phenix = a.chouettes = true; a.fumees = !calme; a.lucioles = n > 0 && (nuit > .05 || this.e.lucioles.s.center.distanceTo(cam.position) < .7);
    this.Fu.maj(calme ? 0 : dm, nuit, sa); const vole = this.Ph.maj(calme ? 0 : dm, mo, nuit), enVol = this.Ch.maj(dm, mo, vif, calme), dP = this.Pa.maj(G.uMT.value, mo); const p = this.e.patronus.s; p.center.copy(this.Pa.l.tete); p.radius = .04; this.e.phenix.s.center.copy(this.Ph.u.uP.value); this.e.phenix.s.radius = .04;
    // cadence utile au repos : 8 images par seconde suffisent à ce qui est loin et lent, 20 de près, 24 pour le vol du phénix, 15 pour celui des chouettes
    let c = 0; for (const k in a) { const e = this.e[k], d = k === 'barques' ? this.pres(cam.position) : e.s.distanceToPoint(cam.position), v = a[k] && d < e.loin*zoom && this.fr.intersectsSphere(e.s); if (v && !calme && k !== 'chouettes' && k !== 'fumees') c = Math.max(c, d*293 < 70*zoom && k !== 'lucioles' ? 20 : 8); for (const o of e.o) o.visible = v; }
    if (!calme) { if (vole && this.e.phenix.o[0].visible) c = 24; else if ((enVol || this.Ch.nuVol) && this.e.chouettes.o[0].visible) c = Math.max(c, cam.position.distanceTo(VOL)*293 < 260*zoom ? 15 : 10); } this.cadence = c; return c > 0;
  }
  // distance à la barque la plus proche
  pres(p) { const B = this.e.barques.o[0].geometry.attributes.aB; let r = 1e9; for (let i = 0; i < B.count; i++) r = Math.min(r, Math.hypot(B.getX(i)-p.x, p.y-Y_LAC, B.getY(i)-p.z)); return r; }
  dispose() { this.racine.removeFromParent(); for (const k in this.e) for (const o of this.e[k].o) { o.geometry.dispose(); o.material.dispose(); } this.e = {}; }
}
