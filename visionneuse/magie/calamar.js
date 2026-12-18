// Le calamar géant du lac, toujours là, au repos : la tête et le manteau dépassent en permanence, les yeux au-dessus de l'eau, trois bras levés et deux couchés ondulent très lentement. Deux appels de dessin : « calamar » (bras, tête, opaques) et « calamar_eau » (masse sombre, anneaux, reflets).
// Tout se calcule dans les shaders à partir du temps ; rien n'est dessiné hors du cadre.
import { THREE, M, Y_LAC, U } from '../commun.js';
import { V, f1, al, en, matiere } from './outils.js';
import * as TER from '../terrain.js';
const GEL = TER.uGel ?? { value: 0 };          // lac gelé l'hiver (terrain.js) : le calamar s'enfonce pendant que l'eau gèle, et n'est plus dessiné l'hiver
const LT = 16, NA = 30, NC = 8, NB = 5;          // longueur hors de l'eau (m), anneaux et côtés d'un tentacule
// position d'un point d'un tentacule : on intègre la direction le long de la courbe. i : numéro, u : 0 base, 1 pointe
const COURBE = `uniform float uK,uFace,uGel;uniform vec3 uO;
const float LT=${LT}.;
vec2 base(float i){return (i<.5?vec2(-4.7,1.2):i<1.5?vec2(5.3,.7):i<2.5?vec2(3.5,-3.3):i<3.5?vec2(-7.8,-1.8):vec2(-2.9,-3.4));}
// au repos : chaque bras garde sa hauteur et respire ; deux sont couchés sur l'eau ; périodes de 14 à 30 s, jamais ensemble
float leve(float i){return .70+.20*ha(i*1.9+3.)+.045*sin(uMT*.27+i*1.7);}
float claque(float i){return i>1.5&&i<2.5||i>3.5?.93+.05*sin(uMT*.23+i):0.;}
float monte(){return .12*sin(uMT*.33)+.05*sin(uMT*.71+1.)-11.*smoothstep(0.,.9,uGel);}          // il s'enfonce quand le lac gèle          // quelque chose de lourd qui flotte, en mètres
void tentacule(float i,float u,out vec3 p,out vec3 T,out vec3 N){float t=uMT,e=leve(i),h1=ha(i*3.7+1.),h3=ha(i*5.1+2.),w=t*.17+i*2.3,cl=claque(i);vec2 b=base(i);float a0=atan(b.y,b.x)+(h1-.5)*1.5,L=LT*(.64+.36*h3);p=vec3(b.x,-1.1-(1.-e)*L*.86,b.y);float ds=u/14.;T=vec3(0.,1.,0.);N=vec3(1.,0.,0.);float en=.5+.5*sin(w*.75+i*1.3);
 for(int k=0;k<14;k++){float q=(float(k)+.5)*ds,az=a0+(.55*sin(w-q*2.4)+.28*sin(w*1.7+q*4.))*q*1.7;
  float th=1.52-(.25+.55*h3)*q+.24*sin(w*1.25-q*3.6)*q-(1.1+5.4*en*(.35+.65*h1))*pow(q,2.7);          // il s'enroule par la pointe et se déroule
  th=mix(th,1.35*(1.-smoothstep(0.,.30,q))-.06+.10*sin(q*9.+w*2.)*q,cl);th-=(1.-e)*2.4*q;float c=cos(th),s=sin(th);vec3 h=vec3(cos(az),0.,sin(az));T=h*c+vec3(0.,s,0.);N=normalize(-h*s+vec3(0.,c,0.));p+=T*ds*L;}
 p.y=mix(p.y,max(p.y,-.22),cl*e);}
float rayon(float i,float u){float g=.80+.30*ha(i*2.9+4.);return g*(.95*pow(max(0.,1.-u),1.18)+.018)*(1.+.13*sin(u*13.+i*4.)+.08*sin(u*29.+i*9.)+.35*exp(-u*9.));}          // épaisseur irrégulière, pointe effilée
vec3 versMonde(vec3 p){float c=cos(uFace),s=sin(uFace);return uO+vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)*uK*M;}vec3 tourneM(vec3 p){float c=cos(uFace),s=sin(uFace);return vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z);}`;
const PEAU = `vec3 peau(vec3 q,float dessous){float b=bruit(q*.9)*.6+bruit(q*2.7)*.4,v=1.-abs(bruit(q*1.7+4.)*2.-1.);vec3 c=mix(vec3(.0075,.0052,.0075),vec3(.040,.023,.031),smoothstep(.30,.78,b));c=mix(c,c*1.35,smoothstep(.80,1.,v)*.5);c*=.75+.5*bruit(q*9.);return mix(c,vec3(.085,.062,.062),dessous);}`;          // presque noire, brun-violet, marbrée
export class Calamar {
  constructor(magie) {
    this.m = magie; this.u = { uGel: GEL, uK: f1(1), uFace: f1(0), uO: f1(V(0, Y_LAC, 0)), uN: f1(6) }; this.geo(); const c = V(0, 0, 0); magie.pose('calamar', this.o, c, 3, 5, 30, 14); magie.pose('calamarEau', this.oe, c, 3, 5, 30, 40);
  }
  geo() {          // aK = (sorte, numéro, 0) ; sorte 0 tentacule (position = angle, u), 1 manteau, 2 lanterne | eau : 3 surface, 4 reflet, 5 goutte, 6 halo
    const P = [], K = [], I = [], s = (p, k) => { P.push(...p); K.push(...k); return P.length/3-1; }, grille = (n, m, f, boucle) => { const b = P.length/3; for (let a = 0; a <= n; a++) for (let i = 0; i < m; i++) f(a/n, i/(boucle ? m : m-1)); for (let a = 0; a < n; a++) for (let i = 0; i+(boucle ? 0 : 1) < m; i++) { const j = (i+1)%m, A = b+a*m; I.push(A+i, A+m+i, A+j, A+j, A+m+i, A+m+j); } }, fin = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 3)); g.setIndex(I.slice()); P.length = K.length = I.length = 0; return g; };
    for (let i = 0; i < NB; i++) grille(NA, NC, (a, b) => s([b*6.28318, a, 0], [0, i, 0]), true); this.nT = NA*NC*6; const PR = [[-2.6, 1.7], [-1.2, 1.95], [-.2, 1.95], [.5, 2.02], [1.05, 2.0], [1.6, 1.78], [2.05, 1.62], [2.5, 1.86], [3.3, 2.12], [4.4, 2.08], [5.6, 1.70], [6.6, 1.16], [7.3, .66], [7.75, .26], [7.9, .02]], prof = a => { const u = a*(PR.length-1), i = Math.min(PR.length-2, Math.floor(u)), f = u-i, A = PR[Math.max(0, i-1)], B = PR[i], C = PR[i+1], E = PR[Math.min(PR.length-1, i+2)]; return [0, 1].map(k => .5*(2*B[k]+(C[k]-A[k])*f+(2*A[k]-5*B[k]+4*C[k]-E[k])*f*f+(3*B[k]-A[k]-3*C[k]+E[k])*f*f*f)); };
    grille(32, 28, (a, b) => { const [y, q] = prof(a), [y0, q0] = prof(Math.max(0, a-.01)), [y1, q1] = prof(Math.min(1, a+.01)); s([b*6.28318, y, q], [1, (q1-q0)/Math.max(.01, y1-y0), 0]); }, true);          // manteau dressé, collerette, tête
    for (const c of [-1, 1]) for (const d of [-1, 1]) grille(6, 5, (a, b) => { const y = 4.7+2.9*a, l = 1.75*Math.sin(Math.PI*Math.min(1, a*.96+.04)**.8)*b; s([c*(prof(.72+.2*a)[1]*.55+l), y-.5*b*b, .10*d*(1-b)], [2, d, b]); });          // nageoires
    const g = fin(); grille(15, 30, (a, b) => s([a**1.25, b*6.28318, 0], [3, 0, 0]), true); this.eau0 = I.length; for (let i = 0; i < NB; i++) grille(18, 5, (a, b) => s([b*6.28318, a, 0], [4, i, 0]), true); const ge = fin();
    this.o = new THREE.Mesh(g, matiere(COURBE + `uniform float uN;attribute vec3 aK;varying vec3 vN3,vR,vQ,vD;varying vec4 vK;void main(){vec3 p,T,N,n;vK=vec4(aK.x,position.x,position.y,aK.y);vQ=vec3(0.);vD=vec3(0.);
 if(aK.x<.5){tentacule(aK.y,position.y,p,T,N);p.y-=11.*smoothstep(0.,.9,uGel);vec3 B=cross(T,N);float r=rayon(aK.y,position.y),a=position.x,tw=a+.22*sin(uMT*.31+aK.y*2.+position.y*4.5);n=N*cos(tw)+B*sin(tw);p+=n*r;vQ=vec3(cos(a)*.8,position.y*LT*.9,sin(a)*.8+aK.y*7.);if(aK.y>uN-.5)p=vec3(0.,-60.,0.);}
 else{float m=monte();if(aK.x<1.5){float w=position.x,y=position.y,c=cos(w),s_=sin(w),r=position.z*(1.+.016*sin(uMT*.43+y*.5)*smoothstep(1.8,3.5,y));vD=vec3(atan(s_,c)*r,y,c);float ox=abs(vD.x)-1.42,oy=y-1.0;r+=.30*exp(-(ox*ox+oy*oy)/.42)*step(0.,c);p=vec3(s_*r,y,-c*r);n=normalize(vec3(s_,-aK.y,-c));vQ=vec3(s_*2.,y,c*2.)*.8+30.;}
  else{p=position;p.z+=.16*aK.z*sin(uMT*.5+p.y*1.3+sign(p.x));n=normalize(vec3(.15*sign(p.x),.1,-aK.y));n.z=abs(n.z)*-aK.y;vD=vec3(9.,p.y,-1.);vQ=p*.8+50.;}
  float h=max(0.,p.y);p.z+=.035*h*h;p.x+=.05*h*sin(uMT*.21)+.10*sin(h*.5);p.y+=m;p.z+=.8;}          // il penche un peu en arrière, et balance à peine
 vN3=tourneM(n);vec3 W=versMonde(p);vR=W-cameraPosition;gl_Position=W.y<YL-.03?vec4(0.,0.,2.,1.):ecran(W);}`,
      PEAU + `uniform float uMT;varying vec3 vN3,vR,vQ,vD;varying vec4 vK;void main(){vec3 n=normalize(vN3),v=normalize(vR);if(vK.x>1.5&&dot(n,v)>0.)n=-n;vec3 c;float W_=vK.z,dos=smoothstep(.06,.30,dot(n,v));
 float oeil=0.;if(vK.x<.5){float a=vK.y,de=smoothstep(.25,.85,-cos(a));c=peau(vQ,de*.9);float L=-log(1.06-W_)*19.,dx=(abs(a-3.14159)-.30)*2.1,dy=(fract(L)-.5),d=length(vec2(dx,dy));float net=clamp(1.4-fwidth(L)*2.2,0.,1.)*step(.08,W_)*step(W_,.97);if(abs(a-3.14159)<.62){float k=smoothstep(.36,.29,d);c=mix(c,vec3(.098,.074,.072)*(.6+.5*h2(vec2(floor(L),a>3.14159?1.:0.))),k*net);c=mix(c,vec3(.018,.011,.013),smoothstep(.20,.12,d)*net);n=normalize(n+vec3(0.,dy,0.)*k*net*.8);}}
 else{c=peau(vQ,0.)*mix(1.25,.8,smoothstep(1.,7.,vD.y));c=mix(c,c*1.7,smoothstep(.55,.95,bruit(vec3(vD.x*1.1,vD.y*.55,3.)))*.5);c*=1.-.45*exp(-pow((vD.y-2.05)/.16,2.));
  if(vD.z>0.){vec2 q=vec2(abs(vD.x)-1.42,vD.y-1.0);float d=length(q),pa=smoothstep(.86,.66,d);float bat=smoothstep(.985,.999,sin(uMT*.37+1.))+.22+.10*sin(uMT*.23),pau=smoothstep(-.03,.03,.60-q.y-1.25*bat);c=mix(c,vec3(.014,.010,.012),pa);float ir=smoothstep(.60,.55,d)*pau;vec3 ic=mix(vec3(.125,.078,.028),vec3(.040,.025,.013),smoothstep(.15,.56,d))*(.65+.7*bruit(vec3(atan(q.y,q.x)*4.,d*5.,1.)));ic=mix(ic,vec3(.002),smoothstep(.05,.0,abs(q.y+.04*cos(q.x*7.))-.12)*step(abs(q.x),.42));c=mix(mix(c,peau(vQ+9.,.3),smoothstep(.62,.57,d)*(1.-pau)),ic,ir);oeil=ir;}}          // paupières lourdes, un clignement de temps en temps
 vec3 L=mix(uAmbBas,uAmbHaut,n.y*.5+.5)+uDirect*(max(dot(n,uAstre),0.)+.10*max(.4+dot(n,uAstre),0.));vec3 o=c*L*.8;
 // peau mouillée : reflets nets et brisés du ciel et de l'astre ; la nuit, c'est la lune seule qui le dessine
 float nv=max(dot(-v,n),0.),b1=bruit(vQ*3.1),b2=bruit(vQ*8.3+5.),b3=bruit(vQ*3.1+19.);vec3 nb=normalize(n+(vec3(b1,b2,b3)-.5)*mix(.42,.05,oeil)),H=normalize(uAstre-v);float F=mix(.035,.06,oeil)+.96*pow(1.-max(dot(-v,nb),0.),5.),sp=max(dot(nb,H),0.);
 o+=cielBas(normalize(reflect(v,nb)+vec3(0.,.10,0.)))*F*mix(.16,.50,uNuit);o+=uDirect*(pow(sp,60.)*mix(.045,.9,uNuit)+pow(sp,14.)*mix(.022,.13,uNuit))*(1.-.8*uCouvert);o+=oeil*smoothstep(.10,.05,length(vec2(abs(vD.x)-1.52,vD.y-1.13)))*(uAmbHaut*.9+uDirect*.5);o+=uHorizon*.10*pow(1.-nv,3.)*uNuit*(.5+.5*n.y);o*=(1.-.93*dos)*mix(1.,.45,smoothstep(1.,2.4,length(vR)));
 gl_FragColor=vec4(cod(brume(o,vR,cameraPosition.y)),1.);}`, { u: this.u, opaque: true, fciel: true }));
    this.oe = new THREE.Mesh(ge, matiere(COURBE + `uniform float uN;attribute vec3 aK;varying vec4 vK;varying vec3 vW,vP;varying float vA;
void main(){vec3 c=cameraPosition;vA=1.;vW=vec3(0.);vP=vec3(0.);vK=vec4(aK.x,position.xy,aK.y);
 if(aK.x<3.5){float r=position.x*30.,a=position.y;vec3 p=vec3(cos(a)*r,0.,sin(a)*r);vW=p;p=versMonde(p);vP=p-c;gl_Position=ecran(c+(p-c)*.9988);}
 else{if(aK.y>uN-.5){gl_Position=vec4(0.,0.,2.,1.);return;}vec3 p,T,N;tentacule(aK.y,position.y,p,T,N);vec3 B=cross(T,N);p+=(N*cos(position.x)+B*sin(position.x))*rayon(aK.y,position.y)*1.1;vW=p;p.y=max(p.y,0.);float w=p.y;p.x+=(sin(uMT*.9+w*1.7)*.22+sin(uMT*.6+w*.8)*.16)*min(1.,w*.4);vec3 W=versMonde(p);vP=W-c;W=miroir(W);gl_Position=ecran(c+(W-c)*.9978);}}`,
      'uniform float uMT,uN;float ha(float x){return fract(sin(x*12.9898)*43758.5453);}' + COURBE.slice(0, COURBE.indexOf('void tentacule')) + `varying vec4 vK;varying vec3 vW,vP;varying float vA;
void main(){vec3 v=normalize(vP);float t=uMT;vec3 bl=uAmbHaut*.85+uDirect*(.35+.5*max(uAstre.y,0.));
 if(vK.x<3.5){vec2 p=vW.xz;float r=length(p);
  float F=0.,hx=0.,hz=0.;vec2 G=vec2(0.);float ri=bruit(vec3(p*1.5,uMT*.7))*.6+bruit(vec3(p*3.7,uMT*1.1))*.4;
  for(int i=0;i<5;i++){if(float(i)>uN-.5)break;vec2 d=p-base(float(i));float l=length(d),e=leve(float(i)),mo=.10,vi=.55;F+=vi*.30*smoothstep(1.3,.2,abs(l-1.2-.15*sin(uMT*.5+float(i))));float k=uMT*.13+float(i)*.31,f=fract(k),ro=1.2+f*7.5;F+=vi*(.30+.70*mo)*.7*smoothstep(.8+1.1*f,.0,abs(l-ro))*(1.-f)*(1.-f)*smoothstep(.30,.62,ri+.10);float q=sin(l*1.1-uMT*1.1)*exp(-l*.15)*vi*(.35+.65*mo);G+=d/max(l,.1)*q*.14;F+=mo*smoothstep(2.6,.4,l)*.4*smoothstep(.25,.6,ri);}
  vec2 d=p-vec2(0.,.8);float l=length(d);F+=.35*smoothstep(1.2,.1,abs(l-2.3-.12*sin(uMT*.25)))*smoothstep(.2,.6,ri+.1);G+=d/max(l,.1)*sin(l*.9-uMT*.6)*exp(-l*.13)*.16;for(int k=0;k<2;k++){float f=fract(uMT*.035+float(k)/2.);F+=.24*smoothstep(1.1,.0,abs(l-2.4-f*10.))*(1.-f)*smoothstep(0.,.1,f)*smoothstep(.34,.62,ri+.06);}          // petits ronds qui s'éloignent
  float ve=1.;
  float bo=smoothstep(30.,14.,r);F=clamp(F,0.,1.)*bo*ve*(.45+.75*smoothstep(.25,.7,ri));vec3 N=normalize(vec3(G.x,1.,G.y));float fr=.02+.98*pow(1.-max(dot(-v,N),0.),5.);float as=clamp(length(G)*7.,0.,.85)*bo*ve;vec3 sk=mix(uAmbHaut*vec3(.018,.045,.05),cielBas(reflect(v,N)*vec3(1.,1.,1.)+vec3(0.,.05,0.)),fr);F=min(F*.34,.34);
  // masse sombre sous la surface
  vec2 ma=p-vec2(0.,.6);ma+=vec2(bruit(vec3(p*.22,uMT*.15)),bruit(vec3(p*.22+7.,uMT*.15)))*3.-1.5;float o6=.84+.16*sin(atan(ma.y,ma.x)*6.+uMT*.3),lo=length(ma*vec2(.8,1.15))/(7.5*o6),so=smoothstep(1.15,.25,lo)*.80*smoothstep(.015,.22,-v.y+.03);
  float ge=smoothstep(0.,.6,uGel);F*=1.-ge;as*=1.-ge;so*=1.-ge;float A=max(as,F)+min(as,F)*(1.-max(as,F));so*=dot(brume(vec3(1.),vP,cameraPosition.y)-brume(vec3(0.),vP,cameraPosition.y),vec3(.333));vec3 co=brume(mix(sk*(1.-.75*so),bl*(1.-.35*so),F/max(A,.001)),vP,cameraPosition.y)*A+uAmbHaut*vec3(.004,.006,.007)*so*(1.-A);float A2=A+so*(1.-A);co/=max(A2,.001);A=A2;
  gl_FragColor=vec4(cod(co)*A,A);if(A<.004)discard;return;}
 if(vK.x<4.5){if(vW.y<-.05||!gl_FrontFacing)discard;float fr=pow(1.-max(-v.y,0.),4.);float on=bruit(vec3(vW.x*.9,vW.y*2.6-uMT*1.2,uMT*.5+vK.w))*.6+bruit(vec3(vW.x*.5,vW.y*6.-uMT*1.9,uMT*.7+vK.w))*.4;float a=mix(.18,.72,fr)*smoothstep(.26,.50,on+.06)*smoothstep(0.,.55,1.02-vK.z)*(1.-smoothstep(0.,.5,uGel));float ro=cos(vK.y);vec3 c=mix(vec3(.020,.013,.017),vec3(.075,.056,.054),smoothstep(-.2,-.9,ro))*(.75+.5*bruit(vec3(vK.z*22.,vK.y*1.5,vK.w)))*(uAmbHaut*.55+uDirect*.14)+uHorizon*.10*uNuit;gl_FragColor=vec4(cod(brume(c,vP,cameraPosition.y))*a,a);return;}
}`, { u: this.u, fciel: true }));
  }
  qualite(n) { this.u.uN.value = n ? 5 : 3; }
  // lieu : [x, z], grandeur et orientation fixes
  place([x, z], k, face) { const u = this.u; u.uO.value.set(x, Y_LAC, z); u.uK.value = k; u.uFace.value = face; for (const n of ['calamar', 'calamarEau']) this.m.e[n].s.set(V(x, Y_LAC, z), .12*k); }
}
