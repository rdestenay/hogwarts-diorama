// Near terrain (variable-detail tiles), distant relief, lake.
import { THREE, U, M, Y_LAC, equipe, lit, BRUIT, CIEL, trame } from './common.js';
import { PATTE } from './art_style.js'; import { PAVAGE } from './floors.js';
import { FAC, ROCFAC, FORET_POLY, rabatEmprise, chargeEmprise, niveauxTuiles, hauteurGrossiere, controleRaccord, etatSol, dansPoly } from './facet.js';
import { demandeTerrain, tour } from './castle.js';
import { chargeSolBleu, dansSolBleu, enfonceTerrain, hauteurSol, hauteursSolBleu, maillageSolBleu, masquesSolBleu } from './modelled_ground.js';
const T = 64;
// Forbidden Forest (outline from terrain_3d/versions/finale/foret_interdite.json): signed distance to the forest edge, in metres, positive outside; used for the heath in front of the trees and the mossy ground beneath.
// the edge of the wood waves inwards (0 to 85 m), hardly at the narrow tip near the hut : no ruled line (user, 22/12)
const onde = (x, z) => { const k = Math.min(1, Math.max(0, (Math.hypot(x-1.2, z+.8)-.25)/.6)), a = .5+.25*(Math.sin(x*8+1.7*Math.sin(z*5.7))+Math.sin(z*9+1.9*Math.sin(x*5+1))), b = .5+.25*(Math.sin(x*27+1.7*Math.sin(z*19))+Math.sin(z*31+1.9*Math.sin(x*17+1))); return (.15+.85*k)*(40*a+17*b); };
export const FOR = FORET_POLY, uLis = { value: (() => { const n = 271, d = new Uint8Array(n*n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (j+.5)/n*8.4+.4, z = (i+.5)/n*8.4-4.4; let m = 9, de = false; FOR.forEach(([a, b], k) => { const [c, e] = FOR[(k+1)%FOR.length], u = c-a, v = e-b, t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v))); m = Math.min(m, Math.hypot(x-a-t*u, z-b-t*v)); if (b > z !== e > z && x < (c-a)*(z-b)/(e-b)+a) de = !de; }); d[i*n+j] = Math.max(0, Math.min(255, 128+(de ? -1 : 1)*m*293+onde(x, z))); } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })() };
// Diorama ground: each material is a flat fill with a sharp edge (flocked grass, cut rock, earth, cobblestones, shingle), then the snow from patte.js.
// plans(): the rock is cut into large blocks elongated along the slope, each with a single orientation and a single tone; pixel-sharp edges, no texture.
const MONT_G = `// distant hills (film cameras 2, 10, 32, 33) : dark forest floor where trees really stand (density in the alpha of uNl), heath above the tree line, rock outcrops in bands along the contours
float gFo=0.,gRo=0.,gCw=0.,gPt=0.;vec3 gCn=vec3(0.,1.,0.);
// R115 : crowns painted on the far hills, one tone and one rounded facet per tree, denser or sparser with D (0..1) so that the wood thins out at its edge. xyz colour, w cover ; longer up the slope (x), where the hills face the castle
vec4 bois(vec3 q,float D,float px){vec2 u=q.xz/vec2(27.,15.),i0=floor(u);float m=-1.;vec3 hB=vec3(.5);vec2 dB=vec2(0.);
 for(int a=-1;a<2;a++)for(int b=-1;b<2;b++){vec2 n=i0+vec2(float(a),float(b));vec3 h=h33(vec3(n,17.));if(h.z>D*.90)continue;float r=(.42+.52*fract(h.x*7.3+h.y*3.1))*mix(.55,1.,smoothstep(.0,.6,D));vec2 d=(u-n-.5-(h.xy-.5)*.75)/r;float e=dot(d,d);if(e>1.)continue;float v=(1.-e)*r+.35*fract(h.z*13.7);if(v>m){m=v;hB=h;dB=d;}}
 float net_=1.-smoothstep(5.,14.,px),k=fract(hB.x*5.7+hB.z*9.1);
 vec3 t=mix(vec3(.018,.038,.028),vec3(.034,.056,.032),hB.y);t=mix(t,vec3(.066,.074,.028),step(.70,k)*.8);t=mix(t,vec3(.078,.054,.030),step(.94,k)*.7);t=mix(t,mix(vec3(.082,.062,.030),vec3(.098,.054,.028),hB.y),step(.55,k)*uSaison.z);t*=(1.+.25*uSaison.x)*(.80+.38*fract(hB.z*31.7));
 float e=dot(dB,dB);if(m<0.)return vec4(mix(vec3(.040,.058,.028),vec3(.012,.019,.013),smoothstep(.35,.9,D)),smoothstep(.0,.8,D)*.92);
 vec3 n=normalize(vec3(dB.x,.35+sqrt(max(1.-e,0.)),dB.y));gCn=normalize(floor(n*2.5+.5)+vec3(0.,.3,0.));gCw=net_;
 return vec4(t*mix(1.,mix(1.35,mix(1.1,.38,smoothstep(.15,.7,D)),smoothstep(.2,1.,e-dB.x*.55)),net_),mix(.60*(1.-smoothstep(.25,1.,e)),1.,smoothstep(.10,.65,D)));}
`, MONT = `{ro*=step(nFc.y,.74);float al=(pM.y+.453)*293.;gFo=smoothstep(-.10,.16,fcv-.11+g*.10);if(max(lq.x,lq.y)<4.17)gFo=max(gFo*smoothstep(25.,-75.,lf+g*50.),smoothstep(-10.,-90.,lf+g*50.));          // wide soft edges on the far hills : hard ones read as camouflage (user, 22/12)

 vec3 ld=mix(vec3(.098,.138,.048),vec3(.165,.165,.070),smoothstep(.40,.60,bt(q*.011+5.,.011)));ld=mix(ld,vec3(.150,.112,.098),smoothstep(.56,.68,bt(q*.017+37.,.017))*.30);ld*=mix(vec3(1.),ts,.45);ld=mix(ld,vec3(.235,.165,.070),uSaison.z*.55)*(.94+.12*hF);
 float st=bt(vec3((q.x+q.z*.7)*.0075,0.,al*.050+g1*1.6),.02)*.62+bt(q*.022+3.,.022)*.38;gRo=smoothstep(-.03,.12,st+(1.-nFc.y)*1.15-.90)*step(45.,al+g*40.)*(1.-gFo);
 vec3 fc=mix(P_SAPIN,vec3(.045,.075,.03),.6)*(1.05+.5*hF);fc=mix(fc,vec3(.16,.085,.035)*(.9+.2*hF),.6*uSaison.z*step(.5,h33(vec3(floor(q.xz/90.),3.)).x));
 c=mix(mix(he,ld,smoothstep(40.,120.,al+g*50.)),rc*(.92+.2*hF),max(ro,gRo));c=mix(c,fc,gFo*(1.-ro*.6));gRo=max(gRo,ro);
 // R115 : far hills painted as the wood going on, crowns as soft mottling, no real tree there (arbres.js, BORD_PEINT)
 {float xm=mix(6.7,5.3,smoothstep(-.1,.5,pM.z));xm=mix(xm,4.5,smoothstep(.9,1.8,pM.z));float nz=bt(q*.009+41.,.009)-.5,sud=(pM.z-1.55-(pM.x-4.1)*.595)*.86-.12;          // sud : distance beyond the southern edge of the wood (units) ; the paint dies out over some 400 m there, no line (user, 23/12)
  float pt=smoothstep(-.80,.0,pM.x-xm)*mix(smoothstep(122.,-20.,lf+g*40.+nz*110.)*step(max(lq.x,lq.y),4.17),smoothstep(.95,-.50,sud+nz*.75+g*.12)*smoothstep(8.8,8.2,pM.x),smoothstep(-.65,-.35,sud));if(pt>.01){vec4 w=bois(q,pt,px);c=mix(c,w.rgb,w.a);gPt=w.a*pt;gCw*=w.a;gRo*=1.-w.a;gFo=mix(gFo,1.,w.a);ro*=1.-w.a;}}}`;
const COUL = PATTE + `
uniform float uFacet;uniform sampler2D uPl;uniform vec4 uPlC;uniform sampler2D uLumSol,uLis;uniform vec4 uLumCadre;varying vec3 vNm;uniform float uSolMod;vec3 nS,nR;float ocS=1.;
vec3 h33(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.xxy+p.yxx)*p.zyx);}
// o1, o2 : centres du bloc et de son voisin ; renvoie (part du bloc, fondue sur 55 cm pour une arête adoucie ; mètres jusqu'à l'arête) ; px et m en mètres
vec2 plans(vec3 p,float m,float px,out vec3 o1,out vec3 o2){vec3 b=floor(p-.5);float d1=9.,d2=9.;o1=o2=b;for(int i=0;i<8;i++){vec3 c=b+vec3(i&1,(i>>1)&1,i>>2),o=c+.5+(h33(c+71.)-.5)*.86,r=o-p;float d=dot(r,r);if(d<d1){d2=d1;o2=o1;d1=d;o1=o;}else if(d<d2){d2=d;o2=o;}}
 float e=(d2-d1)/(2.*max(length(o2-o1),.05))*m;return vec2(.5+.5*clamp(e/max(px,5.),0.,1.),e);}
// dalles irrégulières : (tirage de la dalle, mètres jusqu'au joint), centre de la dalle dans o ; aucune image, donc aucune répétition
vec2 dalles(vec2 p,float m,out vec2 o){vec2 b=floor(p-.5);float d1=9.,d2=9.;vec2 n=b;o=b;for(int i=0;i<4;i++){vec2 c=b+vec2(i&1,i>>1),a=c+.5+(h33(vec3(c,5.)).xy-.5)*.8,r=a-p;float d=dot(r,r);if(d<d1){d2=d1;n=o;d1=d;o=a;}else if(d<d2){d2=d;n=a;}}
 return vec2(h2(floor(o)+3.),(d2-d1)/(2.*max(length(o-n),.05))*m);}
// bruit du terrain lu à un niveau de mip fixé par la distance (taille d'un pixel perpendiculaire à la vue), pas par l'angle : le flou d'un motif ne change pas quand la caméra tourne
float fpI=1.,pxG=1.;float bt(vec3 x,float k){x.y=0.;vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return textureLod(uBr,(i+f+.5)/32.,log2(max(mix(fpI,pxG,.35)*k,1e-4))).r;}
float net(float v){float w=max(fwidth(v),1e-5);return smoothstep(-.6,.6,v/w);}          // bord net, adouci sur un pixel
`;
const PROCHE = `vec2 uv=(pM.xz-uCadre.xy)/uCadre.zw;float li=clamp(2.8-max(0.,log2(px/.586)),0.,2.8);vec4 nt=texture2D(uNor,uv,li);vec3 nG=normalize(textureLod(uNor,uv,4.4).xyz*2.-1.);nS=normalize(mix(normalize(nt.xyz*2.-1.),nG,.7));float oc=nt.a,pr=smoothstep(.80,.58,nG.y);vec3 nB=normalize(nS+nG*1.4);          // pr : paroi vue de loin ; pas de pastille d'herbe ou de neige isolée dessus
 vec4 ma=texture2D(uMas,uv);vec4 sb=texture2D(uBois,uv);float bo=sb.r,ri=sb.g,eb=sb.b*smoothstep(.045,.055,distance(pM.xz,vec2(1.118,-.158)));/* a lone pinkish patch of scree in the rock below the gate (user, 22/12) */vec2 ub=min(uv,1.-uv)*uCadre.zw;float bl=smoothstep(.03,.30,min(ub.x,ub.y));pr*=bl;bl*=1.-smoothstep(3.,4.5,di);          // bl : 0 au bord de la map proche, où l'aspect rejoint celui du lointain
`;
const LOIN = `vec4 nl=texture2D(uNl,(pM.xz-uNlC.xy)/uNlC.zw);float fcv=1.-nl.a;nS=normalize(nl.xyz*2.-1.);          // normale lue dans une map calée sur le monde, jamais celle des sommets : rien ne change quand une tuile change de pas
 vec4 ma=vec4(0.);float oc=1.,bo=.5*smoothstep(.35,.6,bt(q*.004,.004)),ri=smoothstep(.02,.0,pM.y+.453)*.6,eb=0.,pr=0.;const float bl=0.;vec3 nB=nS;`;
// R084 : courts of the modelled ground. The drawing (walks, planted beds, wall feet) comes from cours.png (outils/cours_dessin.py) ; RONDS = round pavings (x, z in units, radius in metres), same list as in that script
const RONDS = [], CADRE_PAV = [-.10, -1.05, 1.4, 1.4];
const COURS_PAV = `// steps between two levels of the courts : coursed stone in the colour of the walls ; the drawing of the paving, stretched down a vertical face, read as stripes (user, 22/12)
vec3 murSol(vec3 q,vec3 n,float px){float v=q.y/.62,r=floor(v),L=1.25,u=(abs(n.x)>abs(n.z)?q.z:q.x)/L+.5*mod(r,2.)+.23*h33(vec3(r,3.,5.)).x,h=h33(vec3(floor(u),r,9.)).x;vec2 f=vec2(fract(u)*L,fract(v)*.62);float d=min(min(f.x,L-f.x),min(f.y,.62-f.y)),w=max(px,.012);
 vec3 c=P_PAVE*vec3(.98,.88,.72)*(.90+.20*h);return mix(c*.62,c,mix(.88,smoothstep(.035-w*.5,.035+w*.5,d),clamp(.09/px,0.,1.)));}
float cAl=-9.,cBe=-9.;          // metres inside the walk, kept for the grass courts, where only the walks are paved
vec3 paveCours(vec3 q,vec3 he,float g,float px){vec2 uv=(q.xz/293.-uPavC.xy)/uPavC.zw;vec3 e=texture2D(uPav,uv).rgb*255.;float de=step(0.,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
 float dA=mix(-9.,(e.r-128.)/12.,de),dB=mix(-9.,(e.g-128.)/12.,de),dW=mix(9.,e.b/20.,de),an=0.;cAl=dA;cBe=dB;vec2 p=mat2(.87,.5,-.5,.87)*q.xz;int k=0;
 ${RONDS.map(([x, z, r]) => `{vec2 o=q.xz-vec2(${(x*293).toFixed(2)},${(z*293).toFixed(2)});float l=${r.toFixed(1)}-length(o);if(l>0.){k=1;p=o;an=l;}}`).join('')}
 bool al=dA>0.&&(k==0||an>3.);if(al){k=2;p=q.xz;}Pave v=pavage(p,k,k==0?1.25:k==1?1.3:1.05);
 float fin=clamp(1.7/max(px,1e-3)-.35,0.,1.),n=mix(.5,v.n,fin),w1=bt(q*.045+17.,.045),w2=bt(q*.10+5.,.10);
 vec3 c=P_PAVE*(k==2?vec3(1.06,.94,.76):k==1?vec3(.90,.81,.68):vec3(.93,.85,.74));
 c*=mix(vec3(1.),k==0?vec3(1.):n<.22?vec3(.78,.84,.92):n>.80?vec3(1.16,1.04,.86):vec3(1.),fin)*(1.+(n-.5)*.20);          // R084 : one stone, barely varied
 c*=mix(vec3(.95,.97,1.),vec3(1.05,1.01,.95),smoothstep(.40,.60,w1));          // wide patches, relaid at different times
 if(k==1){float a=length(p),b=abs(fract(a/4.4)-.5)*4.4;c=mix(c,P_PAVE*vec3(1.02,.91,.74)*(1.+(n-.5)*.18),net(b-1.82));c=mix(c,P_PAVE*vec3(.50,.48,.46),net(.45-an));}
 float mo=smoothstep(.12,.60,(1.-smoothstep(.2,2.1,dW))+(w2-.5)*1.3-.16-.5*step(0.,dA)),jl=.055;
 vec3 jo=P_PAVE*mix(vec3(.42,.40,.38),vec3(.36,.33,.29),mo);          // stone joints only : no green inside the paving, lawns and paving stay two separate things
 c=mix(c,jo,(1.-smoothstep(jl-max(px,.03)*.5,jl+max(px,.03)*.5,v.e))*clamp(jl*3./px,0.,1.)*.9);c*=mix(vec3(1.),vec3(.90,.88,.85),mo);
 if(!al)c=mix(c,P_PAVE*vec3(.46,.44,.43),net(dA+.42)*step(dA,0.)*step(an,3.));          // kerb of the walks
 c=mix(c,P_PAVE*vec3(1.05,.95,.80),net(dB+.55));return mix(c,he*(1.+g*.2),net(dB));}`;
const matiere = (loin, uc) => equipe(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, name: 'terrain', shadowSide: THREE.DoubleSide }), loin ? 'te_l' : 'te_p', { vNormale: 'objectNormal=vec3(0.,1.,0.);', uniforms: { uSolMod: { value: 0 }, ...uc, uLis, uLodF }, vPars: 'uniform sampler2D uPl;uniform vec4 uPlC;uniform float uFacet;varying vec3 vNm;float hOm;' + vTuile + 'attribute float aP;uniform float uLodF;', vCorps: cTuile + (loin ? '' : oTuile) + (loin ? nTuile : 'vNm=normalize(vec3(hT(ta.yx-ivec2(7,0))-hT(ta.yx+ivec2(7,0)),14.*uGr.z,hT(ta.yx-ivec2(0,7))-hT(ta.yx+ivec2(0,7))));'),
  fPars: COUL + (loin ? 'uniform vec4 uTrou,uNlC;uniform sampler2D uNl;' + MONT_G : 'uniform sampler2D uNor,uMas,uBois,uFeu,uPav,uNl;uniform vec4 uCadre,uPavC,uNlC;' + MONT_G + PAVAGE + COURS_PAV),
  couleur: (loin ? 'if(pM.x>uTrou.x&&pM.x<uTrou.y&&pM.z>uTrou.z&&pM.z<uTrou.w)discard;' : '') + `vec3 q=pM*293.;float di=length(relM),px=max(length(dFdx(q)),length(dFdy(q)));fpI=max(di*293.*length(dFdx(normalize(relM))),1e-4);pxG=px;` + (loin ? LOIN : PROCHE) + `
 vec3 nFc=normalize(cross(dFdx(relM),dFdy(relM)));/* relative to the camera : with world coordinates, rounding made whole facets speckle up close (user, 22/12) */nFc=nFc.y<0.?-nFc:nFc;float hF=.5+.5*sin(dot(nFc,vec3(19.,23.,29.)));/* one tone per facet, continuous : with steps, a facet lying on a step was speckled (user, 22/12) */
 if(uFacet>.5){nS=nFc;nB=nFc;pr=0.;oc=1.;${loin ? '' : 'if(uSolMod<.5){vec3 nW=normalize(vNm);float raide=smoothstep(.50,.42,nFc.y);nB=normalize(mix(nFc,nW,.7*(1.-raide)));if(raide>.5)nB.y=min(nB.y,.5);float wR=smoothstep(.66,.45,min(nFc.y,nW.y));if(wR>0.){vec3 pa=vec3(q.x*.86+q.z*.50+q.y*.22,q.y*.62-q.x*.17,q.z*.86-q.x*.50+q.y*.13)/13.,pb=vec3(q.x*.42-q.z*.90,q.y*.80+q.z*.35,q.x*.90+q.z*.42-q.y*.3)/6.1+.37,ca=floor(pa+dot(pa,vec3(1./3.))),cb=floor(pb+dot(pb,vec3(1./3.))),xa=pa-ca+dot(ca,vec3(1./6.)),xb=pb-cb+dot(cb,vec3(1./6.)),ch=h33(ca*7.+step(xa.yzx,xa)*3.),cj=h33(cb*7.+step(xb.yzx,xb)*3.+11.);nS=normalize(mix(nFc,normalize(nW+(ch-.5)*vec3(.62,.36,.62)+(cj-.5)*vec3(.34,.2,.34)),wR));nFc=normalize(mix(nFc,nS,wR));hF=mix(hF,ch.x*.6+cj.x*.4,wR);}}'}/* user, 22/12 : rock or grass is read on the drawn slope over 8 m, not facet by facet (chequered slopes) ; on sheer faces the thin triangles of the grid no longer catch the sun one by one (pale slits) : they are grouped into flat plates of about 7 m, one tone each, so the cliff keeps its facets */{float pf=texture2D(uPl,(pM.xz-uPlC.xy)/uPlC.zw).r;/* above the boardwalk and landing stage only the first 1.3 m are cut : the coarse triangles of the cliff (low quality) stay, no sky behind the arches */if(uSolMod<.5&&pM.y>pf+.00132&&(pf>-.436||pM.y<pf+.0045))discard;}}
`+`
 float g1=bt(q*.035,.035)-.5,g2=bt(q*.12+3.,.12)-.5,G=bt(q*.02+3.,.02);float g=g1*.7+g2*.3;
${loin ? ' vec3 B=vec3(.5),nT=nB;' : ` vec3 tb=vec3(17.,27.,17.),o1,o2;vec2 pl=plans((q+vec3(0.,q.x*.16-q.z*.1,0.)+g1*4.)/tb,17.,px,o1,o2);vec3 b1=h33(floor(o1)+7.),b2=h33(floor(o2)+7.),B=mix(b2,b1,pl.x);
 // orientation lue au centre du bloc : une seule lumière par face
 vec3 n1=textureLod(uNor,(o1.xz*tb.xz/293.-uCadre.xy)/uCadre.zw,4.).xyz*2.-1.,n2=textureLod(uNor,(o2.xz*tb.xz/293.-uCadre.xy)/uCadre.zw,4.).xyz*2.-1.;
 vec3 nT=normalize(mix(n2+(b2-.5)*vec3(.5,.25,.5),n1+(b1-.5)*vec3(.5,.25,.5),pl.x));nT=normalize(mix(nB,nT,mix(.15,.5,bl)*smoothstep(.50,.80,dot(nB,normalize(nT)))));
 `}
 // roche
vec3 rc=mix(P_ROCHE_S,P_ROCHE*1.12,clamp(.55+(B.x-.5)*.35*bl+(oc-.85)*.9+(G-.5)*.5,0.,1.));rc*=vec3(.76,.87,1.0)*.9;if(uFacet>.5)rc=${ROCFAC}*mix(.88+.24*hF,1.,.7*uNuit)*mix(vec3(.92,.95,1.),vec3(1.03),smoothstep(-.1,.9,nFc.y));if(uFacet>.5){rc*=(1.+max(.40*uNeige,.30*uNuit)+.42*uCouvert*(1.-uNuit)*(1.-uNeige))*mix(vec3(1.),vec3(.88,1.,1.15),uNeige);rc=mix(lichen(rc,q,nFc,px),rc,smoothstep(.58,.70,nB.y));}          // roche plus grise et plus froide que la pierre du château : il se détache          // un ton par bloc, rien d'autre : ni strate, ni tache, ni dégradé
 // herbe : trois tons en nappes, flocage fin seulement de près
 vec3 ts=uSaison.x*vec3(.94,1.12,.85)+uSaison.y+uSaison.z*vec3(1.05,1.,.92)+uSaison.w*vec3(1.1,.92,.85);
 float na=bt(q*.03+9.,.03);vec3 he=mix(P_HERBE_S,P_HERBE,.35+.65*smoothstep(.36,.50,na));he=mix(he,P_HERBE*vec3(1.35,1.16,1.05),smoothstep(.56,.66,na)*.8*(1.-ma.z));he=mix(P_HERBE,he,.81);he*=(1.+.1*g1)*vec3(.88,1.03,.96);
 he=mix(he,P_HERBE*vec3(.86,1.02,.95),ma.z);he*=ts;if(uFacet>.5)he*=.94+.12*hF;
 // automne : herbe sèche par grandes plages (olive, paille, ocre roux), terre nue sur les pentes et les passages, mousses ternies ; au poids automne de la lumière, sans saut
 {float au=uSaison.z*(1.-.45*ma.z),a1=bt(q*.011+71.,.011),a2=bt(q*.035+13.,.035);vec3 se=mix(vec3(.15,.145,.06),vec3(.29,.225,.095),smoothstep(.42,.60,a1));se=mix(se,vec3(.25,.15,.065),smoothstep(.58,.70,a2)*.7);
  he=mix(he,se*(1.+.10*g2),au*.85);he=mix(he,P_TERRE*(.92+.2*g2),smoothstep(.62,.80,bt(q*.02+3.,.02)*.7+(1.-mix(nS.y,nB.y,.5))*2.2+ma.y*.5)*au*.7);he*=mix(1.,.86,au*bo);
  ${loin ? '' : `float fe=texture2D(uFeu,(pM.xz-uCadre.xy)/uCadre.zw).r,fk=clamp(uSaison.z+uSaison.y*.12+uSaison.w*.8,0.,1.);          // litière de feuilles mortes sous les feuillus (carte de densité au monde)
  float fl=smoothstep(.35,.55,fe*(.65+.7*bt(q*.12+41.,.12)))*fk*(1.-ma.z*.3);vec3 fc=mix(vec3(.30,.13,.045),vec3(.34,.21,.07),smoothstep(.4,.6,bt(q*.07+23.,.07)));fc=mix(fc,vec3(.22,.09,.04),smoothstep(.6,.72,bt(q*.19+8.,.19))*.6);he=mix(he,fc,fl*.92);`}}
 vec3 so=mix(vec3(.060,.056,.030),vec3(.10,.082,.045),smoothstep(-.12,.12,g))*mix(vec3(1.),vec3(1.8,1.0,.5),uSaison.z*.9);he=mix(he,so,smoothstep(.25,.75,bo)*(1.-ma.z)*.8);
 ${loin ? '' : 'vec2 oc2,dl=dalles((q.xz+g1*1.2)/1.15,1.15,oc2);'}float lf=texture2D(uLis,(pM.xz+vec2(-.4,4.4))/8.4).r*255.-128.;vec2 lq=abs(pM.xz-vec2(4.6,-.2));lf=mix(lf,120.,step(4.17,max(lq.x,lq.y)));
 // lande à l'orée de la forêt interdite : mousse, herbe sèche dorée, bruyère par touffes, pierres plates ; dessous, mousse sombre
 {float la=.7*smoothstep(95.,10.,lf+g*50.)*(1.-ma.z),se=bt(q*.085+31.,.085)+g2*.16,br=bt(q*.07+57.,.07);vec3 ln=mix(vec3(.112,.118,.046),vec3(.205,.155,.072),smoothstep(.46,.46+max(.06,px*.03),se));
 ln=mix(ln,vec3(.185,.112,.112),smoothstep(.64,.70,br)*.45);he=mix(he,ln*mix(vec3(1.),ts,.5),la);he=mix(he,vec3(.040,.054,.027),smoothstep(15.,-70.,lf+g*45.)*.80);}
 // bord herbe / roche : l'herbe garde les replats et les fissures
 float vr=(mix(.86-.045*uFacet,.95,ma.x)-nB.y+pr*.2)*6.+(G-.5)*1.2*(1.-uFacet)-ma.z*3.;if(uSolMod>.5||pM.x>.830&&pM.x<.892&&pM.z>.668&&pM.z<.775)vr=-1.;/* also at the lower end of the paved road, where the ground is pressed under the foot of the wall : grass (user, 22/12) */float ro=uFacet>.5?step(0.,vr):smoothstep(-.7,.7,vr);
 if(uFacet>.5){vec3 hz=uSolMod>.5?vec3(.5):vec3(smoothstep(.3,.7,bt(q*.03+9.,.03)));he=herbeD(q,nB,relM,px)*ts;he=mix(he,mix(vec3(.24,.19,.075),vec3(.185,.165,.085),smoothstep(-.58,-.70,pM.z))*(.35+.65*dot(he,vec3(.3,.59,.11))/.112),max(uSaison.z*.8*(1.-.85*uDebut),uDebut*.50*smoothstep(.34,.18,distance(pM.xz,vec2(1.30,-.47)))));          // film cameras 36, 37, 46 : dull olive brown grass around the stadium
${loin ? '' : ` {float fe=texture2D(uFeu,(pM.xz-uCadre.xy)/uCadre.zw).r;vec3 sb=mix(vec3(.060,.086,.034)*(1.+.25*uSaison.x),vec3(.150,.098,.046),clamp(uSaison.z+uSaison.w*.6,0.,1.))*(.92+.16*hz.x);he=mix(he,sb,smoothstep(.22,.55,fe+(hF-.5)*.12)*mix(.20,.72,clamp(uSaison.z+uSaison.w*.6,0.,1.))*(1.-uSolMod));}`}          // shade and litter under the broadleaf woods
 }
 float pe=uFacet*clamp(uSaison.x+uSaison.y,0.,1.)*(1.-step(.5,uSolMod));vec3 tr=vec3(.098,.079,.052)*(.94+.12*bt(q*.05+61.,.05));
 float pa=max(pe,uFacet*clamp(uSaison.z,0.,1.)*(1.-step(.5,uSolMod)));if(pa>0.){float n1=bt(q*.010+17.,.010),n2=bt(q*.026+83.,.026),n3=bt(q*.045+29.,.045);vec3 hv=he*mix(vec3(.84,.92,.96),vec3(1.05,1.05,.95),smoothstep(.36,.62,n1));
 he=mix(he,hv*mix(vec3(1.),vec3(.66,.70,.80),smoothstep(.66,.48,distance(pM.xz,vec2(.42,-.10)))),pe);          // crisp rocks : no soil nor half-covered stone, plain grass on real ledges only (user, 23/12)
 ro*=1.-net(nB.y-.935+(n1-.5)*.05);}
 vec3 c=mix(he*mix(1.,.62,smoothstep(-.28,-.02,vr)*(1.-ro)*(1.-.7*pe)),rc,ro);${loin ? MONT : '{vec3 c0=c;float ro0=ro,wB=1.-smoothstep(.0,.35,min(ub.x,ub.y)+(g1-.0)*.12);if(wB>0.){float fcv=1.-texture2D(uNl,(pM.xz-uNlC.xy)/uNlC.zw).a;' + MONT + 'c=mix(c0,c,wB);ro=ro0;}}'}          // edge of the near map : same matter as the distant ground, read in the same forest map (no line)

 // éboulis, terre, pavés, grève
 ${loin ? '' : `vec3 ec=mix(P_ROCHE_S,P_ROCHE*1.1,.45+.3*smoothstep(-.1,.1,g2)*.75);if(uFacet>.5)ec=rc*1.12;c=mix(c,ec,net(eb-.5+g*.5));
 float ch=ma.y-.45+g*.35;float cs=uSolMod>.5?1.:smoothstep(.60,.66,distance(pM.xz,vec2(.42,-.02)));c=mix(c*mix(1.,.72,smoothstep(-.25,-.02,ch)*cs),P_TERRE*(.94+.28*g2)*mix(1.,.72,pe)*mix(.8,1.,smoothstep(.0,.2,ch)),net(ch)*cs);
 // pavage : dalles de 2 m, herbe dans les joints du bord, terre battue sur les passages
 float fp=ma.w-.5+g*.12-ma.x*.9-smoothstep(.86,.70,nB.y)*(1.-uSolMod);float bd=smoothstep(.36,.04,fp);
 vec3 pv=P_PAVE*vec3(.80,.74,.64)*(1.+(dl.x-.5)*.26+.16*(G-.5)),jt=mix(P_PAVE*.58,he*.85,smoothstep(.45-px*.06-1e-4,.45+px*.06+1e-4,bd+g*.7));float jl=.10+.16*bd;
 pv=mix(pv,mix(pv,jt,.9),(1.-smoothstep(jl-max(px,.04)*.5,jl+max(px,.04)*.5,dl.y))*clamp(jl*2.5/px,0.,1.));if(uSolMod>.5){pv=nFc.y<.6?murSol(q,nFc,px):paveCours(q,he,g,px);pv=mix(pv,P_PAVE*vec3(1.05,.95,.80),net(.11-fp)*net(-.42-cAl)*net(-.2-cBe));}pv=mix(pv,P_TERRE*(1.+.08*g2),net(ma.y-.5+g*.2));c=mix(c,pv,${'max(net(fp),uSolMod>.5?net(cAl+.42):0.)'});`}
 float hl=(pM.y+.453)*293.;float mo=smoothstep(.45,.10,hl+g*.15);c*=mix(1.,.55,mo);rugosite=mix(1.,.55,mo);          // pas de plage : le sol garde sa teinte jusqu'à l'eau ; seul un liseré humide de quelques dizaines de centimètres au contact
 nR=uFacet>.5?nS:normalize(mix(nS,nT,ro));float ocs=oc*mix(1.,.72,bo*(1.-uFacet));ocS=ocs;
 vec3 nN=normalize(mix(nS,nB,.75)+(B-.5)*.08*ro*bl);vec3 sec=c;c=neigeS(c,q*.25,nN,1.,(uSolMod>.5?.12:mix(.50,.56,ro)+pr*.30+uFacet*.34*(.5-smoothstep(.38,.62,mix(bt(vec3((q.x+q.z*.7)*.045,0.,q.y*.26+(q.x-q.z)*.03),.05),bt(q*vec3(.016,.006,.016)+23.,.016)*.7+bt(q*vec3(.05,.02,.05)+7.,.05)*.3,smoothstep(.80,1.10,length(pM.xz-vec2(.42,-.12))))))),9.,rugosite);          // l'hiver la neige couvre tout sauf les vraies parois ; grandes plages, jamais de tache isoléefloat nr=net((hl-.25)*4.);c=mix(sec,c,nr);nvS*=nr;
${loin ? 'float gl=smoothstep(.2,.8,uNeige);{float gH=smoothstep(.62,.80,(1.-nFc.y)*1.5+(bt(q*.012+61.,.012)-.5)*.55+.18);c=mix(c,rc*1.05,gH*.62*gl*(1.-gFo));gRo=mix(gRo,gH,gl);}c=mix(c,vec3(.130,.158,.170)*(.85+.35*hF),gFo*.86*gl);nvS*=1.-max(gFo,gRo)*.7;' : ''}
 diffuseColor.rgb=c;`,
  normale: `vec3 nd=normalize(mix(nR,nS,nvS*.9));nd=normalize(mix(nd,vec3(0.,1.,0.),.35*uFacet*(1.-uNeige)*(1.-step(.5,uSolMod))*max(1.-ro,uNuit)));${loin ? 'nd=normalize(mix(nd,vec3(0.,1.,0.),(.84-.5*gFo)*smoothstep(.2,.8,uNeige)));' : ''}nd=normalize(mix(nd,gCn+nS*.5,gCw*.85));normal=normalize((viewMatrix*vec4(nd,0.)).xyz);`,
  sortie: `outgoingLight=(reflectedLight.directDiffuse*mix(1.,ocs,.35)+reflectedLight.indirectDiffuse*ocs)+reflectedLight.directSpecular*(.1+.8*mo);vec2 ul=(pM.xz-uLumCadre.xy)/uLumCadre.zw;vec3 lS=texture2D(uLumSol,ul).rgb*vec3(1.,.69,.42);float cL=max(lS.r,lS.g);lS*=1.5*cL*cL/(cL*cL+.22);float mL=max(lS.r,lS.g);lS*=mix(1.,mL*mL/(mL*mL+.5),uNeige);outgoingLight+=diffuseColor.rgb*lS/(1.+mL*(.5+2.2*uNeige))*mix(.9,.75,uNeige)*uNuit;float dF=smoothstep(15.,-75.,lf)*(1.-step(.5,uSolMod));gAir=1.-max(.72*dF,.86*gPt);outgoingLight*=1.-.22*dF;` });
// Terrain: a single level of detail per map (near at step 4 = 2.3 m, the same as the terrain that carries the shadow; far at step 2 then 4), never a level change when the camera moves.
// Terrain: tiles of T cells instanced, height read from a texture by the graphics processor; one draw call per level of detail (step of 1 to 16 cells), whatever the number of tiles.
export const uBas = { value: .004 };          // the terrain that casts the shadow is lowered slightly: no stripes on itself
const PASN = [1, 2, 4, 8, 16], SEUILS = [60, 200, 560, 1500], PO = 4, GR = {}, uLodF = { value: 1 };
function grille(p) { return GR[p] ??= (() => { const n = T/p+1, m = n-1, P = [], X = [], v = (i, j) => i*n+j; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P.push(i*p, j*p, 0); for (const [a, b] of [[0, -1], [m, -1], [-1, 0], [-1, m]]) for (let i = 0; i < n; i++) P.push((a < 0 ? i : a)*p, (b < 0 ? i : b)*p, Math.sqrt(p)*8 /* skirt depth in cells : 2.5 left slits of sky between tiles of different detail on sheer cliffs (R118) */);
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) X.push(v(i, j), v(i+1, j), v(i+1, j+1), v(i, j), v(i+1, j+1), v(i, j+1)); for (let k = 0; k < m; k++) [[v(0, k), v(0, k+1)], [v(m, k+1), v(m, k)], [v(k+1, 0), v(k, 0)], [v(k, m), v(k+1, m)]].forEach(([a, b], z) => { const r = [[k, k+1], [k+1, k], [k+1, k], [k, k+1]][z], A = n*n+z*n+r[0], B = n*n+z*n+r[1]; X.push(a, b, B, a, B, A); }); return { p: new THREE.BufferAttribute(new Float32Array(P), 3), i: new THREE.BufferAttribute(new Uint16Array(X), 1), k: new THREE.BufferAttribute(new Float32Array(P.length/3).fill(p), 1) }; })(); }
async function imagePav() { let t; try { const r = await fetch('./courtyards.png', { cache: 'no-cache' }); if (!r.ok) throw 0; t = new THREE.Texture(await createImageBitmap(await r.blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })); } catch { t = new THREE.DataTexture(new Uint8Array([0, 0, 255, 255]), 1, 1); } t.flipY = false; t.generateMipmaps = false; t.minFilter = t.magFilter = THREE.LinearFilter; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t; }
const vTuile = `attribute vec2 aT;uniform highp sampler2D uH;uniform vec4 uGr;float hT(ivec2 a){return texelFetch(uH,clamp(a,ivec2(0),textureSize(uH,0)-1),0).r;}`, cTuile = `ivec2 ta=min(ivec2(aT+position.xy),textureSize(uH,0).yx-1);transformed=vec3(uGr.x+(float(ta.y)+.5)*uGr.z,hT(ta.yx)-position.z*uGr.z,uGr.y+(float(ta.x)+.5)*uGr.z);transformed.y=min(transformed.y,mix(1e3,texture2D(uPl,(transformed.xz-uPlC.xy)/uPlC.zw).r,uFacet));`, nTuile = `vNm=normalize(vec3(hT(ta.yx-ivec2(1,0))-hT(ta.yx+ivec2(1,0)),2.*uGr.z,hT(ta.yx-ivec2(0,1))-hT(ta.yx+ivec2(0,1))));`;
function tuiles(G, A, mat, uG, trou, ombre, fixe) {
  const [nz, nx] = G.n, L = [], v3 = new THREE.Vector3(); for (let I = 0; I < nz-1; I += T) for (let J = 0; J < nx-1; J += T) { let lo = 1e9, hi = -1e9; const a = Math.min(nz-1, I+T), b = Math.min(nx-1, J+T), X = j => G.X0+(j+.5)*G.PAS, Z = i => G.Z0+(i+.5)*G.PAS; if (trou && X(J) > trou[0] && X(b) < trou[1] && Z(I) > trou[2] && Z(a) < trou[3]) continue; for (let i = I; i <= a; i += 2) for (let j = J; j <= b; j += 2) { const h = A[i*nx+j]; if (h < lo) lo = h; if (h > hi) hi = h; } L.push({ I, J, bx: new THREE.Box3(new THREE.Vector3(X(J), lo-G.PAS*8, Z(I)), new THREE.Vector3(X(b), hi+G.PAS, Z(a))) }); }
  const bt = L.reduce((b, t) => b.union(t.bx), new THREE.Box3()), fait = (p, mt) => { const q = grille(p), g = new THREE.InstancedBufferGeometry(), t = new THREE.InstancedBufferAttribute(new Float32Array(2*L.length), 2); t.setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', q.p); g.setAttribute('normal', q.p); g.setAttribute('aP', q.k); g.setIndex(q.i); g.setAttribute('aT', t); g.boundingBox = bt; g.boundingSphere = bt.getBoundingSphere(new THREE.Sphere()); g.instanceCount = 0; const m = new THREE.Mesh(g, mt); m.frustumCulled = false; m.matrixAutoUpdate = false; m.raycast = () => {}; return m; };
  const N = PASN.map(p => { const m = fait(p, mat); m.receiveShadow = true; return m; }); N[0].userData.tuiles = { L, N, P: G.PAS, fixe }; if (ombre) { const s = fait(PO, mat), d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); d.onBeforeCompile = x => { Object.assign(x.uniforms, uG, { uBas, uPl: U.uPl, uPlC: U.uPlC, uFacet: U.uFacet }); x.vertexShader = x.vertexShader.replace('#include <common>', '#include <common>\nuniform float uBas;uniform sampler2D uPl;uniform vec4 uPlC;uniform float uFacet;' + vTuile).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + cTuile + 'transformed.y-=uBas;'); }; d.customProgramCacheKey = () => 'te_o'; s.customDepthMaterial = d; s.castShadow = true; s.layers.set(1); L.forEach((t, i) => s.geometry.attributes.aT.setXY(i, t.I, t.J)); s.geometry.instanceCount = L.length; N.push(s); } return N;
}
// level fade: a vertex specific to the fine level (odd index) slides to the right of the coarse level between 72 and 92% of the threshold; the tile only changes level once all its vertices have faded.
// received shadow: read from the relief at step PO, the one that carries the shadow (lowered by uBas), whatever the displayed level; shadows therefore change neither with distance nor when sliding
const oTuile = `{ivec2 c0=(ta/${PO})*${PO};vec2 f=vec2(ta-c0)/${PO}.;float h00=hT(c0.yx),h10=hT((c0+ivec2(${PO},0)).yx),h11=hT((c0+ivec2(${PO},${PO})).yx),h01=hT((c0+ivec2(0,${PO})).yx);hOm=(f.x>=f.y?h00+f.x*(h10-h00)+f.y*(h11-h10):h00+f.y*(h01-h00)+f.x*(h11-h01))-position.z*uGr.z;}`;
function ombre8(mat) { const f = mat.onBeforeCompile; mat.onBeforeCompile = s => { f(s); s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', '#ifdef USE_SHADOWMAP\nvec4 wpV=worldPosition;worldPosition.y=hOm;\n#endif\n#include <shadowmap_vertex>\n#ifdef USE_SHADOWMAP\nworldPosition=wpV;\n#endif'); }; return mat; }
const mTuile = `{float p=aP;vec2 o=step(.5,mod(position.xy/p,2.))*p;if(o.x+o.y>.5&&p<12.){ivec2 a=ivec2(o);float hc=.5*(hT(ta.yx-a.yx)+hT(ta.yx+a.yx))-position.z*uGr.z,hi=p<1.5?${SEUILS[0]}.:p<2.5?${SEUILS[1]}.:p<4.5?${SEUILS[2]}.:${SEUILS[3]}.;
 transformed.y=mix(transformed.y,hc,smoothstep(.72*hi,.92*hi,length(transformed-cameraPosition)/uGr.z/uLodF));}}`;
// frozen lake: uGel (0 to 1) follows the winter weight of the current light, without jumps; uEauLibre (0 to 1) forces it to open water (film camera where the water is not frozen). Readable by the other modules: import { uGel } from './terrain.js'
export const uGel = { value: 0 }, uEauLibre = { value: 0 };
// in winter the water stays open, with frost at the edge : uGivre (0 to 1) follows the same weight ; ?lac=gele : former frozen lake
export const uGivre = { value: 0 }; const GELE = new URLSearchParams(location.search).get('lac') === 'gele';
const fr = new THREE.Frustum(), fm = new THREE.Matrix4(), cpt = [0, 0, 0, 0, 0];
export function niveaux(G, cam, f = 1) { uLodF.value = f; { const w = U.uSaison.value.w, s = Math.min(1, Math.max(0, (w-.45)/.4)); const h = s*s*(3-2*s); uGel.value = GELE ? h*(1-uEauLibre.value) : 0; uGivre.value = h-uGel.value; } fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const m of G.children) { const u = m.userData.tuiles; if (!u) continue; cpt.fill(0); for (const t of u.L) { if (!fr.intersectsBox(t.bx)) continue; const d = t.bx.distanceToPoint(cam.position)/u.P/f, k = (typeof u.fixe === 'function' ? u.fixe(t) : u.fixe) ?? (d < SEUILS[0] ? 0 : d < SEUILS[1] ? 1 : d < SEUILS[2] ? 2 : d < SEUILS[3] ? 3 : 4), a = u.N[k].geometry.attributes.aT; a.array[2*cpt[k]] = t.I; a.array[2*cpt[k]+1] = t.J; cpt[k]++; }
  for (let k = 0; k < 5; k++) { const o = u.N[k], a = o.geometry.attributes.aT; o.visible = cpt[k] > 0; o.geometry.instanceCount = cpt[k]; if (cpt[k]) { a.clearUpdateRanges(); a.addUpdateRange(0, 2*cpt[k]); a.needsUpdate = true; } } } }
// autumn litter: density of dead leaves per 2 m cell on the near map, from the broadleaves (kind 1) of the near trees and of the forest; full at the foot, zero at 4-8 m beyond the crown
function feuilles(m, ...L) { const C = 2/293, nx = Math.ceil(m.n[1]*m.PAS/C), nz = Math.ceil(m.n[0]*m.PAS/C), D = new Float32Array(nx*nz);
  for (const a of L) { if (!a) continue; for (let o = 0; o+6 < a.length; o += 7) { if (Math.round(a[o+5]) !== 1) continue; const x = (a[o]-m.X0)/C, z = (a[o+1]-m.Z0)/C, r = Math.max(a[o+4], 2/293)/C, R = r+(4+4*((o*2654435761>>>0)/4294967296))/2;
    for (let i = Math.max(0, Math.floor(z-R)); i <= Math.min(nz-1, Math.ceil(z+R)); i++) for (let j = Math.max(0, Math.floor(x-R)); j <= Math.min(nx-1, Math.ceil(x+R)); j++) { const d = Math.hypot(j+.5-x, i+.5-z), v = d < r*.5 ? 1 : Math.max(0, 1-(d-r*.5)/(R-r*.5))**1.5; if (v > D[i*nx+j]) D[i*nx+j] = v; } } }
  // litter fades out over 10 m before the modelled ground, which has none : its edge was cut in brown steps there (R089)
  const E = new Float32Array(nx*nz).fill(99); for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) if (dansSolBleu(m.X0+(j+.5)*C, m.Z0+(i+.5)*C)) E[i*nx+j] = 0;
  for (let i = 1; i < nz; i++) for (let j = 1; j < nx-1; j++) { const k = i*nx+j; E[k] = Math.min(E[k], E[k-1]+1, E[k-nx]+1, E[k-nx-1]+1.41, E[k-nx+1]+1.41); }
  for (let i = nz-2; i >= 0; i--) for (let j = nx-2; j > 0; j--) { const k = i*nx+j; E[k] = Math.min(E[k], E[k+1]+1, E[k+nx]+1, E[k+nx+1]+1.41, E[k+nx-1]+1.41); }
  for (let k = 0; k < nx*nz; k++) D[k] *= Math.min(1, Math.max(0, (E[k]-1)/5));
  const b = new Uint8Array(4*nx*nz); for (let k = 0; k < nx*nz; k++) { b[4*k] = D[k]*255; b[4*k+3] = 255; } return donnee(b, [nz, nx]); }
// distant terrain normals, computed once (same differences as the vertices), filtered and reduced by mipmaps
function couvert(g, L) {          // tree cover per cell of a distant grid, 0 to 1 : each tree spreads over about 9 m
  const [nz, nx] = g.n, D = new Float32Array(nz*nx), s = .0195, e = Math.max(1, Math.ceil(1.6*s/g.PAS));
  for (const a of L) for (let o = 0; o+6 < (a?.length ?? 0); o += 7) { const u = (a[o]-g.X0)/g.PAS-.5, v = (a[o+1]-g.Z0)/g.PAS-.5, k = .85*(a[o+3]/.045); for (let i = Math.max(0, Math.round(v)-e); i <= Math.min(nz-1, Math.round(v)+e); i++) for (let j = Math.max(0, Math.round(u)-e); j <= Math.min(nx-1, Math.round(u)+e); j++) { const d = Math.hypot(j-u, i-v)*g.PAS/s; D[i*nx+j] += k*.34*Math.exp(-d*d*2.2); } }
  return D;
}
function normLoin(A, g, co) { const [nz, nx] = g.n, b = new Uint8Array(4*nz*nx), h = (i, j) => A[Math.min(nz-1, Math.max(0, i))*nx+Math.min(nx-1, Math.max(0, j))]; for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const x = h(i, j-1)-h(i, j+1), y = 2*g.PAS, z = h(i-1, j)-h(i+1, j), l = 127.5/Math.hypot(x, y, z), o = 4*(i*nx+j); b[o] = 127.5+x*l; b[o+1] = 127.5+y*l; b[o+2] = 127.5+z*l; b[o+3] = 255-255*Math.min(1, co ? co[i*nx+j] : 0); } return donnee(b, g.n); }
function donnee(b, n, lin = true) { const t = new THREE.DataTexture(b, n[1], n[0], THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
// ---------- local "stamps" over the terrain (tampons.json) : each one is a shape (circle or polygon, world units) with an operation and a feather in metres ; they act only inside their outline + feather, removing a line restores the original ground. Disabled with ?tampons=0
// cible:'plafond' acts on the wall-foot/floor ceiling only (terrain sinks under modelled floors, so it stops z-fighting with paving) ; plafond:false leaves the ceiling alone
// optional monte:true only ever raises the ground (cells already higher are kept) ; optional bruit [amplitude m, wavelength m] adds smooth value noise to the target height
// pied : follows a wall foot. ligne = polyline [[x,z],..] ordered so that (dz,-dx) points away from the wall ; haut = masonry bottom in m at each vertex ; the ground is set to haut-sous (default .3 m) over largeur m outside (default 2) and dedans m inside (default 2), then blends to the existing ground over fondu m (default 10) ; the wall-foot ceiling (plafond_sol) is switched off there
// ops : flat (all cells to height h, m above the lake), ramp (height a at point p0 to height b at point p1, along the segment), lower (-d m), raise (+d m)
async function tampons(m, d) {
  if (new URLSearchParams(location.search).get('tampons') === '0') return;
  const J = await fetch('ground_stamps.json').then(r => r.ok ? r.json() : null, () => null); if (!J?.tampons?.length) return;
  const [nz, nx] = m.n, H = d.H, Af = d.Af, no = d.no, S = 293, sm = t => t*t*(3-2*t), cl = (v, a, b) => Math.min(b, Math.max(a, v)), PL = etatSol().PL;
  let i0 = nz, i1 = -1, j0 = nx, j1 = -1;
  const mask = new Uint8Array(nz*nx);
  // one pass of one stamp over a grid g {X0, Z0, PAS, n:[nz,nx], A, valid(v), cell(q, newValue, touched)}
  const passe = (T, g) => {
    const LN = T.op === 'pied' ? T.ligne : null, BA = (T.largeur ?? 2), FO = (T.fondu ?? 10), IN = (T.dedans ?? 2), SO = (T.sous ?? .3);
    const CH = T.chemin ?? null, hw = (T.largeur ?? 1)/2/S;          // chemin + largeur (m) : a path of constant width along a polyline (matiere stamps)
    const f = LN ? (BA+FO)/S : (T.fondu ?? 0)/S+(CH ? hw : 0), P = LN ?? T.pts ?? CH, c = T.c, r = (T.r ?? 0)/S, [gz, gx] = g.n;
    const xa = P ? Math.min(...P.map(p => p[0])) : c[0]-r, xb = P ? Math.max(...P.map(p => p[0])) : c[0]+r, za = P ? Math.min(...P.map(p => p[1])) : c[1]-r, zb = P ? Math.max(...P.map(p => p[1])) : c[1]+r;
    const ja = Math.max(0, Math.floor((xa-f-g.X0)/g.PAS)), jb = Math.min(gx-1, Math.ceil((xb+f-g.X0)/g.PAS)), ia = Math.max(0, Math.floor((za-f-g.Z0)/g.PAS)), ib = Math.min(gz-1, Math.ceil((zb+f-g.Z0)/g.PAS));
    const R = T.rampe, ax = R ? R.p0[0] : 0, az = R ? R.p0[1] : 0, ux = R ? R.p1[0]-ax : 0, uz = R ? R.p1[1]-az : 0, uu = ux*ux+uz*uz || 1;
    for (let i = ia; i <= ib; i++) for (let j = ja; j <= jb; j++) {
      const q = i*gx+j, y = g.A[q]; if (g.valid && !g.valid(y)) continue;
      const x = g.X0+(j+.5)*g.PAS, z = g.Z0+(i+.5)*g.PAS; let sd;
      if (LN) { let dm = 1e9, kb = 0, tb = 0, sg = 1;
        for (let k = 0; k+1 < LN.length; k++) { const [a, b] = LN[k], [e, h] = LN[k+1], u = e-a, v = h-b, ll = u*u+v*v || 1e-12, t = cl(((x-a)*u+(z-b)*v)/ll, 0, 1), d = Math.hypot(x-a-t*u, z-b-t*v); if (d < dm) { dm = d; kb = k; tb = t; const l = Math.sqrt(ll); sg = ((x-a-t*u)*v-(z-b-t*v)*u)/l; } }
        const dmm = dm*S, w = sg > 0 ? (dmm <= BA ? 1 : dmm < BA+FO ? 1-sm((dmm-BA)/FO) : 0) : (dmm <= IN ? 1 : dmm < IN+1 ? 1-sm(dmm-IN) : 0); if (w <= 0) continue;
        const hh = T.haut[kb]+(T.haut[kb+1]-T.haut[kb])*tb; g.cell(q, y, (hh-SO)/S-.453, w, T); continue; }          // signed distance to the outline, world units, negative inside
      if (CH) { let dm = 1e9; for (let k = 0; k+1 < CH.length; k++) { const [a, b] = CH[k], [e, h] = CH[k+1], u = e-a, v = h-b, t = cl(((x-a)*u+(z-b)*v)/(u*u+v*v || 1e-12), 0, 1); dm = Math.min(dm, Math.hypot(x-a-t*u, z-b-t*v)); } sd = dm-hw; } else if (P) { let dm = 1e9, ins = false; for (let k = 0; k < P.length; k++) { const [a, b] = P[k], [e, h] = P[(k+1)%P.length], u = e-a, v = h-b, t = cl(((x-a)*u+(z-b)*v)/(u*u+v*v), 0, 1); dm = Math.min(dm, Math.hypot(x-a-t*u, z-b-t*v)); if (b > z !== h > z && x < (e-a)*(z-b)/(h-b)+a) ins = !ins; } sd = ins ? -dm : dm; } else sd = Math.hypot(x-c[0], z-c[1])-r;
      const w = sd <= 0 ? 1 : f > 0 && sd < f ? 1-sm(sd/f) : 0; if (w <= 0) continue;
      if (T.op === 'matiere') { g.cell(q, 0, 0, w, T); continue; }
      let to;
      if (T.op === 'flat') to = T.h/S-.453; else if (T.op === 'ramp') { const t = cl(((x-ax)*ux+(z-az)*uz)/uu, 0, 1); to = (R.a+(R.b-R.a)*t)/S-.453; } else if (T.op === 'lower') to = y-T.d/S; else if (T.op === 'raise') to = y+T.d/S; else continue;
      if (T.bruit) { const [am, la] = T.bruit, u = x*S/la, v = z*S/la, a = Math.floor(u), b = Math.floor(v), hh = (p, r) => { const k = Math.sin(p*127.1+r*311.7+(T.graine ?? 1)*74.7)*43758.5453; return k-Math.floor(k); }, e = t => t*t*(3-2*t), fu = e(u-a), fv = e(v-b); to += am/S*((hh(a, b)*(1-fu)+hh(a+1, b)*fu)*(1-fv)+(hh(a, b+1)*(1-fu)+hh(a+1, b+1)*fu)*fv-.5)*2; }
      g.cell(q, y, to, w, T);
    }
    return [ia, ib, ja, jb];
  };
  const gT = { X0: m.X0, Z0: m.Z0, PAS: m.PAS, n: m.n, A: Af, cell(q, y, to, w, T) { mask[q] = 1; if (T.monte && to < y) return; const n = y+(to-y)*w; Af[q] = n; H[q] = cl(Math.round((n-m.h0)/m.hk), 0, 65535); } };
  const gP = PL && { X0: PL.X0, Z0: PL.Z0, PAS: PL.PAS, n: PL.n, A: PL.d, valid: v => v < 5, cell(q, y, to, w, T) { if (T.op === 'pied') { PL.d[q] = 99; return; } if (to > y || T.op === 'lower') PL.d[q] = y+(to-y)*w; } };          // the wall-foot ceiling is raised too, otherwise it clamps the stamped ground back
  // material stamp : overrides the painted masks (d.ma, RGBA bytes) in the shape. ma.x = grass keeps slopes (rock threshold), ma.y = bare earth, ma.z = fresh-grass/moss tint, ma.w = paving
  const MAT = { pave: [0, 0, 0, 255], herbe: [255, 0, 90, 0], terre: [0, 255, 0, 0], roche: [0, 0, 0, 0] }, MA = d.ma;
  const gM = { X0: m.X0, Z0: m.Z0, PAS: m.PAS, n: m.n, A: Af, cell(q, y, to, w, T) { const v = MAT[T.matiere]; if (!v) return; for (let k = 0; k < 4; k++) MA[4*q+k] = Math.round(MA[4*q+k]+(v[k]-MA[4*q+k])*w); } };
  // R071 : hillside reshaped between the castle and the stadium (outils/relief_r071.py) : metres added to the ground, before the stamps ; the floor ceiling is left alone
  const RL = await fetch('relief.json').then(r => r.ok ? r.json() : null, () => null), RB = RL && await fetch('relief.bin').then(r => r.ok ? r.arrayBuffer() : null, () => null);
  d.strates = [...(RL?.strates ?? []), ...(RL?.sans_blocs ?? [])];
  if (RB) { const D = new Float32Array(RB), [a, b] = RL.n; for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const v = D[i*b+j]; if (!v) continue; const q = (RL.i0+i)*nx+RL.j0+j; gT.cell(q, Af[q], Af[q]+v/S, 1, {}); const x = m.X0+(RL.j0+j+.5)*m.PAS, z = m.Z0+(RL.i0+i+.5)*m.PAS; if (Math.abs(v) > .15 && x > .98 && (RL.strates ?? []).some(P => dansPoly(P, x, z))) { MA[4*q] = Math.max(MA[4*q], 235); MA[4*q+2] = Math.min(MA[4*q+2], 40); } if (v > .3) for (const [x0, x1, z0, z1] of RL.herbe ?? []) if (x > x0 && x < x1 && z > z0 && z < z1) MA[4*q] *= 1-Math.min(1, (v-.3)/.8); } i0 = RL.i0; i1 = RL.i0+a-1; j0 = RL.j0; j1 = RL.j0+b-1; }
  for (const [x0, x1, z0, z1] of [[.830, .892, .668, .775]]) for (let i = Math.floor((z0-m.Z0)/m.PAS); i < (z1-m.Z0)/m.PAS; i++) for (let j = Math.floor((x0-m.X0)/m.PAS); j < (x1-m.X0)/m.PAS; j++) MA[4*(i*nx+j)] = 0;          // lower end of the paved road : the little bank was regraded (outils/sol_incongrus4.py), no rock mask left on it (user, 22/12)
  for (const T of J.tampons) { if (T.actif === false) continue; if (T.op === 'matiere') { passe(T, gM); continue; } const [ia, ib, ja, jb] = T.cible === 'plafond' ? [nz, -1, nx, -1] : passe(T, gT); i0 = Math.min(i0, ia); i1 = Math.max(i1, ib); j0 = Math.min(j0, ja); j1 = Math.max(j1, jb); if (gP && T.plafond !== false) passe(T, gP); }
  if (i1 < 0) return;
  if (gP && U.uPl.value) U.uPl.value.needsUpdate = true;
  d.tamp = { mask, A: Af.slice() };
  i0 = Math.max(0, i0-2); i1 = Math.min(nz-1, i1+2); j0 = Math.max(0, j0-2); j1 = Math.min(nx-1, j1+2);          // normals of the touched area, plain central differences
  for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const q = i*nx+j, a = Math.max(0, j-1), b = Math.min(nx-1, j+1), c = Math.max(0, i-1), e = Math.min(nz-1, i+1), gx = (Af[i*nx+b]-Af[i*nx+a])/((b-a)*m.PAS), gz = (Af[e*nx+j]-Af[c*nx+j])/((e-c)*m.PAS), l = 127.5/Math.hypot(gx, 1, gz); no[4*q] = 128-gx*l; no[4*q+1] = 128+l; no[4*q+2] = 128-gz*l; }
}
// rabatEmprise lowers ground cells inside the built footprint ; where a stamp set the ground, its value is put back (otherwise a saw-tooth appears along the wall foot)
function restaureTampons(d) { const T = d.tamp; if (!T) return; for (let q = 0; q < T.mask.length; q++) if (T.mask[q]) d.Af[q] = T.A[q]; }
// R013: no road painted on the terrain any more, the roads are modelled (zones/routes.py, zones/cabane.py, zones/chatelet.py). Bare earth becomes grass outside the modelled ground ; the surroundings of the stadium keep theirs. The trees still read the original masks, so none grows on a road
function sansRoutes(ma, m) {
  const o = ma.slice(), [nz, nx] = m.n;
  for (let i = Math.max(0, Math.round((-.66-m.Z0)/m.PAS)); i < nz; i++) for (let j = 0; j < nx; j++) { const q = 4*(i*nx+j), t = o[q+1]; if (!t || dansSolBleu(m.X0+(j+.5)*m.PAS, m.Z0+(i+.5)*m.PAS)) continue; o[q+1] = 0; o[q] = Math.max(o[q], t); }
  return o;
}
export async function chargeTerrain(nom, renderer) {
  await chargeEmprise(); const D = `../output/terrain/${nom}/`, m = await lit(D + 'meta.json'), d = await demandeTerrain(D + m.fichier, m), H = (await tampons(m, d), d.H), SB = await chargeSolBleu(), [nz, nx] = m.n, G = new THREE.Group(); G.name = 'terrain';
  d.ma0 = d.ma; d.ma = sansRoutes(d.ma, m);
  const tN = donnee(d.no, m.n), tM = donnee(d.ma, m.n), tB = donnee(d.sb, m.n); for (const t of [tN, tM, tB]) { await tour(); renderer.initTexture(t); }
  const AF = (await fetch('tree_fixes.json', { cache: 'no-store' }).then(r => r.ok ? r.json() : null, () => null))?.film?.arbres ?? [], tF = feuilles(m, d.arbres, d.foret, Float32Array.from(AF.flatMap(([x, z, H, R, k]) => [x, z, 0, H, R, k === 1 ? 1 : 0, 0]))), uc = { uNor: { value: tN }, uMas: { value: tM }, uBois: { value: tB }, uFeu: { value: tF }, uPav: { value: await imagePav() }, uPavC: { value: new THREE.Vector4(...CADRE_PAV) }, uCadre: { value: new THREE.Vector4(m.X0, m.Z0, nx*m.PAS, nz*m.PAS) } }; U.uLumCadre.value.copy(uc.uCadre.value);
  const TH = [], reel = (A, n) => { const t = new THREE.DataTexture(A, n[1], n[0], THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; TH.push(t); return t; }, g1 = m.loin1, g2 = m.loin2, Af = d.Af; rabatEmprise(Af, m); restaureTampons(d); enfonceTerrain(m, d);
  const A1 = d.A1, A2 = d.A2, u0 = (g, A, t) => ({ uH: { value: reel(A, g.n) }, uGr: { value: new THREE.Vector4(g.X0, g.Z0, g.PAS, 0) }, ...(t ? { uTrou: { value: new THREE.Vector4(...t) }, uNl: { value: normLoin(A, g, couvert(g, [d.foret, d.arbres])) }, uNlC: { value: new THREE.Vector4(g.X0, g.Z0, g.n[1]*g.PAS, g.n[0]*g.PAS) } } : {}) }), X1 = m.X0+nx*m.PAS, Z1 = m.Z0+nz*m.PAS, t1 = [m.X0+.025, X1-.025, m.Z0+.025, Z1-.025], t2 = [g1.X0+.05, g1.X0+g1.n[1]*g1.PAS-.05, g1.Z0+.05, g1.Z0+g1.n[0]*g1.PAS-.05];
  const a0 = u0(m, Af), a1 = u0(g1, A1, t1), a2 = u0(g2, A2, t2), mp = ombre8(matiere(false, { ...uc, ...a0, uNl: a1.uNl, uNlC: a1.uNlC })), m1 = matiere(true, a1), m2 = matiere(true, a2); const NV = niveauxTuiles(m, Af), NF = FAC ? NV : null; G.add(...tuiles(m, Af, mp, a0, null, true, FAC ? (t => NV.niv[(t.I/T)*NV.nc+t.J/T]) : 2)); await trame(); G.add(...tuiles(g1, A1, m1, a1, t1, false, 1)); await trame(); G.add(...tuiles(g2, A2, m2, a2, t2, false, 2)); for (const t of TH) { await tour(); renderer.initTexture(t); }
  const hauteurF0 = (x, z) => { const i = Math.floor((z-m.Z0)/m.PAS), j = Math.floor((x-m.X0)/m.PAS); if (i >= 0 && j >= 0 && i < nz && j < nx) return m.h0+m.hk*H[i*nx+j]; const A = A1, a = Math.floor((z-g1.Z0)/g1.PAS), b = Math.floor((x-g1.X0)/g1.PAS); if (a >= 0 && b >= 0 && a < g1.n[0] && b < g1.n[1]) return A[a*g1.n[1]+b];
    const u = (x-g2.X0)/g2.PAS-.5, v = (z-g2.Z0)/g2.PAS-.5, p = Math.floor(u), q = Math.floor(v), N2 = g2.n[1]; if (p < 0 || q < 0 || p+1 >= N2 || q+1 >= g2.n[0]) return Y_LAC; const e = u-p, f = v-q, o = q*N2+p; return (A2[o]*(1-e)+A2[o+1]*e)*(1-f)+(A2[o+N2]*(1-e)+A2[o+N2+1]*e)*f; };          // beyond the first distant grid (x > 3.3) : second grid ; the lake level was returned there, so the trees of the wood stood under the hill
  const hauteurF = (x, z) => hauteurSol(x, z, hauteurF0(x, z)); const hauteur = FAC ? hauteurGrossiere(m, Af, NV, hauteurF) : hauteurF; if (FAC) controleRaccord(m, g1, A1, hauteur, hauteurF); const rayon = r => { const o = r.origin, d = r.direction; let t = .002, p = 0; for (let i = 0; i < 4000 && t < 12; i++) { const e = o.y+d.y*t-hauteur(o.x+d.x*t, o.z+d.z*t); if (e < 0) { let a = p, b = t; for (let k = 0; k < 14; k++) { const c = (a+b)/2; o.y+d.y*c < hauteur(o.x+d.x*c, o.z+d.z*c) ? b = c : a = c; } return { distance: b, point: o.clone().addScaledVector(d, b) }; } p = t; t += Math.max(.0015, e*.35); } return null; };
  const dess = SB && hauteursSolBleu(), tMS = dess && donnee(masquesSolBleu(d.ma, etatSol().PL), m.n), mSB = dess && matiere(false, { ...uc, ...u0(m, dess), uNl: a1.uNl, uNlC: a1.uNlC, uMas: { value: tMS }, uSolMod: { value: 1 } }), solBleu = mSB ? maillageSolBleu(mSB) : null; if (solBleu) renderer.initTexture(TH[TH.length-1]);
  return { strates: d.strates ?? [], solBleu, groupe: G, meta: m, hauteur, hauteurFine: hauteurF, rayon, arbres: d.arbres, foret: d.foret, masques: { D: d.ma0, m }, libere() { if (solBleu) { solBleu.removeFromParent(); solBleu.geometry.dispose(); mSB.dispose(); tMS.dispose(); } G.removeFromParent(); for (const o of G.children) { for (const k of ['position', 'normal']) o.geometry.deleteAttribute(k); o.geometry.setIndex(null); o.geometry.dispose(); } [tN, tM, tB, tF, mp, m1, m2, a1.uNl.value, a2.uNl.value, ...TH].forEach(x => x.dispose()); } };
}
// ---- lac : reflet plan + rides
export class Lac {
  constructor(scene) {
    this.rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, samples: 2 }); this.cam = new THREE.PerspectiveCamera(); this.mat4 = new THREE.Matrix4(); this.scene = scene; const n = 256, d = new Uint8Array(n*n*4), O = [], al = (() => { let s = 7; return () => (s = s*16807%2147483647)/2147483647; })();
    for (let i = 0; i < 46; i++) { const a = al()*6.283, k = 2+al()**1.6*26; O.push([Math.round(Math.cos(a)*k), Math.round(Math.sin(a)*k), al()*6.283, .9/(k**.75)]); } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let gx = 0, gy = 0; for (const [a, b, p, A] of O) { const c = Math.cos((a*x+b*y)/n*6.283+p)*A; gx += a*c; gy += b*c; } const o = 4*(y*n+x); d[o] = 128+gx*5.5; d[o+1] = 128+gy*5.5; d[o+2] = 255; d[o+3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    const ql = new URLSearchParams(location.search).get('lac'); this.rive = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RedFormat); this.rive.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...U, uRef: { value: this.rt.texture }, uMat: { value: this.mat4 }, uRides: { value: t }, uRive: { value: this.rive }, uRiveC: { value: new THREE.Vector4(0, 0, 1, 1) }, uSansRef: { value: 0 }, uVague: { value: ql === 'ondule' ? 1 : 0 }, uGel, uGivre }, vertexShader: `varying vec3 vP;varying vec4 vR;uniform mat4 uMat;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vR=uMat*vec4(vP,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      // model-style water: plain resin, lighter toward the shore, simple reflection; ?lac=plat: mirror without ripples; otherwise a few large slow undulations (swell of 25 to 60 m)
      fragmentShader: `varying vec3 vP;varying vec4 vR;uniform sampler2D uRef,uRides,uRive;uniform vec4 uRiveC;uniform float uVague,uGel,uGivre,uSansRef;` + BRUIT + CIEL + `
` + `
// pluie (météo) : anneaux qui s'ouvrent sur une grille de 1,6 m ; pente seulement, donc l'eau reste plate et unie de loin
vec2 anneaux(vec2 q,float t){vec2 c=floor(q/1.6),f=q/1.6-c-.5-(vec2(h2(c),h2(c+7.))-.5)*.5;float ph=fract(t*.55+h2(c+3.)),l=length(f),e=l-ph*.42;return f/max(l,1e-3)*exp(-e*e*900.)*(1.-ph)*.5;}
void main(){vec3 r=vP-cameraPosition;float d=length(r);vec3 v=r/d;vec2 q=vP.xz*293.;float t=uTemps;
 float ri=texture2D(uRive,(vP.xz-uRiveC.xy)/uRiveC.zw).r*60.;          // mètres jusqu'à la rive
 vec2 n=(1.-uGel)*((texture2D(uRides,q/61.+vec2(t*.0021,t*.0013)).xy-.5)*.6+(texture2D(uRides,q.yx/157.+vec2(-t*.0009,t*.0007)).xy-.5))*.10*uVague*smoothstep(1.,8.,ri);
 if(uPluie>0.)n+=anneaux(q,t)*uPluie*(1.-smoothstep(.08,.35,d))*smoothstep(1.,4.,ri);vec3 N=normalize(vec3(n.x,1.,n.y));float co=max(dot(-v,N),0.02),F=.02+.6*pow(1.-co,5.);F=mix(F,.25,smoothstep(1.5,7.,d)*.3);
 vec2 uv=vR.xy/vR.w+n*vec2(.05,.10);vec3 R=uSansRef>.5?mix(uHorizon,uZenith,.6)*.22:min(dec(texture2D(uRef,clamp(uv,.002,.998)).rgb),vec3(1.6))*mix(.38,.85,uNuit);          // soleil du reflet plafonné : pas de tache éblouissante          // eau profonde : reflet gardé mais assourdi
 vec3 eau=mix(vec3(.034,.078,.074),vec3(.006,.020,.024),smoothstep(1.,20.,ri));{float en=bruit2(q*.010+vec2(t*.006,0.))*.6+bruit2(q*.028-vec2(0.,t*.008))*.4;eau*=mix(.90,1.35,smoothstep(.25,.75,en));}          // the Black Lake : stays dark, slow inky veils give it depth from above
          // lac profond : bleu-vert presque noir au large, éclairci sur une bande étroite le long de la rive, aucun fond visible
  eau=mix(eau,mix(vec3(.100,.140,.160),vec3(.030,.052,.066),smoothstep(2.,45.,ri)),uGivre);          // hiver : eau plus froide, ardoise bleutée
 float gm=smoothstep(.25,.75,uCouvert)*smoothstep(.2,.8,uNeige)*(1.-uGel);          // ciel couvert et neige (lumière du moment, jamais la caméra) : eau grise et mate, écume claire le long de la rive
 vec3 lu=uAmbHaut*.9+uDirect*.35*max(uAstre.y,0.);eau=mix(eau,vec3(.30,.32,.33)*mix(1.,.8,smoothstep(2.,30.,ri)),gm);F*=mix(1.,.3,gm);
 vec3 fond=eau*lu+uProf*(1.-uGel)*(uHorizon*.16+uZenith*.10)*mix(.12,1.,smoothstep(.55,.05,co));vec3 c=mix(fond,R,F);float fo=smoothstep(9.,2.,ri+(bruit2(q*.09)-.5)*7.+(bruit2(q*.6+4.)-.5)*1.5)*gm*(1.-uGivre);c=mix(c,vec3(.80,.83,.85)*lu*1.6,fo*.85);
  if(uGivre>0.){          // givre : liseré blanc contre la rive, puis pellicule de glace mince, translucide, qui se fond vers l'eau libre ; largeur variable, ni plaque ni fissure
   float g1=bruit2(q*.022+11.),g2=bruit2(q*.12+3.),g4=bruit2(q*.37+8.),pf=1.-smoothstep(.6,2.2,d),g3=mix(.5,bruit2(q*1.1),pf);float la=mix(4.,30.,smoothstep(.2,.8,g1)),bo=ri+(g2-.5)*9.+(g4-.5)*3.5*pf;
   float ne=.6+fwidth(bo),pe=smoothstep(la+ne,la-ne,bo),ep=smoothstep(la,la*.2,bo),li=smoothstep(4.+ne,4.-ne,ri+(g2-.5)*4.+(g4-.5)*2.*pf);vec3 lg=uAmbHaut*.85+uDirect*.75*max(uAstre.y,0.);
   vec3 gl=mix(vec3(.34,.45,.52),vec3(.68,.75,.80),ep)*(.95+.1*g3)*lg+R*.18;float ou=smoothstep(la+26.,la,bo)*.16;          // ou : voile de givre au large de la pellicule
   c=mix(c,gl,max(pe*mix(.42,.80,ep),ou)*uGivre);c=mix(c,vec3(.87,.90,.93)*(.95+.1*g3)*lg,li*.95*uGivre);}
 if(uGel>0.){vec3 ic=mix(vec3(.66,.73,.78),vec3(.56,.63,.69),smoothstep(4.,60.,ri));          // glace unie et mate, un peu plus sombre au large, aucune plaque ni fissure
  ic=mix(ic,vec3(.86,.88,.90),smoothstep(6.,1.,ri)*.85);ic=mix(ic,vec3(dot(ic,vec3(.333)))*.96,.4);          // neige poudreuse douce sur la bande de rive
  vec3 lg=uAmbHaut*.85+uDirect*.75*max(uAstre.y,0.);vec3 cg=ic*lg+cielBas(reflect(v,vec3(0.,1.,0.)))*.12*pow(1.-co,5.);c=mix(c,cg,uGel);}
 vec3 H=normalize(uAstre-v);c+=(1.-uGel)*uDirect*pow(max(dot(N,H),0.),mix(900.,160.,uVague))*mix(.22,.5,uVague)*(1.-uCouvert)*smoothstep(.0,.05,uAstre.y);
 gl_FragColor=vec4(cod(brume(c,r,cameraPosition.y)),1.);}` });
    this.o = null;
  }
  forme(contour) {          // widened lake outline: the shores pass over it
    const n = contour.length, A = contour.reduce((s, p, i) => { const q = contour[(i+1)%n]; return s+p[0]*q[1]-q[0]*p[1]; }, 0) > 0 ? 1 : -1, s = new THREE.Shape(contour.map((p, i) => { const a = contour[(i+n-1)%n], b = contour[(i+1)%n], x = b[0]-a[0], z = b[1]-a[1], l = Math.hypot(x, z) || 1; return new THREE.Vector2(p[0]+A*z/l*.05, -(p[1]-A*x/l*.05)); }));
    { const X = contour.map(p => p[0]), Z = contour.map(p => p[1]), x0 = Math.min(...X)-.01, z0 = Math.min(...Z)-.01, w = Math.max(...X)+.01-x0, h = Math.max(...Z)+.01-z0, N = Math.min(1024, Math.max(128, Math.round(w/.016))), NZ = Math.min(1024, Math.max(128, Math.round(h/.016))), d = new Uint8Array(N*NZ), D = 60/293;          // distance to the shore (0 to 60 m), computed once ; about 5 m per cell
      const E = contour.map((p, k) => [...p, ...contour[(k+1)%n]]);
      for (let i = 0; i < NZ; i++) { const z = z0+(i+.5)/NZ*h, P = E.filter(e => Math.min(e[1], e[3]) < z+D && Math.max(e[1], e[3]) > z-D); for (let j = 0; j < N; j++) { const x = x0+(j+.5)/N*w; let m = 9, de = false; for (const [a, b, c, e] of P) { const u = c-a, v = e-b, t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v || 1))); m = Math.min(m, (x-a-t*u)**2+(z-b-t*v)**2); if (b > z !== e > z && x < u*(z-b)/(e-b)+a) de = !de; } d[i*N+j] = de ? Math.min(255, Math.sqrt(m)*293/60*255) : 0; } }
      this.rive.dispose(); this.rive = new THREE.DataTexture(d, N, NZ, THREE.RedFormat); this.rive.magFilter = this.rive.minFilter = THREE.LinearFilter; this.rive.unpackAlignment = 1; this.rive.needsUpdate = true; this.mat.uniforms.uRive.value = this.rive; this.mat.uniforms.uRiveC.value.set(x0, z0, w, h); }
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI/2); if (this.o) { this.o.geometry.dispose(); this.o.geometry = g; } else { this.o = new THREE.Mesh(g, this.mat); this.o.position.y = Y_LAC; this.o.renderOrder = 10; this.scene.add(this.o); } this.o.updateMatrixWorld(); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  taille(w, h) { this.mat.uniforms.uSansRef.value = w > 0 ? 0 : 1; this.rt.setSize(Math.max(8, Math.round(w)), Math.max(8, Math.round(h))); }
  visible(cam) { if (!this.o || cam.position.y < Y_LAC+1e-4) return false; const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return f.intersectsBox(new THREE.Box3().copy(this.o.geometry.boundingBox).translate(this.o.position)); }
  camera(cam) { const c = this.cam, dir = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); cam.getWorldDirection(dir); const my = v => v.set(v.x, 2*Y_LAC-v.y, v.z); q.copy(cam.position).add(dir); c.position.copy(my(cam.position.clone())); c.up.set(up.x, -up.y, up.z); c.lookAt(my(q)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.matrixWorldInverse.copy(c.matrixWorld).invert(); return c; }
  reflet(renderer, scene, cam, cache) {
    if (!this.visible(cam)) return; const c = this.camera(cam);
    this.mat4.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y_LAC+.0002).applyMatrix4(c.matrixWorldInverse), P = c.projectionMatrix, e = P.elements, k = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), Q = new THREE.Vector4((Math.sign(k.x)+e[8])/e[0], (Math.sign(k.y)+e[9])/e[5], -1, (1+e[10])/e[14]); k.multiplyScalar(2/k.dot(Q)); e[2] = k.x; e[6] = k.y; e[10] = k.z+1; e[14] = k.w; c.projectionMatrixInverse.copy(P).invert();
    const vus = cache.map(o => o.visible); cache.forEach(o => o.visible = false); this.o.visible = false; const uc = U.uCoupe.value; if (uc >= 0) U.uCoupe.value = uc*this.rt.width/this.largeur; const r0 = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(r0); U.uCoupe.value = uc; this.o.visible = true; cache.forEach((o, i) => o.visible = vus[i]);
  }
}
