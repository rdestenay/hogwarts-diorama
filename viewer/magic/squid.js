// The giant squid of the lake, in diorama style: faceted cone mantle, two simple eyes, 8 arms and 2 tentacles in faceted segments that sway gently.
// One color per face, flat lighting per face, no texture or reflection. A single "calamar" drawing; "calamarEau" remains declared but draws nothing (the lake is flat and uniform).
import { THREE, M, Y_LAC } from '../common.js';
import { V, f1, al, matiere } from './tools.js';
import * as TER from '../terrain.js';
const GEL = TER.uGel ?? { value: 0 }, GIV = TER.uGivre ?? { value: 0 };          // GIV : winter, open frosted water ; the squid stays, numb (five times slower), huddled, shivering, frosted on top
const LT = 16, NR = 16, NC = 7;
const COURBE = `uniform float uK,uFace,uGel,uCT,uGivre;uniform vec3 uO;
const float LT=${LT}.;
const vec2 BA[10]=vec2[10](vec2(-1.6,-2.),vec2(2.,-2.4),vec2(-4.7,1.2),vec2(3.5,-3.3),vec2(5.3,.7),vec2(-2.9,-3.4),vec2(-7.8,-1.8),vec2(7.2,-1.8),vec2(-1.2,3.4),vec2(2.2,3.8));
vec2 base(float i){return BA[int(i+.5)];}
float frisson(float i){float s=smoothstep(.55,.9,sin(uMT*.9)*.6+sin(uMT*.37+1.)*.5);return uGivre*(.25+.75*s)*sin(uMT*31.+i*2.1);}          // frissons par bouffées, quelques centimètres
float tent(float i){return i<1.5?1.:0.;}
float leve(float i){return (1.-.20*uGivre)*mix(.70+.20*ha(i*1.9+3.),.86,tent(i))+.045*sin(uCT*.27+i*1.7);}
float claque(float i){return (i>2.5&&i<3.5||i>4.5&&i<5.5||i>6.5&&i<7.5)?.93+.05*sin(uCT*.23+i):0.;}
float monte(){return .12*sin(uCT*.33)+.05*sin(uCT*.71+1.)-11.*smoothstep(0.,.9,uGel);}
void tentacule(float i,float u,out vec3 p,out vec3 T,out vec3 N){float t=uCT,e=leve(i),h1=ha(i*3.7+1.),h3=ha(i*5.1+2.),w=t*.17+i*2.3,cl=claque(i);vec2 b=base(i);float a0=atan(b.y,b.x)+(h1-.5)*1.5,L=LT*mix(.64+.36*h3,1.1,tent(i));p=vec3(b.x,-1.1-(1.-e)*L*.86,b.y);float ds=u/14.;T=vec3(0.,1.,0.);N=vec3(1.,0.,0.);float en=.5+.5*sin(w*.75+i*1.3);
 for(int k=0;k<14;k++){float q=(float(k)+.5)*ds,az=a0+(.55*sin(w-q*2.4)+.28*sin(w*1.7+q*4.))*q*1.7;
  float th=1.52-(.25+.55*h3)*q+.24*sin(w*1.25-q*3.6)*q-(1.1+5.4*en*(.35+.65*h1))*pow(q,2.7);
  th=mix(th,1.35*(1.-smoothstep(0.,.30,q))-.06+.10*sin(q*9.+w*2.)*q,cl);th-=(1.-e)*2.4*q;float c=cos(th),s=sin(th);vec3 h=vec3(cos(az),0.,sin(az));T=h*c+vec3(0.,s,0.);N=normalize(-h*s+vec3(0.,c,0.));p+=T*ds*L;}
 p.y=mix(p.y,max(p.y,-.22),cl*e);p.xz+=vec2(.055,.04)*frisson(i+u*3.)*u;}
float rayon(float i,float u){float g=.80+.30*ha(i*2.9+4.);float bras=g*(.95*pow(max(0.,1.-u),1.18)+.03);float t=.30*(1.-.5*u)+.34*smoothstep(.55,.75,u)*(1.-smoothstep(.93,1.,u));t*=1.-smoothstep(.96,1.,u);return mix(bras,t,tent(i));}
vec3 versMonde(vec3 p){float c=cos(uFace),s=sin(uFace);return uO+vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z)*uK*M;}`;
export class Calamar {
  constructor(magie) {
    this.m = magie; this.u = { uGel: GEL, uGivre: GIV, uCT: f1(0), uK: f1(1), uFace: f1(0), uO: f1(V(0, Y_LAC, 0)), uN: f1(10) }; this.geo(); const c = V(0, 0, 0); magie.pose('calamar', this.o, c, 3, 5, 30, 14); magie.pose('calamarEau', this.oe, c, 3, 5, 30, 40);
  }
  geo() {
    const P = [], K = [], C = [], col = h => new THREE.Color(h), jit = (c, d) => { const h = {}; c.getHSL(h); return new THREE.Color().setHSL(h.h+(al()-.5)*.02, h.s, Math.min(.9, Math.max(.04, h.l*(1+(al()-.5)*2*d)))); };
    const tri = (a, b, c, k, kc) => { for (let j = 0; j < 3; j++) { P.push(...[a, b, c][j]); K.push(...(Array.isArray(k[0]) ? k[j] : k)); C.push(kc.r, kc.g, kc.b); } };
    const BRAS = col('#58414a'), VENTRE = col('#7e6468'), PTE = col('#745a5e'), MAN = col('#5c4460'), MANH = col('#413555'), TETE = col('#4c3a52'), AIL = col('#6c5068');
    for (let i = 0; i < 10; i++) for (let r = 0; r < NR; r++) for (let k = 0; k < NC; k++) {
      const u0 = r/NR, u1 = (r+1)/NR, a0 = k/NC*6.28318, a1 = (k+1)/NC*6.28318, dessous = k === 3, bout = i < 2 && u0 > .6;
      let c = bout ? jit(PTE, .05) : dessous ? jit(VENTRE, .05) : jit(BRAS.clone().lerp(MAN, .25*al()), .07); if (u0 > .78 && i > 1) c.lerp(PTE, .3);
      tri([a0, u0, 0], [a1, u0, 0], [a1, u1, 0], [0, i, 0], c); tri([a0, u0, 0], [a1, u1, 0], [a0, u1, 0], [0, i, 0], c);
    }
    const PR = [[-1.2, 1.7], [0, 1.95], [.9, 2.05], [1.8, 2.05], [2.6, 2.0], [3.5, 1.9], [4.4, 1.8], [5.2, 1.58], [6.0, 1.3], [6.65, 1.0], [7.2, .65], [7.65, .3], [7.95, 0]], NS = 14, rayonA = y => { for (let j = 0; j < PR.length-1; j++) if (y <= PR[j+1][0]) return PR[j][1]+(PR[j+1][1]-PR[j][1])*(y-PR[j][0])/(PR[j+1][0]-PR[j][0]); return 0; };
    const R = PR.map(([y, r], j) => [...Array(NS)].map((_, k) => { const a = (k+.5*(j%2))/NS*6.28318+.1*(j > 3 ? al()-.5 : 0); return [Math.sin(a)*r*(1+(j && j < PR.length-1 ? (al()-.5)*.06 : 0)), y, -Math.cos(a)*r]; }));
    for (let j = 0; j+1 < PR.length; j++) for (let k = 0; k < NS; k++) { const l = (k+1)%NS, t = PR[j][0]/8, c = jit(TETE.clone().lerp(MAN, Math.min(1, Math.max(0, (PR[j][0]-.5)/2))).lerp(MANH, Math.min(1, Math.max(0, t-.35))), .06); if (al() < .2) c.multiplyScalar(.86); tri(R[j][k], R[j][l], R[j+1][l], [1, 0, 0], c); if (j+2 < PR.length) tri(R[j][k], R[j+1][l], R[j+1][k], [1, 0, 0], jit(c, .03)); }
    for (const s of [-1, 1]) { const ys = [4.5, 5.4, 6.3, 7.2], Ro = ys.map(y => [s*rayonA(y)*.97, y, 0]), A = [[s*(rayonA(5.2)+1.2), 5.2, 0], [s*(rayonA(6.2)+2.1), 6.2, 0], [s*(rayonA(7)+1.0), 7.0, 0]], kk = b => [2, s, b], F = (a, b, c) => tri(a, b, c, [kk(a === A[0] || a === A[1] || a === A[2] ? 1 : 0), kk(b === A[0] || b === A[1] || b === A[2] ? 1 : 0), kk(c === A[0] || c === A[1] || c === A[2] ? 1 : 0)], jit(AIL, .06)); F(Ro[0], Ro[1], A[0]); F(Ro[1], A[0], A[1]); F(Ro[1], Ro[2], A[1]); F(Ro[2], A[1], A[2]); F(Ro[2], Ro[3], A[2]); }
    for (const s of [-1, 1]) { const w = s*.73, rr = 2.12, ce = new THREE.Vector3(Math.sin(w)*rr, 1.05, -Math.cos(w)*rr), dir = new THREE.Vector3(Math.sin(w), .08, -Math.cos(w)).normalize(), ico = (rad, o, cl) => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), Q = g.attributes.position; for (let i = 0; i < Q.count; i += 3) { const v = [0, 1, 2].map(j => { const x = new THREE.Vector3(Q.getX(i+j), Q.getY(i+j), Q.getZ(i+j)).multiplyScalar(rad); x.addScaledVector(dir, x.dot(dir) > 0 ? 0 : -x.dot(dir)*.6); return x.add(ce).addScaledVector(dir, o).toArray(); }); tri(v[0], v[1], v[2], [1, 0, 0], jit(cl, .04)); } }; ico(.48, 0, col('#d8b46c')); ico(.27, .30, col('#2a1b2c')); ico(.07, .52, col('#f0e2b8')); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(P), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(K), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(C), 3));
    this.o = new THREE.Mesh(g, matiere(COURBE + `uniform float uN;attribute vec3 aK;attribute vec3 color;varying vec3 vR,vC;void main(){vec3 p,T,N;vC=color;
 if(aK.x<.5){if(aK.y>uN-.5){vR=vec3(0.);gl_Position=vec4(0.,0.,2.,1.);return;}tentacule(aK.y,position.y,p,T,N);p.y-=11.*smoothstep(0.,.9,uGel);vec3 B=cross(T,N);float r=rayon(aK.y,position.y),tw=position.x+.22*sin(uCT*.31+aK.y*2.+position.y*4.5);p+=(N*cos(tw)+B*sin(tw))*r;}
 else{p=position;if(aK.x<1.5)p.xz*=1.+.016*sin(uCT*.43+p.y*.5)*smoothstep(1.8,3.5,p.y);else p.z+=.16*aK.z*sin(uCT*.5+p.y*1.3+aK.y);
  float h=max(0.,p.y);p.z+=.035*h*h;p.x+=.05*h*sin(uCT*.21)+.10*sin(h*.5);p.y+=monte();p.z+=.8;p.x+=.022*frisson(0.)*(.4+.1*h);}
 vec3 W=versMonde(p);vR=W-cameraPosition;gl_Position=ecran(W);}`,
      `const float YL=${Y_LAC.toFixed(4)},MM=${M};varying vec3 vR,vC;uniform float uGivre;void main(){vec3 n=normalize(cross(dFdx(vR),dFdy(vR)));
 vec3 L=mix(uAmbBas,uAmbHaut,n.y*.5+.5)+uDirect*max(dot(n,uAstre),0.);vec3 al=vC;          // peau bleuie par le froid, givre par facette sur ce qui regarde le ciel
 if(uGivre>0.){float g=dot(al,vec3(.3,.59,.11)),oe=smoothstep(.10,.25,al.r-al.b),h=fract(sin(dot(al,vec3(127.1,311.7,74.7)))*437.);al=mix(al,mix(al,g*vec3(.80,1.02,1.62),.62)*1.08,uGivre*(1.-oe));al=mix(al,vec3(.74,.81,.88),smoothstep(.42,.86,n.y+(h-.5)*.22)*.88*uGivre*(1.-oe));}vec3 o=al*L*.8;float d=(YL-(cameraPosition.y+vR.y))/MM;if(d>0.)o=mix(o,vec3(.016,.042,.07)*(.4+.6*length(uAmbHaut)),1.-exp(-d*.8));
 gl_FragColor=vec4(cod(brume(o,vR,cameraPosition.y)),1.);}`, { u: this.u, opaque: true, fciel: true }));
    const PW = [], KW = [], tw = (a, b, c, k) => { for (const v of [a, b, c]) { PW.push(...v); KW.push(...k); } }, NQ = 12;
    for (let i = 0; i < 10; i++) for (let q = 0; q < 2; q++) for (let k = 0; k < NQ; k++) { const a0 = k/NQ*6.28318, a1 = (k+1)/NQ*6.28318, kk = [0, i, q*.5]; tw([a0, 0, 0], [a1, 0, 0], [a1, 1, 0], kk); tw([a0, 0, 0], [a1, 1, 0], [a0, 1, 0], kk); }
    for (let k = 0; k < 16; k++) { const a0 = k/16*6.28318, a1 = (k+1)/16*6.28318, kk = [1, 0, 0]; tw([a0, 0, 0], [a1, 0, 0], [a1, 1, 0], kk); tw([a0, 0, 0], [a1, 1, 0], [a0, 1, 0], kk); }
    for (let i = 0; i < 10; i++) for (let d = 0; d < 3; d++) { const kk = [2, i, d*.37+.11*i], r = .17, T = [[r, 0, 0], [-r*.5, 0, r*.87], [-r*.5, 0, -r*.87], [0, r*1.5, 0]]; for (const [a, b, c] of [[0, 1, 2], [0, 1, 3], [1, 2, 3], [2, 0, 3]]) tw(T[a], T[b], T[c], kk); }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PW), 3)); ge.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(KW), 3));
    this.oe = new THREE.Mesh(ge, matiere(COURBE + `uniform float uN;attribute vec3 aK;varying vec3 vP;varying float vA,vS;void main(){vec3 c=cameraPosition,p;vA=0.;vS=aK.x;vP=vec3(0.);float ge=1.-smoothstep(0.,.6,uGel),i=aK.y;
 if(aK.x<.5){if(i>uN-.5){gl_Position=vec4(0.,0.,2.,1.);return;}float f=fract(uMT*.14+aK.z+ha(i*7.)),r=.5+f*4.2+position.y*(.10+.10*(1.-f));r*=1.+.07*sin(position.x*5.+i);vec2 b=base(i);p=vec3(b.x+cos(position.x)*r,0.,b.y+sin(position.x)*r);vA=.30*pow(1.-f,1.6)*smoothstep(0.,.08,f)*ge;}
 else if(aK.x<1.5){float r=1.8+position.y*(1.+.35*ha(floor(position.x*2.5)))*(1.+.05*sin(uCT*.6));p=vec3(cos(position.x)*r,0.,sin(position.x)*r+.8);vA=.40*ge*(.35+.65*(1.-position.y));}
 else{vec3 q,T,N;if(i>uN-.5){gl_Position=vec4(0.,0.,2.,1.);return;}tentacule(i,.88,q,T,N);float f=fract(uMT*.23+aK.z),al=step(1.4,q.y)*step(.03,f);vec3 o=q+vec3(.35*sin(aK.z*20.),0.,.35*cos(aK.z*20.))*f;o.y=q.y-13.*f*f;al*=step(0.,o.y);if(al<.5){gl_Position=vec4(0.,0.,2.,1.);return;}p=o+position*(1.-f*.5);vA=.8*ge;}
 vec3 W=versMonde(p);vP=W-c;gl_Position=ecran(c+(W-c)*(aK.x<1.5?.9985:1.));}`,
      `varying vec3 vP;varying float vA,vS;void main(){if(vA<.004)discard;vec3 c=(uAmbHaut*.85+uDirect*(.35+.5*max(uAstre.y,0.)))*(vS<.5?.8:vS<1.5?1.:.9)*vec3(.92,1.,1.06);gl_FragColor=vec4(cod(brume(c,vP,cameraPosition.y))*vA,vA);}`, { u: this.u, fciel: true }));
  }
  temps(t) { const u = this.u.uCT; u.value = this.t0 === undefined ? t : u.value+(t-this.t0)*(1-.8*GIV.value); this.t0 = t; }          // own clock : slows down without a jump when winter comes
  qualite(n) { this.u.uN.value = n ? 10 : 6; }
  place([x, z], k, face) { const u = this.u; u.uO.value.set(x, Y_LAC, z); u.uK.value = k; u.uFace.value = face; for (const n of ['calamar', 'calamarEau']) this.m.e[n].s.set(V(x, Y_LAC, z), .12*k); }
}
