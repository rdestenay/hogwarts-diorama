// Chimney smoke: soft puffs, one line per chimney, always facing the camera. (The old ribbon flipped when seen along its axis, hence from above: its crossed pieces made triangles.)
// Each puff knows when it left the chimney pot: starts, stops and colour therefore rise with the smoke. A single draw call.
import { THREE, M } from '../common.js';
import { V, f1, lis, matiere, inst, carre } from './tools.js';
import { CHEMINEES as C, LIBRE_FUMEE as L } from './paths.js';
export const SORTIES = []; for (const c of C) SORTIES.push(c.map(v => v/2930));
// Bounding sphere of every chimney plus the reach of a plume (rise ~20 m, wind drift ~25 m, puff size): the old hand-set sphere left out Hagrid's hut and one southern chimney, so their smoke vanished whenever the castle left the frame.
const BOITE = new THREE.Box3().setFromPoints(SORTIES.map(p => new THREE.Vector3(...p))), CENTRE = BOITE.getCenter(new THREE.Vector3()), RAYON = Math.max(...SORTIES.map(p => CENTRE.distanceTo(new THREE.Vector3(...p))))+40*M;
const NB = 26;          // puffs per chimney
export class Fumee {
  constructor(m) {
    this.m = m; this.u = { uTF: f1(0), uPart: f1(.25), uBouf: f1(new THREE.Vector4(-1, -1e3, 3.5, 0)), uVent: f1(new THREE.Vector2(1, .3)) }; this.suiv = 25; const P = [], A = [], F = [], L0 = [], L1 = []; this.K = SORTIES.map((_, k) => k ? [480, (k*17%38)/38, .85+.3*m.hasard()] : [420, .3, 3.6]);          // 0: Hagrid's hut, smoking non-stop, the smoke rising almost straight up
    for (const [k, p] of SORTIES.entries()) for (let i = 0; i < NB; i++) { P.push(...p); A.push(i/NB, k, (k*.6180339+.31)%1); F.push(...this.K[k]); L0.push(...L.slice(8*k, 8*k+4)); L1.push(...L.slice(8*k+4, 8*k+8)); }
    m.pose('fumees', new THREE.Mesh(inst(carre(), { aP: [3, P], aR: [3, A], aF: [3, F], aL: [4, L0], aN: [4, L1] }), matiere(`uniform float uTF,uPart;uniform vec2 uVent;uniform vec4 uBouf;attribute vec3 aP,aR,aF;attribute vec4 aL,aN;varying vec4 vU,vC;varying vec2 vG;const float VIE=15.;          // aR : rang, cheminée, hasard ; aL, aN : place libre autour de la fumée à huit âges (m) ; gl : de loin, la fumée est un peu plus ample, sinon on ne la voit pas
// activité au moment tb : même période de 8 min, départs répartis : trois ou quatre cheminées à la fois sur tout le site, elles se relaient
float feu(float tb){float P=aF.x,f=fract(tb/P+aF.y),w=uPart*aF.z;return smoothstep(0.,14./P,f)*smoothstep(w+20./P,w,f)*(.8+.2*sin(tb*.21+aR.y));}
vec3 voie(float a,float tb){float h=13.*(1.-exp(-a*1.9))*(.85+.3*aR.z),q=a*a;vec2 uV=uVent*(aR.y<.5?.45:1.);return vec3(uV.x*(q*11.+a*1.2)+sin(tb*.9+aR.y)*a*.55+sin(tb*.37)*q*1.5,h,uV.y*(q*11.+a*1.2)+cos(tb*.8+aR.y*2.)*a*.55+cos(tb*.31)*q*1.5);}
float place(float a){float l=9.,r=a*7.;for(int i=0;i<8;i++){float v=i<4?aL[i]:aN[i-4],k=smoothstep(float(i)-1.,float(i),r);l=min(l,mix(9.,v,k));}return l;}          // un passage étroit arrête la fumée pour de bon
void main(){float n=uTF/VIE+aR.x+aR.z,a=fract(n),tb=uTF-a*VIE,e=feu(tb);gl_Position=vec4(0.,0.,2.,1.);if(e<.002)return;float gl=1.+.35*smoothstep(130.,360.,length(aP-cameraPosition)*projectionMatrix[1][1]/2.6/M),b=abs(aR.y-uBouf.x)<.5?smoothstep(0.,1.2,tb-uBouf.y)*smoothstep(uBouf.z,uBouf.z-1.5,tb-uBouf.y):0.;
 float g=ha(floor(n)*7.3+aR.x*91.+aR.y*3.1),r=(.20+1.45*pow(a,.85))*(.85+.3*g)*gl*(1.+.6*b),li=place(a);vec3 p=voie(a,tb)*gl,d=(voie(a+.02,tb)-voie(a-.02,tb))*gl*(.5/${NB}./.04)*1.5,o=aP+(p+(vec3(ha(g*31.),ha(g*57.),ha(g*83.))-.5)*r*.5*a)*M,c=o-cameraPosition;float D=length(c),px=D/(projectionMatrix[1][1]*uPix*.5)/M,R=max(r*1.75,px*1.7);
 // allongée dans le sens du courant pour que la file reste continue ; vue dans l'axe, l'allongement s'annule et la bouffée est ronde : rien ne peut se retourner
 vec4 v=viewMatrix*vec4(o,1.);vec2 t=(viewMatrix*vec4(d,0.)).xy;float l=length(t);vec2 x=l>1e-4?t/l:vec2(0.,1.);vec2 s=vec2(R+l*(1.-.6*a),R);v.xy+=(x*position.x*s.x+vec2(-x.y,x.x)*position.y*s.y)*M;gl_Position=projectionMatrix*v;vU=vec4(position.xy,g*40.,a);vG=vec2(s.x/R,clamp(1.4-px*1.2/r,0.,1.));
 vec3 Lu=uAmbHaut*.85+uAmbBas*.15+uDirect*.22,k=mix(vec3(.95,.86,.76),uBouf.w<.5?vec3(.86,.38,.52):vec3(.36,.70,.38),b*(1.-.5*a));vec3 F=brume(vec3(0.),c,cameraPosition.y),T=brume(vec3(1.),c,cameraPosition.y)-F;
 vC=vec4(min(k*Lu,vec3(.80))*T+F+vec3(.05,.028,.012)*uNuit*exp(-a*22.),e*(.25+.12*(gl-1.)+.34*b)*smoothstep(0.,.03,a)*pow(1.-a,1.3)*(1.-.35*a)*min(1.,r*1.75/R+.2)*smoothstep(r*.5,r*1.6+.1,li)*smoothstep(1.,5.,D/M));}`,
    `varying vec4 vU,vC;varying vec2 vG;void main(){vec2 u=vU.xy;float a=vU.w,d=length(u);if(d>1.||vC.a<.002)discard;vec2 q=u*vec2(vG.x,1.);float n=bruit(vec3(q*1.25+vU.z,a*5.+vU.z)),m=bruit(vec3(q*2.9-vU.z,a*8.)),f=n*.62+m*.38;float s=1.-smoothstep(.12,1.,d+(f-.5)*.75*vG.y);          // bord fondu, mangé par le bruit, toujours nul au bord du carré
 float A=vC.a*s*s*(3.-2.*s)*smoothstep(1.,.75,d)*mix(1.,.15+1.55*smoothstep(.28,.70,f),vG.y);if(A<.002)discard;gl_FragColor=vec4(cod(vC.rgb*(.93+.14*f))*A,A);}`, { u: this.u, lum: true })), CENTRE, RAYON, 2.2, 16, 44); this.o = m.e.fumees.o[0];
  }
  qualite(n) { this.o.geometry.instanceCount = (n ? SORTIES.length : Math.floor(SORTIES.length/2))*NB; }
  // sa: season (spring, summer, autumn, winter)
  maj(dt, nuit, sa) { const u = this.u, t = u.uTF.value += dt; u.uPart.value = this.tout ?? .085-.02*sa.y+.03*sa.w+.02*nuit; const v = .35+.25*Math.sin(t*.013)+.12*Math.sin(t*.031), f = .9+.35*Math.sin(t*.021+1)+.15*Math.sin(t*.11); u.uVent.value.set(Math.cos(v)*f, Math.sin(v)*f);
    this.suiv -= dt; if (this.suiv < 0 && dt > 0) { this.suiv = 60+60*this.m.hasard(); u.uBouf.value.set(this.choix(), t, 4+2*this.m.hasard(), this.m.hasard() < .5 ? 0 : 1); } }
  // same computation as feu() in the shader
  feu(k, t) { const [P, h, z] = this.K[k], q = t/P+h, f = q-Math.floor(q), w = this.u.uPart.value*z; return lis(0, 14/P, f)*(1-lis(w, w+20/P, f)); }
  choix() { const L = []; for (let k = 1; k < SORTIES.length; k++) if (this.m.ecran(V(...SORTIES[k]).add(V(0, .015, 0)), .95) && this.feu(k, this.u.uTF.value) > .6 && this.feu(k, this.u.uTF.value+4) > .6) L.push(k); return L.length ? L[Math.floor(this.m.hasard()*L.length)] : -1; }
}
