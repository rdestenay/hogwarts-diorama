// Near terrain (variable-detail tiles), distant relief, lake.
import { THREE, U, M, Y_LAC, equipe, lit, BRUIT, CIEL, trame } from './common.js';
import { PATTE } from './art_style.js';
import { FAC, ROCFAC, chargeEmprise, niveauxTuiles, hauteurGrossiere, controleRaccord } from './facet.js';
import { demandeTerrain, tour } from './castle.js';
const T = 64;
// Forbidden Forest (outline from terrain_3d/versions/finale/foret_interdite.json): signed distance to the forest edge, in metres, positive outside; used for the heath in front of the trees and the mossy ground beneath.
const FOR = [[.46, -.82], [.56, -.735], [.66, -.7], [.8, -.76], [.95, -.74], [1.12, -.64], [1.32, -.6], [1.5, -.5], [2.2, -.5], [2.9, -.9], [3.2, -1.7], [3, -3.1], [2, -3.8], [1.1, -3.3], [.6, -2.4], [.42, -1.5]], uLis = { value: (() => { const n = 128, d = new Uint8Array(n*n); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const x = (j+.5)/n*4-.2, z = (i+.5)/n*4-4.2; let m = 9, de = false; FOR.forEach(([a, b], k) => { const [c, e] = FOR[(k+1)%FOR.length], u = c-a, v = e-b, t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v))); m = Math.min(m, Math.hypot(x-a-t*u, z-b-t*v)); if (b > z !== e > z && x < (c-a)*(z-b)/(e-b)+a) de = !de; }); d[i*n+j] = Math.max(0, Math.min(255, 128+(de ? -1 : 1)*m*293)); } const t = new THREE.DataTexture(d, n, n, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; })() };
// Diorama ground: each material is a flat fill with a sharp edge (flocked grass, cut rock, earth, cobblestones, shingle), then the snow from patte.js.
// plans(): the rock is cut into large blocks elongated along the slope, each with a single orientation and a single tone; pixel-sharp edges, no texture.
const FORET = `{float al=(pM.y+.453)*293.;vec2 ce=floor(pM.xz*293./300.);float pa=h33(vec3(ce,3.)).x,pb=h33(vec3(ce,9.)).x;float lim=500.+(pa-.5)*140.-260.*smoothstep(.50,.85,1.-nFc.y);float fo=step(al,lim)*step(.12,pb)*step(.5,nFc.y-.0*ro);vec3 fc=mix(P_SAPIN,vec3(.045,.075,.03),.6)*(1.2+.5*hF);fc=mix(fc,vec3(.16,.085,.035)*(.9+.2*hF),.75*uSaison.z*step(.5,pa));c=mix(c,fc,fo*(1.-ro*0.));}`;
const COUL = PATTE + `
uniform float uFacet;uniform sampler2D uPl;uniform vec4 uPlC;uniform sampler2D uLumSol,uLis;uniform vec4 uLumCadre;varying vec3 vNm;vec3 nS,nR;float ocS=1.;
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
 vec4 ma=texture2D(uMas,uv),sb=texture2D(uBois,uv);float bo=sb.r,ri=sb.g,eb=sb.b;vec2 ub=min(uv,1.-uv)*uCadre.zw;float bl=smoothstep(.03,.30,min(ub.x,ub.y));pr*=bl;bl*=1.-smoothstep(3.,4.5,di);          // bl : 0 au bord de la map proche, où l'aspect rejoint celui du lointain
`;
const LOIN = `nS=normalize(texture2D(uNl,(pM.xz-uNlC.xy)/uNlC.zw).xyz*2.-1.);          // normale lue dans une map calée sur le monde, jamais celle des sommets : rien ne change quand une tuile change de pas
 vec4 ma=vec4(0.);float oc=1.,bo=.5*smoothstep(.35,.6,bt(q*.004,.004)),ri=smoothstep(.02,.0,pM.y+.453)*.6,eb=0.,pr=0.;const float bl=0.;vec3 nB=nS;`;
const matiere = (loin, uc) => equipe(new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, name: 'terrain', shadowSide: THREE.DoubleSide }), loin ? 'te_l' : 'te_p', { vNormale: 'objectNormal=vec3(0.,1.,0.);', uniforms: { ...uc, uLis, uLodF }, vPars: 'uniform sampler2D uPl;uniform vec4 uPlC;uniform float uFacet;varying vec3 vNm;float hOm;' + vTuile + 'attribute float aP;uniform float uLodF;', vCorps: cTuile + (loin ? '' : oTuile) + (loin ? nTuile : 'vNm=vec3(0.,1.,0.);'),
  fPars: COUL + (loin ? 'uniform vec4 uTrou,uNlC;uniform sampler2D uNl;' : 'uniform sampler2D uNor,uMas,uBois,uFeu;uniform vec4 uCadre;'),
  couleur: (loin ? 'if(pM.x>uTrou.x&&pM.x<uTrou.y&&pM.z>uTrou.z&&pM.z<uTrou.w)discard;' : '') + `vec3 q=pM*293.;float di=length(relM),px=max(length(dFdx(q)),length(dFdy(q)));fpI=max(di*293.*length(dFdx(normalize(relM))),1e-4);pxG=px;` + (loin ? LOIN : PROCHE) + `
 vec3 nFc=normalize(cross(dFdx(pM),dFdy(pM)));nFc=nFc.y<0.?-nFc:nFc;float hF=h33(floor(nFc*6.+.5)+3.).x;
 if(uFacet>.5){nS=nFc;nB=nFc;pr=0.;oc=1.;if(pM.y>texture2D(uPl,(pM.xz-uPlC.xy)/uPlC.zw).r+.00132)discard;}
`+`
 float g1=bt(q*.035,.035)-.5,g2=bt(q*.12+3.,.12)-.5,G=bt(q*.02+3.,.02);float g=g1*.7+g2*.3;
${loin ? ' vec3 B=vec3(.5),nT=nB;' : ` vec3 tb=vec3(17.,27.,17.),o1,o2;vec2 pl=plans((q+vec3(0.,q.x*.16-q.z*.1,0.)+g1*4.)/tb,17.,px,o1,o2);vec3 b1=h33(floor(o1)+7.),b2=h33(floor(o2)+7.),B=mix(b2,b1,pl.x);
 // orientation lue au centre du bloc : une seule lumière par face
 vec3 n1=textureLod(uNor,(o1.xz*tb.xz/293.-uCadre.xy)/uCadre.zw,4.).xyz*2.-1.,n2=textureLod(uNor,(o2.xz*tb.xz/293.-uCadre.xy)/uCadre.zw,4.).xyz*2.-1.;
 vec3 nT=normalize(mix(n2+(b2-.5)*vec3(.5,.25,.5),n1+(b1-.5)*vec3(.5,.25,.5),pl.x));nT=normalize(mix(nB,nT,mix(.15,.5,bl)*smoothstep(.50,.80,dot(nB,normalize(nT)))));
 `}
 // roche
vec3 rc=mix(P_ROCHE_S,P_ROCHE*1.12,clamp(.55+(B.x-.5)*.35*bl+(oc-.85)*.9+(G-.5)*.5,0.,1.));rc*=vec3(.76,.87,1.0)*.9;if(uFacet>.5)rc=${ROCFAC}*(.88+.24*hF)*mix(vec3(.92,.95,1.),vec3(1.03),smoothstep(-.1,.9,nFc.y));          // roche plus grise et plus froide que la pierre du château : il se détache          // un ton par bloc, rien d'autre : ni strate, ni tache, ni dégradé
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
 ${loin ? '' : 'vec2 oc2,dl=dalles((q.xz+g1*1.2)/2.1,2.1,oc2);'}float lf=texture2D(uLis,(pM.xz+vec2(.2,4.2))/4.).r*255.-128.;vec2 lq=abs(pM.xz-vec2(1.8,-2.2));lf=mix(lf,120.,step(1.97,max(lq.x,lq.y)));
 // lande à l'orée de la forêt interdite : mousse, herbe sèche dorée, bruyère par touffes, pierres plates ; dessous, mousse sombre
 {float la=smoothstep(48.,28.,lf+g*30.)*(1.-ma.z),se=bt(q*.085+31.,.085)+g2*.16,br=bt(q*.07+57.,.07);vec3 ln=mix(vec3(.112,.118,.046),vec3(.205,.155,.072),smoothstep(.46,.46+max(.06,px*.03),se));
 ln=mix(ln,vec3(.185,.112,.112),smoothstep(.64,.70,br)*.45);he=mix(he,ln*mix(vec3(1.),ts,.5),la);he=mix(he,vec3(.050,.058,.028),smoothstep(6.,-8.,lf+g*16.)*.9);}
 // bord herbe / roche : l'herbe garde les replats et les fissures
 float vr=(mix(.86-.045*uFacet,.95,ma.x)-nB.y+pr*.2)*6.+(G-.5)*1.2*(1.-uFacet)-ma.z*3.;float ro=uFacet>.5?step(0.,vr):smoothstep(-.7,.7,vr);
 if(uFacet>.5){vec3 hz=h33(vec3(floor(pM.xz*293./40.),5.));he=mix(P_HERBE_S,P_HERBE,.55)*ts*(.95+.10*hz.x);he=mix(he,vec3(.24,.19,.075)*(.9+.2*hz.y),uSaison.z*.8);}
 vec3 c=mix(he*mix(1.,.62,smoothstep(-.28,-.02,vr)*(1.-ro)),rc,ro);${loin ? FORET : ''}
 // éboulis, terre, pavés, grève
 ${loin ? '' : `vec3 ec=mix(P_ROCHE_S,P_ROCHE*1.1,.45+.3*smoothstep(-.1,.1,g2)*.75);c=mix(c,ec,net(eb-.5+g*.5));
 float ch=ma.y-.45+g*.35;c=mix(c*mix(1.,.72,smoothstep(-.25,-.02,ch)),P_TERRE*(.94+.28*g2)*mix(.8,1.,smoothstep(.0,.2,ch)),net(ch));
 // pavage : dalles de 2 m, herbe dans les joints du bord, terre battue sur les passages
 float fp=ma.w-.5+g*.12-ma.x*.9-smoothstep(.86,.70,nB.y);float bd=smoothstep(.36,.04,fp);
 vec3 pv=P_PAVE*(1.+(dl.x-.5)*.26+.16*(G-.5)),jt=mix(P_PAVE*.58,he*.85,smoothstep(.45-px*.06-1e-4,.45+px*.06+1e-4,bd+g*.7));float jl=.10+.16*bd;
 pv=mix(pv,mix(pv,jt,.9),(1.-smoothstep(jl-max(px,.04)*.5,jl+max(px,.04)*.5,dl.y))*clamp(jl*2.5/px,0.,1.));pv=mix(pv,P_TERRE*(1.+.08*g2),net(ma.y-.5+g*.2));c=mix(c,pv,net(fp));`}
 float hl=(pM.y+.453)*293.;float mo=smoothstep(.45,.10,hl+g*.15);c*=mix(1.,.55,mo);rugosite=mix(1.,.55,mo);          // pas de plage : le sol garde sa teinte jusqu'à l'eau ; seul un liseré humide de quelques dizaines de centimètres au contact
 nR=uFacet>.5?nS:normalize(mix(nS,nT,ro));float ocs=oc*mix(1.,.72,bo*(1.-uFacet));ocS=ocs;
 vec3 nN=normalize(mix(nS,nB,.75)+(B-.5)*.08*ro*bl);vec3 sec=c;c=neigeS(c,q*.25,nN,1.,mix(.50,.56,ro)+pr*.30,9.,rugosite);          // l'hiver la neige couvre tout sauf les vraies parois ; grandes plages, jamais de tache isoléefloat nr=net((hl-.25)*4.);c=mix(sec,c,nr);nvS*=nr;
 diffuseColor.rgb=c;`,
  normale: `vec3 nd=normalize(mix(nR,nS,nvS*.9));normal=normalize((viewMatrix*vec4(nd,0.)).xyz);`,
  sortie: `outgoingLight=(reflectedLight.directDiffuse*mix(1.,ocs,.35)+reflectedLight.indirectDiffuse*ocs)+reflectedLight.directSpecular*(.1+.8*mo);vec2 ul=(pM.xz-uLumCadre.xy)/uLumCadre.zw;vec3 lS=texture2D(uLumSol,ul).rgb;float mL=max(lS.r,lS.g);lS*=mix(1.,mL*mL/(mL*mL+.5),uNeige);outgoingLight+=diffuseColor.rgb*lS/(1.+mL*(.5+2.2*uNeige))*mix(1.9,1.15,uNeige)*uNuit;` });
// Terrain: a single level of detail per map (near at step 4 = 2.3 m, the same as the terrain that carries the shadow; far at step 2 then 4), never a level change when the camera moves.
// Terrain: tiles of T cells instanced, height read from a texture by the graphics processor; one draw call per level of detail (step of 1 to 16 cells), whatever the number of tiles.
export const uBas = { value: .004 };          // the terrain that casts the shadow is lowered slightly: no stripes on itself
const PASN = [1, 2, 4, 8, 16], SEUILS = [60, 200, 560, 1500], PO = 4, GR = {}, uLodF = { value: 1 };
function grille(p) { return GR[p] ??= (() => { const n = T/p+1, m = n-1, P = [], X = [], v = (i, j) => i*n+j; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P.push(i*p, j*p, 0); for (const [a, b] of [[0, -1], [m, -1], [-1, 0], [-1, m]]) for (let i = 0; i < n; i++) P.push((a < 0 ? i : a)*p, (b < 0 ? i : b)*p, Math.sqrt(p)*2.5);
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) X.push(v(i, j), v(i+1, j), v(i+1, j+1), v(i, j), v(i+1, j+1), v(i, j+1)); for (let k = 0; k < m; k++) [[v(0, k), v(0, k+1)], [v(m, k+1), v(m, k)], [v(k+1, 0), v(k, 0)], [v(k, m), v(k+1, m)]].forEach(([a, b], z) => { const r = [[k, k+1], [k+1, k], [k+1, k], [k, k+1]][z], A = n*n+z*n+r[0], B = n*n+z*n+r[1]; X.push(a, b, B, a, B, A); }); return { p: new THREE.BufferAttribute(new Float32Array(P), 3), i: new THREE.BufferAttribute(new Uint16Array(X), 1), k: new THREE.BufferAttribute(new Float32Array(P.length/3).fill(p), 1) }; })(); }
const vTuile = `attribute vec2 aT;uniform highp sampler2D uH;uniform vec4 uGr;float hT(ivec2 a){return texelFetch(uH,clamp(a,ivec2(0),textureSize(uH,0)-1),0).r;}`, cTuile = `ivec2 ta=min(ivec2(aT+position.xy),textureSize(uH,0).yx-1);transformed=vec3(uGr.x+(float(ta.y)+.5)*uGr.z,hT(ta.yx)-position.z*uGr.z,uGr.y+(float(ta.x)+.5)*uGr.z);transformed.y=min(transformed.y,mix(1e3,texture2D(uPl,(transformed.xz-uPlC.xy)/uPlC.zw).r,uFacet));`, nTuile = `vNm=normalize(vec3(hT(ta.yx-ivec2(1,0))-hT(ta.yx+ivec2(1,0)),2.*uGr.z,hT(ta.yx-ivec2(0,1))-hT(ta.yx+ivec2(0,1))));`;
function tuiles(G, A, mat, uG, trou, ombre, fixe) {
  const [nz, nx] = G.n, L = [], v3 = new THREE.Vector3(); for (let I = 0; I < nz-1; I += T) for (let J = 0; J < nx-1; J += T) { let lo = 1e9, hi = -1e9; const a = Math.min(nz-1, I+T), b = Math.min(nx-1, J+T), X = j => G.X0+(j+.5)*G.PAS, Z = i => G.Z0+(i+.5)*G.PAS; if (trou && X(J) > trou[0] && X(b) < trou[1] && Z(I) > trou[2] && Z(a) < trou[3]) continue; for (let i = I; i <= a; i += 2) for (let j = J; j <= b; j += 2) { const h = A[i*nx+j]; if (h < lo) lo = h; if (h > hi) hi = h; } L.push({ I, J, bx: new THREE.Box3(new THREE.Vector3(X(J), lo-G.PAS*3, Z(I)), new THREE.Vector3(X(b), hi+G.PAS, Z(a))) }); }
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
const fr = new THREE.Frustum(), fm = new THREE.Matrix4(), cpt = [0, 0, 0, 0, 0];
export function niveaux(G, cam, f = 1) { uLodF.value = f; { const w = U.uSaison.value.w, s = Math.min(1, Math.max(0, (w-.45)/.4)); uGel.value = s*s*(3-2*s)*(1-uEauLibre.value); } fr.setFromProjectionMatrix(fm.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); for (const m of G.children) { const u = m.userData.tuiles; if (!u) continue; cpt.fill(0); for (const t of u.L) { if (!fr.intersectsBox(t.bx)) continue; const d = t.bx.distanceToPoint(cam.position)/u.P/f, k = (typeof u.fixe === 'function' ? u.fixe(t) : u.fixe) ?? (d < SEUILS[0] ? 0 : d < SEUILS[1] ? 1 : d < SEUILS[2] ? 2 : d < SEUILS[3] ? 3 : 4), a = u.N[k].geometry.attributes.aT; a.array[2*cpt[k]] = t.I; a.array[2*cpt[k]+1] = t.J; cpt[k]++; }
  for (let k = 0; k < 5; k++) { const o = u.N[k], a = o.geometry.attributes.aT; o.visible = cpt[k] > 0; o.geometry.instanceCount = cpt[k]; if (cpt[k]) { a.clearUpdateRanges(); a.addUpdateRange(0, 2*cpt[k]); a.needsUpdate = true; } } } }
// autumn litter: density of dead leaves per 2 m cell on the near map, from the broadleaves (kind 1) of the near trees and of the forest; full at the foot, zero at 4-8 m beyond the crown
function feuilles(m, ...L) { const C = 2/293, nx = Math.ceil(m.n[1]*m.PAS/C), nz = Math.ceil(m.n[0]*m.PAS/C), D = new Float32Array(nx*nz);
  for (const a of L) { if (!a) continue; for (let o = 0; o+6 < a.length; o += 7) { if (Math.round(a[o+5]) !== 1) continue; const x = (a[o]-m.X0)/C, z = (a[o+1]-m.Z0)/C, r = Math.max(a[o+4], 2/293)/C, R = r+(4+4*((o*2654435761>>>0)/4294967296))/2;
    for (let i = Math.max(0, Math.floor(z-R)); i <= Math.min(nz-1, Math.ceil(z+R)); i++) for (let j = Math.max(0, Math.floor(x-R)); j <= Math.min(nx-1, Math.ceil(x+R)); j++) { const d = Math.hypot(j+.5-x, i+.5-z), v = d < r*.5 ? 1 : Math.max(0, 1-(d-r*.5)/(R-r*.5))**1.5; if (v > D[i*nx+j]) D[i*nx+j] = v; } } }
  const b = new Uint8Array(4*nx*nz); for (let k = 0; k < nx*nz; k++) { b[4*k] = D[k]*255; b[4*k+3] = 255; } return donnee(b, [nz, nx]); }
// distant terrain normals, computed once (same differences as the vertices), filtered and reduced by mipmaps
function normLoin(A, g) { const [nz, nx] = g.n, b = new Uint8Array(4*nz*nx), h = (i, j) => A[Math.min(nz-1, Math.max(0, i))*nx+Math.min(nx-1, Math.max(0, j))]; for (let i = 0; i < nz; i++) for (let j = 0; j < nx; j++) { const x = h(i, j-1)-h(i, j+1), y = 2*g.PAS, z = h(i-1, j)-h(i+1, j), l = 127.5/Math.hypot(x, y, z), o = 4*(i*nx+j); b[o] = 127.5+x*l; b[o+1] = 127.5+y*l; b[o+2] = 127.5+z*l; b[o+3] = 255; } return donnee(b, g.n); }
function donnee(b, n, lin = true) { const t = new THREE.DataTexture(b, n[1], n[0], THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; }
export async function chargeTerrain(nom, renderer) {
  await chargeEmprise(); const D = `../output/terrain/${nom}/`, m = await lit(D + 'meta.json'), d = await demandeTerrain(D + m.fichier, m), H = d.H, [nz, nx] = m.n, G = new THREE.Group(); G.name = 'terrain';
  const tN = donnee(d.no, m.n), tM = donnee(d.ma, m.n), tB = donnee(d.sb, m.n); for (const t of [tN, tM, tB]) { await tour(); renderer.initTexture(t); }
  const tF = feuilles(m, d.arbres, d.foret), uc = { uNor: { value: tN }, uMas: { value: tM }, uBois: { value: tB }, uFeu: { value: tF }, uCadre: { value: new THREE.Vector4(m.X0, m.Z0, nx*m.PAS, nz*m.PAS) } }; U.uLumCadre.value.copy(uc.uCadre.value);
  const TH = [], reel = (A, n) => { const t = new THREE.DataTexture(A, n[1], n[0], THREE.RedFormat, THREE.FloatType); t.needsUpdate = true; TH.push(t); return t; }, g1 = m.loin1, g2 = m.loin2, Af = d.Af;
  const A1 = d.A1, A2 = d.A2, u0 = (g, A, t) => ({ uH: { value: reel(A, g.n) }, uGr: { value: new THREE.Vector4(g.X0, g.Z0, g.PAS, 0) }, ...(t ? { uTrou: { value: new THREE.Vector4(...t) }, uNl: { value: normLoin(A, g) }, uNlC: { value: new THREE.Vector4(g.X0, g.Z0, g.n[1]*g.PAS, g.n[0]*g.PAS) } } : {}) }), X1 = m.X0+nx*m.PAS, Z1 = m.Z0+nz*m.PAS, t1 = [m.X0+.025, X1-.025, m.Z0+.025, Z1-.025], t2 = [g1.X0+.05, g1.X0+g1.n[1]*g1.PAS-.05, g1.Z0+.05, g1.Z0+g1.n[0]*g1.PAS-.05];
  const a0 = u0(m, Af), a1 = u0(g1, A1, t1), a2 = u0(g2, A2, t2), mp = ombre8(matiere(false, { ...uc, ...a0 })), m1 = matiere(true, a1), m2 = matiere(true, a2); const NV = niveauxTuiles(m, Af), NF = FAC ? NV : null; G.add(...tuiles(m, Af, mp, a0, null, true, FAC ? (t => NV.niv[(t.I/T)*NV.nc+t.J/T]) : 2)); await trame(); G.add(...tuiles(g1, A1, m1, a1, t1, false, 1)); await trame(); G.add(...tuiles(g2, A2, m2, a2, t2, false, 2)); for (const t of TH) { await tour(); renderer.initTexture(t); }
  const hauteurF = (x, z) => { const i = Math.floor((z-m.Z0)/m.PAS), j = Math.floor((x-m.X0)/m.PAS); if (i >= 0 && j >= 0 && i < nz && j < nx) return m.h0+m.hk*H[i*nx+j]; const A = A1, a = Math.floor((z-g1.Z0)/g1.PAS), b = Math.floor((x-g1.X0)/g1.PAS); return a >= 0 && b >= 0 && a < g1.n[0] && b < g1.n[1] ? A[a*g1.n[1]+b] : Y_LAC; };
  const hauteur = FAC ? hauteurGrossiere(m, Af, NV, hauteurF) : hauteurF; if (FAC) controleRaccord(m, g1, A1, hauteur, hauteurF); const rayon = r => { const o = r.origin, d = r.direction; let t = .002, p = 0; for (let i = 0; i < 4000 && t < 12; i++) { const e = o.y+d.y*t-hauteur(o.x+d.x*t, o.z+d.z*t); if (e < 0) { let a = p, b = t; for (let k = 0; k < 14; k++) { const c = (a+b)/2; o.y+d.y*c < hauteur(o.x+d.x*c, o.z+d.z*c) ? b = c : a = c; } return { distance: b, point: o.clone().addScaledVector(d, b) }; } p = t; t += Math.max(.0015, e*.35); } return null; };
  return { groupe: G, meta: m, hauteur, hauteurFine: hauteurF, rayon, arbres: d.arbres, foret: d.foret, masques: { D: d.ma, m }, libere() { G.removeFromParent(); for (const o of G.children) { for (const k of ['position', 'normal']) o.geometry.deleteAttribute(k); o.geometry.setIndex(null); o.geometry.dispose(); } [tN, tM, tB, tF, mp, m1, m2, a1.uNl.value, a2.uNl.value, ...TH].forEach(x => x.dispose()); } };
}
// ---- lac : reflet plan + rides
export class Lac {
  constructor(scene) {
    this.rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, samples: 2 }); this.cam = new THREE.PerspectiveCamera(); this.mat4 = new THREE.Matrix4(); this.scene = scene; const n = 256, d = new Uint8Array(n*n*4), O = [], al = (() => { let s = 7; return () => (s = s*16807%2147483647)/2147483647; })();
    for (let i = 0; i < 46; i++) { const a = al()*6.283, k = 2+al()**1.6*26; O.push([Math.round(Math.cos(a)*k), Math.round(Math.sin(a)*k), al()*6.283, .9/(k**.75)]); } for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { let gx = 0, gy = 0; for (const [a, b, p, A] of O) { const c = Math.cos((a*x+b*y)/n*6.283+p)*A; gx += a*c; gy += b*c; } const o = 4*(y*n+x); d[o] = 128+gx*5.5; d[o+1] = 128+gy*5.5; d[o+2] = 255; d[o+3] = 255; }
    const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
    const ql = new URLSearchParams(location.search).get('lac'); this.rive = new THREE.DataTexture(new Uint8Array(4), 1, 1, THREE.RedFormat); this.rive.needsUpdate = true;
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...U, uRef: { value: this.rt.texture }, uMat: { value: this.mat4 }, uRides: { value: t }, uRive: { value: this.rive }, uRiveC: { value: new THREE.Vector4(0, 0, 1, 1) }, uVague: { value: ql === 'ondule' ? 1 : 0 }, uGel }, vertexShader: `varying vec3 vP;varying vec4 vR;uniform mat4 uMat;void main(){vP=(modelMatrix*vec4(position,1.)).xyz;vR=uMat*vec4(vP,1.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
      // model-style water: plain resin, lighter toward the shore, simple reflection; ?lac=plat: mirror without ripples; otherwise a few large slow undulations (swell of 25 to 60 m)
      fragmentShader: `varying vec3 vP;varying vec4 vR;uniform sampler2D uRef,uRides,uRive;uniform vec4 uRiveC;uniform float uVague,uGel;` + BRUIT + CIEL + `
` + `
// pluie (météo) : anneaux qui s'ouvrent sur une grille de 1,6 m ; pente seulement, donc l'eau reste plate et unie de loin
vec2 anneaux(vec2 q,float t){vec2 c=floor(q/1.6),f=q/1.6-c-.5-(vec2(h2(c),h2(c+7.))-.5)*.5;float ph=fract(t*.55+h2(c+3.)),l=length(f),e=l-ph*.42;return f/max(l,1e-3)*exp(-e*e*900.)*(1.-ph)*.5;}
void main(){vec3 r=vP-cameraPosition;float d=length(r);vec3 v=r/d;vec2 q=vP.xz*293.;float t=uTemps;
 float ri=texture2D(uRive,(vP.xz-uRiveC.xy)/uRiveC.zw).r*60.;          // mètres jusqu'à la rive
 vec2 n=(1.-uGel)*((texture2D(uRides,q/61.+vec2(t*.0021,t*.0013)).xy-.5)*.6+(texture2D(uRides,q.yx/157.+vec2(-t*.0009,t*.0007)).xy-.5))*.10*uVague*smoothstep(1.,8.,ri);
 if(uPluie>0.)n+=anneaux(q,t)*uPluie*(1.-smoothstep(.08,.35,d))*smoothstep(1.,4.,ri);vec3 N=normalize(vec3(n.x,1.,n.y));float co=max(dot(-v,N),0.02),F=.02+.6*pow(1.-co,5.);F=mix(F,.25,smoothstep(1.5,7.,d)*.3);
 vec2 uv=vR.xy/vR.w+n*vec2(.05,.10);vec3 R=min(dec(texture2D(uRef,clamp(uv,.002,.998)).rgb),vec3(1.6))*.38;          // soleil du reflet plafonné : pas de tache éblouissante          // eau profonde : reflet gardé mais assourdi
 vec3 eau=mix(vec3(.034,.078,.074),vec3(.006,.020,.024),smoothstep(1.,14.,ri));          // lac profond : bleu-vert presque noir au large, éclairci sur une bande étroite le long de la rive, aucun fond visible
 float gm=smoothstep(.25,.75,uCouvert)*smoothstep(.2,.8,uNeige)*(1.-uGel);          // ciel couvert et neige (lumière du moment, jamais la caméra) : eau grise et mate, écume claire le long de la rive
 vec3 lu=uAmbHaut*.9+uDirect*.35*max(uAstre.y,0.);eau=mix(eau,vec3(.30,.32,.33)*mix(1.,.8,smoothstep(2.,30.,ri)),gm);F*=mix(1.,.3,gm);
 vec3 fond=eau*lu;vec3 c=mix(fond,R,F);float fo=smoothstep(9.,2.,ri+(bruit2(q*.09)-.5)*7.+(bruit2(q*.6+4.)-.5)*1.5)*gm;c=mix(c,vec3(.80,.83,.85)*lu*1.6,fo*.85);
 if(uGel>0.){vec3 ic=mix(vec3(.66,.73,.78),vec3(.56,.63,.69),smoothstep(4.,60.,ri));          // glace unie et mate, un peu plus sombre au large, aucune plaque ni fissure
  ic=mix(ic,vec3(.86,.88,.90),smoothstep(6.,1.,ri)*.85);ic=mix(ic,vec3(dot(ic,vec3(.333)))*.96,.4);          // neige poudreuse douce sur la bande de rive
  vec3 lg=uAmbHaut*.85+uDirect*.75*max(uAstre.y,0.);vec3 cg=ic*lg+cielBas(reflect(v,vec3(0.,1.,0.)))*.12*pow(1.-co,5.);c=mix(c,cg,uGel);}
 vec3 H=normalize(uAstre-v);c+=(1.-uGel)*uDirect*pow(max(dot(N,H),0.),mix(900.,160.,uVague))*mix(.22,.5,uVague)*(1.-uCouvert)*smoothstep(.0,.05,uAstre.y);
 gl_FragColor=vec4(cod(brume(c,r,cameraPosition.y)),1.);}` });
    this.o = null;
  }
  forme(contour) {          // widened lake outline: the shores pass over it
    const n = contour.length, A = contour.reduce((s, p, i) => { const q = contour[(i+1)%n]; return s+p[0]*q[1]-q[0]*p[1]; }, 0) > 0 ? 1 : -1, s = new THREE.Shape(contour.map((p, i) => { const a = contour[(i+n-1)%n], b = contour[(i+1)%n], x = b[0]-a[0], z = b[1]-a[1], l = Math.hypot(x, z) || 1; return new THREE.Vector2(p[0]+A*z/l*.05, -(p[1]-A*x/l*.05)); }));
    { const X = contour.map(p => p[0]), Z = contour.map(p => p[1]), x0 = Math.min(...X)-.01, z0 = Math.min(...Z)-.01, w = Math.max(...X)+.01-x0, h = Math.max(...Z)+.01-z0, N = 256, d = new Uint8Array(N*N);          // distance to the shore (0 to 60 m), once
      for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const x = x0+(j+.5)/N*w, z = z0+(i+.5)/N*h; let m = 9, de = false; for (let k = 0; k < n; k++) { const [a, b] = contour[k], [c, e] = contour[(k+1)%n], u = c-a, v = e-b, t = Math.max(0, Math.min(1, ((x-a)*u+(z-b)*v)/(u*u+v*v || 1))); m = Math.min(m, Math.hypot(x-a-t*u, z-b-t*v)); if (b > z !== e > z && x < u*(z-b)/(e-b)+a) de = !de; } d[i*N+j] = de ? Math.min(255, m*293/60*255) : 0; }
      this.rive.dispose(); this.rive = new THREE.DataTexture(d, N, N, THREE.RedFormat); this.rive.magFilter = this.rive.minFilter = THREE.LinearFilter; this.rive.needsUpdate = true; this.mat.uniforms.uRive.value = this.rive; this.mat.uniforms.uRiveC.value.set(x0, z0, w, h); }
    const g = new THREE.ShapeGeometry(s); g.rotateX(-Math.PI/2); if (this.o) { this.o.geometry.dispose(); this.o.geometry = g; } else { this.o = new THREE.Mesh(g, this.mat); this.o.position.y = Y_LAC; this.o.renderOrder = 10; this.scene.add(this.o); } this.o.updateMatrixWorld(); g.computeBoundingBox(); g.computeBoundingSphere();
  }
  taille(w, h) { this.rt.setSize(Math.max(8, Math.round(w)), Math.max(8, Math.round(h))); }
  visible(cam) { if (!this.o || cam.position.y < Y_LAC+1e-4) return false; const f = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); return f.intersectsBox(new THREE.Box3().copy(this.o.geometry.boundingBox).translate(this.o.position)); }
  camera(cam) { const c = this.cam, dir = new THREE.Vector3(), q = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); cam.getWorldDirection(dir); const my = v => v.set(v.x, 2*Y_LAC-v.y, v.z); q.copy(cam.position).add(dir); c.position.copy(my(cam.position.clone())); c.up.set(up.x, -up.y, up.z); c.lookAt(my(q)); c.near = cam.near; c.far = cam.far; c.updateMatrixWorld(); c.projectionMatrix.copy(cam.projectionMatrix); c.matrixWorldInverse.copy(c.matrixWorld).invert(); return c; }
  reflet(renderer, scene, cam, cache) {
    if (!this.visible(cam)) return; const c = this.camera(cam);
    this.mat4.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    const p = new THREE.Plane(new THREE.Vector3(0, 1, 0), -Y_LAC+.0002).applyMatrix4(c.matrixWorldInverse), P = c.projectionMatrix, e = P.elements, k = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), Q = new THREE.Vector4((Math.sign(k.x)+e[8])/e[0], (Math.sign(k.y)+e[9])/e[5], -1, (1+e[10])/e[14]); k.multiplyScalar(2/k.dot(Q)); e[2] = k.x; e[6] = k.y; e[10] = k.z+1; e[14] = k.w; c.projectionMatrixInverse.copy(P).invert();
    const vus = cache.map(o => o.visible); cache.forEach(o => o.visible = false); this.o.visible = false; const uc = U.uCoupe.value; if (uc >= 0) U.uCoupe.value = uc*this.rt.width/this.largeur; const r0 = renderer.getRenderTarget(); renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(r0); U.uCoupe.value = uc; this.o.visible = true; cache.forEach((o, i) => o.visible = vus[i]);
  }
}
