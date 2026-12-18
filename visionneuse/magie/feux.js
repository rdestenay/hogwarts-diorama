// Le dragon : une fenêtre d'une haute tour s'allume et crépite, un dragon de feu en sort, se déploie, fait un tour du château et rentre par la même fenêtre.
// Quatre appels de dessin, absents hors événement : « corps » (surface sombre, fendue de braise, qui se déchire en flammes), « volutes » (fumée laissée derrière, souffle), « braises » (quelques points minuscules) et « lueurs » (vitre, halo sur la pierre, couleur sur l'eau). Fenêtres et trajets : trajets.js, contrôlés contre le modèle.
import { THREE, U, M } from '../commun.js';
import { V, f1, al, matiere, inst, carre, pts, RIEN } from './outils.js';
import { corpsDragon } from './silhouettes.js';
import { DRAGON } from './trajets.js';
import { LUEUR } from './vitres.js';
const T0 = 1.7, D = 20, FIN = 4.2, NP = 64, TA = .8;          // la fenêtre s'éveille, le tour, la vitre refroidit ; points du trajet ; taille (26 m d'envergure)
const VOL = `const float T0=${T0.toFixed(2)},D=${D.toFixed(1)},K2=${TA.toFixed(2)};uniform vec3 uP[${NP}],uC,uN,uW;uniform float uEv,uLon,uFl;
vec3 voie(float s){s=clamp(s,0.,.99999)*${NP-1}.;int i=int(s);float f=s-float(i);vec3 a=uP[max(i-1,0)],b=uP[i],c=uP[min(i+1,${NP-1})],d=uP[min(i+2,${NP-1})];return .5*(2.*b+(c-a)*f+(2.*a-5.*b+4.*c-d)*f*f+(3.*b-a-3.*c+d)*f*f*f);}
void repere(float s,out vec3 o,out vec3 x,out vec3 y,out vec3 d){float e=.012;o=voie(s);s=clamp(s,e,1.-e);vec3 a=voie(s-e),b=voie(s),c=voie(s+e);d=normalize(c-a);float vir=clamp(cross(normalize(b-a),normalize(c-b)).y*5.,-.85,.85);x=normalize(cross(vec3(0.,1.,0.),d));y=cross(d,x);float k=cos(vir),n=sin(vir);vec3 X=x*k+y*n;y=y*k-x*n;x=X;}
float avance(float t){float u=clamp(t/D,0.,1.);return u-.05*sin(6.2832*u);}          // il sort et rentre plus lentement qu'il ne vole
float bord(float s){return min(s,1.-s)*uLon/M;}          // mètres jusqu’à la fenêtre\n`;
// température (0 à 1) vers couleur : charbon, rouge sombre, orangé, jaune pâle ; jamais au-delà de 1,3
const BRAISE = `vec3 braise(float h){return mix(mix(vec3(.012,.008,.007),vec3(.34,.045,.010),smoothstep(.10,.42,h)),mix(vec3(.98,.27,.045),vec3(1.28,.74,.26),smoothstep(.72,1.,h)),smoothstep(.38,.76,h));}\n`;
const X = new THREE.Vector3();
export class Feux {
  constructor(magie) {
    this.m = magie; this.u = { uEv: f1(-1e3), uP: f1(Array.from({ length: NP }, () => V(0, 0, 0))), uC: f1(V(0, 0, 0)), uN: f1(V(0, 0, 1)), uW: f1(V(1, 0, 0)), uLon: f1(1), uFl: f1(.2) }; this.der = -1; this.L = DRAGON.map(d => ({ c: V(...d.c).multiplyScalar(1/2930), n: V(...d.n), l: d.l, h: d.h, p: Array.from({ length: NP }, (_, i) => V(d.p[3*i], d.p[3*i+1], d.p[3*i+2]).multiplyScalar(1/2930)) }));
    this.u.uT2 = f1(new THREE.Vector2(1, 3)); this.o = this.volutes(); const c = V(0, 0, 0); magie.pose('feux', this.corps(), c, 3, 8, 30, 47); magie.pose('feux', this.o, c, 3, 8, 30, 48); magie.pose('feux', this.braises(), c, 3, 8, 30, 49); magie.pose('feux', this.lueurs(), c, 3, 8, 30, 41);
  }
  corps() {
    const g = inst(corpsDragon(), { aI: [1, [0]] }); return new THREE.Mesh(g, matiere(VOL + `attribute vec3 aK;varying vec3 vP,vK,vR;varying vec2 vS;void main(){float t=uMT-uEv-T0;if(t<0.||t>D){gl_Position=vec4(0.,0.,2.,1.);return;}float s0=avance(t);vec3 o,x,y,d,p=position;vP=p+vec3(0.,0.,aK.y*aK.x);vK=aK;bool ai=aK.x>.5&&aK.x<2.5;
 float b0=bord(s0),ouv=smoothstep(3.,20.,b0),ta=mix(.16,1.,smoothstep(-1.,15.,b0)),ph=t*3.7+.5*sin(t*.9),am=.55+.45*smoothstep(-.5,.6,sin(t*.8+1.));          // battements lourds, coupés de planés
 if(ai){float s=sign(p.x),r=max(0.,abs(p.x)-.7),a=sin(ph)*.50*am+.16,b=sin(ph-1.05)*.55*am+.02,r1=min(r,7.),r2=r-r1;p.z-=.35*am*max(0.,-cos(ph-.6))*r*.12*max(0.,aK.y);vec3 w=vec3(s*(.7+cos(a)*r1+cos(b)*r2),p.y+sin(a)*r1+sin(b)*r2,p.z),f=vec3(s*(1.05+.06*r),p.y+.5-.10*r,p.z*.35-r*.42);p=mix(f,w,ouv);}
 float fl=max(0.,aK.x>2.5?aK.y:aK.y-.8);p+=vec3(sin(uMT*7.+position.x*1.3+position.z*1.7)*.35,sin(uMT*6.+position.x*.9-position.z)*.45,-abs(sin(uMT*3.7+position.x*2.1))*1.4)*fl;          // les franges ondulent vers l'arrière
 p.y-=sin(ph)*.45*am*ouv;p.x+=sin(t*1.9+position.z*.36)*smoothstep(-2.,-12.,position.z)*(ai?0.:1.2)*ouv;
 float s=ai?s0:s0+p.z*ta*K2*M/uLon;repere(s,o,x,y,d);vec3 P=o+(x*p.x+y*p.y+d*(ai?p.z:0.))*ta*K2*M;vS=vec2(dot(P-uC,uN)/M,bord(s0));vR=P-cameraPosition;gl_Position=ecran(P);}`,
      BRAISE + `uniform float uMT;varying vec3 vP,vK,vR;varying vec2 vS;void main(){if(vS.x<0.&&vS.y<16.)discard;vec3 n=normalize(cross(dFdx(vR),dFdy(vR))),v=normalize(vR);float f=abs(dot(n,v)),pl=length(vR)*293.;
 vec3 q=vP*vec3(.75,.75,.55)+vec3(0.,0.,uMT*3.1);float a=bruit(q),b=bruit(q*2.6+vec3(0.,uMT*1.3,uMT*2.)),e=vK.y,h,A=1.,m=a*.62+b*.38;
 if(vK.x<.5||vK.x>1.5&&vK.x<2.5){          // corps et os : charbon fendu de braise, plus chaud sur les bords
  float pr=clamp(1.5-fwidth(vP.z)*4.,0.,1.),c1=abs(bruit(vP*vec3(1.25,1.25,.85)+vec3(b*.35,0.,uMT*.12))-.5),cr=mix(.10,smoothstep(.034,.0,c1),pr)*smoothstep(.40,.66,a)*smoothstep(-.75,.75,vP.y);h=.05+.20*vK.z*m+cr*(.26+.22*b)+.16*pow(1.-f,3.)*(.4+m);}
 else if(vK.x<1.5){          // membranes : voile sombre et rougeoyant, plus chaud vers le bord, qui se déchire
  h=.05+.30*m*m*1.6*(1.-.5*vK.z)+.50*smoothstep(.62,1.10,e+(m-.5)*.45);float tr=smoothstep(.72,1.26,e);A=(.80+.2*smoothstep(.3,.0,e))*smoothstep(tr*.74-.10,tr*.74+.24,m+.06)*smoothstep(1.26,1.02,e);h-=.35*smoothstep(1.0,1.26,e)*(1.-m);}
 else{h=.80-.42*e+.3*(m-.5);A=smoothstep(e*.60-.05,e*.60+.30,m)*smoothstep(1.3,.8,e)*.8;}
 if(A<.02)discard;vec3 c=braise(clamp(h,0.,1.));
 if(vK.x<.5||vK.x>1.5&&vK.x<2.5){float ec=bruit(vP*vec3(6.,6.,3.4))*.6+bruit(vP*vec3(13.,13.,8.))*.4;ec=mix(.5,ec,clamp(1.6-fwidth(vP.z)*9.,0.,1.));c=mix(c*(.25+1.5*ec*ec),c,smoothstep(.22,.40,h))+vec3(.30,.085,.018)*pow(1.-f,2.)*(.15+.9*ec)*.55;}          // écailles de charbon ; les flancs reçoivent la lueur des ailes
 gl_FragColor=vec4(cod(c)*A,A);}`, { u: this.u, ecrit: true }));
  }
  volutes() {          // quads tournés vers la caméra ; aV = (rôle, hasards) : 0 fumée laissée derrière, 1 souffle
    const L = []; for (let i = 0; i < 150; i++) L.push(i%3 ? 0 : 1, al(), al(), al()); return new THREE.Mesh(inst(carre(), { aV: [4, L] }), matiere(VOL + `attribute vec4 aV;varying vec2 vU;varying vec3 vQ;varying vec2 vG;void main(){float T=uMT-uEv-T0;vec4 H=vec4(0.,0.,2.,1.);vec3 h=aV.yzw,o,x,y,d,P,ax;float r,al,q;vU=position.xy;
 if(aV.x<.5){float vie=3.4,l=fract(h.x+uMT/vie)*vie,te=T-l;if(te<1.2||te>D-1.5){gl_Position=H;return;}q=l/vie;repere(avance(te)-(h.y*9.+1.)*K2*M/uLon,o,x,y,d);float la=h.z*2.-1.;P=o+(x*la*abs(la)*9.+y*(h.y-.3)*1.4+vec3(0.,2.6*q,0.)+vec3(sin(h.x*50.),0.,cos(h.x*50.))*q*2.2)*K2*M;r=(1.0+3.6*q)*K2;al=smoothstep(0.,.08,q)*pow(1.-q,1.6);ax=vec3(0.);}
 else{float vie=1.05,l=fract(h.x+uMT/vie)*vie,te=T-l,tf=uFl*D;if(te<tf||te>tf+1.8){gl_Position=H;return;}q=l/vie;repere(avance(te)+8.1*K2*M/uLon,o,x,y,d);vec3 di=normalize(d-vec3(0.,.16,0.)+(x*(h.y-.5)+y*(h.z-.5))*.22);P=o+d*uLon*l/D*.9+(y*1.9+di*l*19.*(1.-.35*q)+vec3(0.,2.2*q*q,0.))*K2*M;r=(.5+2.7*q)*K2;al=smoothstep(0.,.06,q)*(1.-q)*smoothstep(0.,.4,te-tf)*smoothstep(1.8,1.2,te-tf);ax=di;}
 if(al<.01){gl_Position=H;return;}vQ=vec3(aV.x,q,h.x*31.);vec4 v=viewMatrix*vec4(P,1.);vec2 e=aV.x>.5?normalize((viewMatrix*vec4(ax,0.)).xy+vec2(1e-4,0.)):vec2(cos(h.y*6.3),sin(h.y*6.3));v.xy+=(e*position.x*(aV.x>.5?1.7:1.)+vec2(-e.y,e.x)*position.y)*r*M;vG=vec2(al,1.);gl_Position=projectionMatrix*v;}`,
      BRAISE + `uniform float uMT;uniform vec3 uAmbHaut;varying vec2 vU,vG;varying vec3 vQ;void main(){float d=dot(vU,vU);if(d>1.)discard;float q=vQ.y,a=bruit(vec3(vU*1.5,vQ.z+q*1.6)),b=bruit(vec3(vU*3.9+7.,vQ.z-q*2.6)),m=a*.62+b*.38,A=(1.-d)*vG.x*smoothstep(.22+.28*q,.62,m+.18*(1.-d));
 if(vQ.x<.5){vec3 c=uAmbHaut*.35+vec3(.020,.016,.015)+braise(.55)*.6*smoothstep(.10,.0,q)*m;A*=.34;gl_FragColor=vec4(cod(c)*A,A);}else{float h=clamp(1.02-.85*q+.45*(m-.5)-.25*d,0.,1.);A*=.75;gl_FragColor=vec4(cod(braise(h))*A,A);}if(gl_FragColor.a<.003)discard;}`, { u: this.u }));
  }
  braises() {          // aE = (rôle, retard, hasards) : 0 braise tombée du dragon, 1 étincelle de la fenêtre
    const P = [], E = []; for (let i = 0; i < 52; i++) { P.push(al(), al(), al()); E.push(i%2, al(), al()); } return new THREE.Points(pts({ position: [3, P], aE: [3, E] }), matiere('uniform vec2 uT2;' + VOL + `attribute vec3 aE;varying vec3 vC;void main(){float T=uMT-uEv,t0=T-T0,q;vec3 R=position,P;
 if(aE.x>.5){float de=aE.z<.72?.3+(1.-R.x*R.x)*1.5:T0+D-.2+R.x*.5,a=T-de,vie=.9+.7*R.y;if(a<0.||a>vie)` + RIEN + `q=a/vie;P=uC+(uN*(.3+(1.+2.*aE.y)*a)+uW*((R.z-.5)*uT2.x+(R.x-.5)*1.6*a)+vec3(0.,(R.y-.5)*uT2.y+.6*a-3.2*a*a,0.))*M;}
 else{float vie=1.5+R.y,l=fract(aE.y+uMT/vie)*vie,te=t0-l;if(te<.6||te>D-1.)` + RIEN + `q=l/vie;vec3 o,x,y,d;repere(avance(te)-R.x*8.*K2*M/uLon,o,x,y,d);float la=R.z*2.-1.;P=o+(x*la*11.+vec3(sin(aE.z*40.+l*2.),-1.1*l*l,cos(aE.z*40.+l*1.7))*l*.9)*K2*M;}
 vC=mix(vec3(1.25,.62,.20),vec3(.75,.12,.03),q)*(1.-q)*(.6+.4*sin(uMT*9.+R.x*60.));pastille(P,.045,.12,1.3);}`, `varying vec3 vC;void main(){gl_FragColor=lueur(vC*grain());}`, { u: this.u, point: true }));
  }
  lueurs() {          // 0 : la vitre ; 1 : lumière sur la pierre autour ; 2 : couleur du dragon sur l'eau
    return new THREE.Mesh(inst(carre(), { aI: [1, [0, 1, 2]] }), matiere('uniform vec2 uT2;' + VOL + `attribute float aI;varying vec2 vU;varying vec3 vC,vW;varying float vI;void main(){float T=uMT-uEv,t=T-T0;vU=position.xy;vI=aI;vW=vec3(0.);vec3 P;
 if(aI<1.5){float a=smoothstep(0.,1.5,T)*(.55+.45*step(.35,fract(sin(floor(T*13.)*7.1)*91.7))),f=exp(-max(0.,t)*2.2),r=max(0.,t-D+.5),q=T<T0?a*a:f*1.6+.10*step(0.,D-t)+(r>0.?1.7*smoothstep(0.,.35,r)*exp(-max(0.,r-.4)*1.15):0.);q*=smoothstep(T0+D+${FIN.toFixed(1)},T0+D+${(FIN-1.5).toFixed(1)},T);
  vC=mix(vec3(1.5,.80,.26),vec3(1.5,.62,.16),f*step(0.,t))*q;vec2 g=aI<.5?uT2*.5:vec2(5.5,6.5);P=uC+(uN*(aI<.5?.12:.55)+uW*position.x*g.x+vec3(0.,position.y*g.y,0.))*M;}
 else{vec3 o=voie(avance(max(t,0.)));float f=step(0.,t-uFl*D)*step(t-uFl*D,2.6);vC=vec3(1.0,.36,.085)*(.55+.9*f)*smoothstep(0.,1.5,t)*smoothstep(D,D-1.5,t);float h=max(o.y-YL,0.)/M;vC*=exp(-h/260.);P=vec3(o.x,YL+.00002,o.z)+vec3(position.x,0.,position.y)*(95.+h*.5)*M;vW=P*293.;P=cameraPosition+(P-cameraPosition)*.9992;}
 gl_Position=ecran(P);if(max(vC.r,vC.g)<.01)gl_Position=vec4(0.,0.,2.,1.);}`,
      `uniform float uMT;varying vec2 vU;varying vec3 vC,vW;varying float vI;void main(){float d=dot(vU,vU);if(vI<.5){float a=smoothstep(1.,.75,abs(vU.x))*smoothstep(1.,.9,vU.y+.9*vU.x*vU.x*step(0.,vU.y)*.5)*smoothstep(-1.,-.95,vU.y);float p=1.-.5*smoothstep(.12,.03,abs(vU.x))-.4*smoothstep(.06,.015,abs(fract(vU.y*2.5)-.5)*.4);gl_FragColor=lueur(vC*a*p*(.8+.35*bruit(vec3(vU*3.,uMT*4.))));return;}
 if(d>1.)discard;if(vI<1.5){gl_FragColor=lueur(vC*pow(1.-d,3.)*.22);return;}float m=clamp(1.2-fwidth(vW.z)*.5,0.,1.),b=mix(.5,bruit(vec3(vW.xz*.35,uMT*.7))*.6+bruit(vec3(vW.xz*.9,uMT))*.4,m);gl_FragColor=lueur(vC*(1.-d)*(1.-d)*smoothstep(.25,.8,b)*.16);}`, { u: this.u }));
  }
  qualite(n) { this.o.geometry.instanceCount = n ? 150 : 70; }
  get points() { return this.o.geometry.instanceCount; }
  ou(s, o = X) { const p = this.u.uP.value, k = Math.min(.9999, Math.max(0, s))*(NP-1), i = Math.floor(k); return o.lerpVectors(p[i], p[i+1], k-i); }
  // fenêtre à montrer : la plus visible de celles qui regardent la caméra ; vu(p) : le point est-il à l'écran et dégagé
  lieu(cam, vu) { let m = null; for (const [i, f] of this.L.entries()) { const v = X.copy(cam.position).sub(f.c), d = v.length(), q = v.normalize().dot(f.n), p = f.c.clone().addScaledVector(f.n, 3*M); if (q < .12 || !vu(p)) continue; let n = 0; for (let k = 4; k < NP-3; k += 5) if (vu(f.p[k])) n++; const s = q+n*.12-(i === this.der ? .35 : 0)-Math.max(0, d-1.6); if (n >= 3 && d < 3.2 && (!m || s > m.s)) m = { i, s, n }; } return m; }
  lance(t, i, vu) {
    const u = this.u, f = this.L[i]; this.der = i; f.p.forEach((p, k) => u.uP.value[k].copy(p)); u.uC.value.copy(f.c); u.uN.value.copy(f.n); u.uW.value.set(f.n.z, 0, -f.n.x); u.uT2.value.set(f.l, f.h); let L = 0; for (let k = 1; k < NP; k++) L += f.p[k].distanceTo(f.p[k-1]); u.uLon.value = L; u.uEv.value = t;
    let m = null; for (let s = .10; s < .84; s += .03) { let n = 0; for (const e of [0, .03, .06, .09]) if (vu(this.ou(s+e))) n++; n += .3*Math.abs(s-.45) < .1 ? .2 : 0; if (!m || n > m[0]+(s > .12 ? .01 : 0)) m = [n, s]; } u.uFl.value = m[1]; return T0+D+FIN;
  }
  // lumière que le dragon jette sur les murs (voir LUEUR dans vitres.js)
  eclaire(t, nuit) { const T = t-this.u.uEv.value, a = T-T0; if (a < -T0 || a > D+FIN) { LUEUR.c.value.setScalar(0); return; } if (a < 0 || a > D) { const q = a < 0 ? T/T0 : Math.exp(-(a-D)*1.2); LUEUR.p.value.copy(this.u.uC.value).addScaledVector(this.u.uN.value, 2*M); LUEUR.c.value.set(1.6, .8, .25).multiplyScalar(.10*q*nuit); return; } const u = a/D, s = u-.05*Math.sin(6.2832*u), f = a > this.u.uFl.value*D && a < this.u.uFl.value*D+2.4 ? 1 : 0; this.ou(s, LUEUR.p.value); LUEUR.c.value.set(1.35, .50, .13).multiplyScalar((.40+.6*f)*nuit); }
}
