// Uniforms shared by all materials + common shader chunks (noise, sky, mist, snow).
import * as THREE from 'three';
import { moldu, UM } from './muggle.js';
export { THREE };
export const GROTTE = { value: new THREE.Vector4(-21.4, -131.1, -7.4, 0) };          // lanterns of the boats under the ivy of the cave (metres of the viewer) ; w = 1 with the fleet of the scene nuit_barques only (magie.js)
export const M = 1/293, Y_LAC = -.453, CIBLE = new THREE.Vector3(.5, -.15, -.25);
const c3 = () => ({ value: new THREE.Vector3() }), f = (v = 0) => ({ value: v });
export const U = { uTemps: f(), uEclats: f() /* glints of a low sun on the lake, for a film shot that shows them (cameras.js, fourth value of the sun) */, uNuit: f(), uProf: f(), uNoel: f(), uSoir: f() /* 1 at dusk (composed light) */, uNeige: f(), uSaison: { value: new THREE.Vector4(0, 1, 0, 0) }, uChaud: f() /* warmth of the stone on a clear day (ciel.js), ?chaud=0 : none */, uDebut: f() /* 1 = start of autumn of the film (cameras 4 and 5) : leaf colours read on the image */, uFilm: f() /* 1 in a film shot, 0 in free view (ciel.js) : the leaf tints read on the film belong to its early autumn */, uFeuilles: f(1), uHorizon: c3(), uZenith: c3(), uAstre: c3(), uSoleil: c3(), uLune: c3(), uLueur: c3(), uArbreF: f(1) /* share of the sky light kept by the trees in a night shot of the film (CIELN) : 1 everywhere else */, uLacF: f(1) /* same shots : sky seen in the water */, uBrume: f(.05), uAir: f(+(typeof location === 'undefined' ? 1 : (new URLSearchParams(location.search).get('air') ?? 1))), uVallee: f(0), uVoile: f(1) /* pale veil of the slate in the sun, times this in one film shot (cameras.js) */, uCouvert: f(0), uEtoiles: f(0), uCoupe: f(1e9), uOte: { value: new THREE.Vector4(0, 0, 0, 0) }, uAmbHaut: c3(), uAmbBas: c3(), uDirect: c3(),
  uBr: { value: (() => { const d = new Uint8Array(32768); let g = 9; for (let i = 0; i < d.length; i++) { g = g*16807%2147483647; d[i] = g/2147483647*256; } const t = new THREE.Data3DTexture(d, 32, 32, 32); t.format = THREE.RedFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true; return t; })() },          // noise read from a small 3D texture: far cheaper than computing it
  uLumSol: { value: null }, uLumDif: { value: null }, uNappe: f(), uS3: f() /* share of a night film scene (cameras 3 and 1) : its own lamps and lit windows, scene3.js */, uScene: f(), uPl: { value: null }, uPlC: { value: new THREE.Vector4(0, 0, 1, 1) }, uFacet: { value: new URLSearchParams(location.search).get('facette') === '0' ? 0 : 1 }, uLumCadre: { value: new THREE.Vector4(-.7, -1.7, 2.4, 2.7) } }; U.uLumCadreB = U.uLumCadre; Object.assign(U, UM); UM.uMoC.value = U.uLumCadre.value;
// colors are written compressed (c/(1+max)): a very bright sample no longer dominates the MSAA average, so no flickering of the lanterns
export const COD = `vec3 cod(vec3 c){c=clamp(c,0.,60.);return c/(1.+max(c.r,max(c.g,c.b)));}vec3 dec(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.012);}`;
export const BRUIT = COD + `
float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
uniform highp sampler3D uBr;
float bruit(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return texture(uBr,(i+f+.5)/32.,-.5).r;}
float h2(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float bruit2(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
export const CIEL = `
#ifdef SOMMET
#define GRAIN vec2(3.)
#else
#define GRAIN gl_FragCoord.xy
#endif
// ombres des nuages qui passent (météo) : même vent que le ciel
uniform float uChaud,uArbreF,uLacF;uniform vec3 uHorizon,uZenith,uAstre,uSoleil,uLueur,uAmbHaut,uAmbBas,uDirect;uniform float uAir,uBrume,uVallee,uNuit,uNoel,uSoir,uNeige,uTemps,uProf,uCouvert,uMouille,uOmbreN,uDerive,uPluie,uArc,uNuages,uNappe;uniform vec4 uSaison,uEclair,uLumCadreB;uniform sampler2D uLumDif;
vec3 cielBas(vec3 d){float t=pow(clamp(max(d.y,0.)*1.9,0.,1.),.55);vec3 c=mix(uHorizon,uZenith,t);float s=max(dot(d,uSoleil),0.);return c+uLueur*(.45*pow(s,5.)+.5*pow(s,28.))*(1.-.9*uCouvert);}
// night mist lit by the lamps (film camera 3) : low layer following the ground (uLumDif : blurred lamp light, and ground height in alpha), 5 or 10 steps along the part of the ray that runs under its top
vec3 nappe(vec3 c,vec3 r){float l=length(r),h0=.13;if(l<1e-4)return c;float ya=cameraPosition.y,yb=ya+r.y,t0=0.,t1=1.;if(ya>h0){if(yb>=h0)return c;t0=(h0-ya)/r.y;}else if(yb>h0)t1=(h0-ya)/r.y;t0=max(t0,t1-1.6/l);float nb=uNappe>.3?10.:5.,ds=(t1-t0)*l/nb,tr=1.,gr=.22+.56*fract(52.9829*fract(dot(floor(GRAIN),vec2(.06711,.00584))));vec3 s=vec3(0.);
 for(int i=0;i<10;i++){if(float(i)>=nb)break;vec3 p=cameraPosition+r*(t0+(t1-t0)*(float(i)+gr)/nb);vec2 u=(p.xz-uLumCadreB.xy)/uLumCadreB.zw;vec2 b=smoothstep(vec2(0.),vec2(.12),u)*smoothstep(vec2(1.),vec2(.88),u);float k=b.x*b.y;vec4 L=texture2D(uLumDif,u);float y=max(p.y-mix(-.453,L.a,k),0.),d=exp(-y*13.)*4.6*uNappe*k,a=1.-exp(-d*ds);vec3 w=L.rgb*vec3(1.,.80,.82)*exp(-y*11.)*3.6;{float g=max(w.r,w.g);w*=1.9*g/(g+.55)/(1.+.7*g);}s+=tr*a*(w*.88+uHorizon*.45+vec3(.007,.0055,.0045));tr*=1.-a;}
 return c*tr+s;}
// lointain : rien sur tout le site du château (distance à la caméra ou au château, la plus petite), puis les collines s'éclaircissent et refroidissent vers la couleur du ciel du moment
float gAir=1.; /* share of the distance haze : lowered by the Forbidden Forest, which must stay dark from afar */
vec3 chaud(vec3 c){float l=dot(c,vec3(.3,.59,.11));return mix(c,l*vec3(1.60,.90,.42),.7*smoothstep(0.,.30,(c.g-c.r)/max(c.g,1e-4)));}          // green under a lantern : warm gold, not olive
vec3 brume(vec3 c,vec3 r,float oy){vec3 w=cameraPosition+r;float dd=min(length(r),length(w.xz-vec2(.5,-.25))),jr=1.-uNuit,a=min(uBrume*(1.+.35*jr),.85)*smoothstep(1.9,mix(8.5,7.5,jr),dd);vec3 ci=(uHorizon*.72+uZenith*.45)*mix(1.,.42+.5*min(uNappe,1.),uProf)+uLueur*.08;if(uNappe>.001)c=nappe(c,r);float air=gAir*uAir*(1.-exp(-max(dd-.8,0.)*.42));c=mix(c,ci*.62,.85*uProf*smoothstep(1.2,3.6,dd));
 c=mix(c,vec3(dot(c,vec3(.3,.55,.15))),(.30+.12*jr)*air);c=mix(c,ci,(.14+.14*jr)*air);          // perspective de l'air : le fond perd un peu de couleur et prend la teinte du ciel, jamais le château (distance au château) ni le premier plan
 if(a<=0.)return c;return mix(c,ci,a);}`;
// hard shadows: five fixed samples, then a tightened edge. Crisp, with no stair-stepping or moving grain. LARGE: slightly more spread out on the terrain, whose walls are almost parallel to the sun.
const OMBRE = THREE.ShaderChunk.shadowmap_pars_fragment.replace(/vec2 radius = shadowRadius[\s\S]*?\* 0\.2;/, `vec2 o=texelSize*LARGE,p=vec2(o.x,-o.y);shadow=.2*(texture(shadowMap,shadowCoord.xyz)+texture(shadowMap,vec3(shadowCoord.xy+o,shadowCoord.z))+texture(shadowMap,vec3(shadowCoord.xy-o,shadowCoord.z))+texture(shadowMap,vec3(shadowCoord.xy+p,shadowCoord.z))+texture(shadowMap,vec3(shadowCoord.xy-p,shadowCoord.z)));shadow=smoothstep(.12,.88,shadow);`);
// by day, snow slightly below white : it keeps its modelling in the sun ; at night, original value
export const NEIGE = `
uniform float uDebut;


#define BLANC (vec3(.80,.84,.90)*mix(vec3(.80,.835,.885),vec3(1.),uNuit))
`;
// weather. NUAGES: cloud shadows, with a readable edge, that glide with the sky. MOUILLE: tops of surfaces darker, and reflecting the sky a little. Nothing is computed when the setting is zero.
const NUAGES = `if(uOmbreN>0.){vec2 s=pM.xz-uAstre.xz/max(uAstre.y,.3)*(pM.y+.2);vec2 dv=uDerive*vec2(44.,22.);float n=bruit(vec3(s*1.5+dv,3.5))*.72+bruit(vec3(s*4.+dv*2.6,9.5))*.28;vec3 re=reflectedLight.directDiffuse*uOmbreN*smoothstep(.46,.53,n);reflectedLight.directDiffuse-=re;outgoingLight-=re;}`;
const MOUILLE = `if(uMouille>0.){vec3 nw=(vec4(normal,0.)*viewMatrix).xyz,v=normalize(relM);float h=uMouille*smoothstep(.2,.8,nw.y);outgoingLight=outgoingLight*(1.-.30*h)+h*(.02+.22*pow(1.-max(dot(-v,nw),0.),4.))*cielBas(reflect(v,nw));}`;
// hooks into a standard material: world frame (pM, relM), house mist, then the replacements specific to the material
export function equipe(mat, cle, o = {}) {
  o = moldu(o, cle);
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, o.uniforms || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (o.vPars || '')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.vCorps || ''));
    if (o.vNormale) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + o.vNormale);
    if (o.vOmbre) s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', '#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\n' + o.vOmbre + '\n#endif');
    let q = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BRUIT + CIEL + NEIGE + '\nuniform float uCoupe;uniform vec4 uOte;\n' + (o.fPars || ''));
    q = q.replace('#include <color_fragment>', '#include <color_fragment>\nvec3 relM=-(vec4(vViewPosition,0.)*viewMatrix).xyz;vec3 pM=cameraPosition+relM;float rugosite=roughness;\n' + (o.couleur || ''));
    q = q.replace('#include <roughnessmap_fragment>', 'float roughnessFactor=rugosite;');
    if (o.normale) q = q.replace('#include <normal_fragment_maps>', (o.garde ? '#include <normal_fragment_maps>\n' : '') + o.normale);
    q = q.replace('#include <emissivemap_fragment>', o.emission || '');
    q = q.replace('#include <opaque_fragment>', NUAGES + (o.sortie || '') + (cle.startsWith('ar_') ? 'outgoingLight*=1.-.14*uMouille;' : MOUILLE) + '\n#include <opaque_fragment>').replace('#include <fog_fragment>', 'gl_FragColor.rgb=cod(brume(clamp(gl_FragColor.rgb,0.,60.),relM,cameraPosition.y));' + (cle.startsWith('ch') ? 'gl_FragColor.a=moA;' : ''));
    q = q.replace('#include <shadowmap_pars_fragment>', OMBRE.replaceAll('LARGE', cle.startsWith('te_') ? (U.uFacet.value > .5 ? '.6' : '1.5') : cle.startsWith('roc_') ? '.6' : '.8')); if (cle.startsWith('ch4_')) q = q.replace(/texture\((uAlb|uNrm),vec3\(vUv2,(pm\.[zw])\)\)/g, 'texture($1,vec3(vUv2,$2),.8)');
    s.fragmentShader = q;
  };
  mat.customProgramCacheKey = () => cle; return mat;
}
export const va = (x, a, b) => Math.min(b, Math.max(a, x)), liss = (a, b, x) => { x = va((x-a)/(b-a), 0, 1); return x*x*(3-2*x); }, mel = (a, b, t) => a+(b-a)*t;
export const trame = () => new Promise(r => { let n = 0; const g = () => n++ || r(); requestAnimationFrame(g); setTimeout(g, 60); });
export async function lit(u, type = 'json') { const r = await fetch(u, { cache: 'no-store' }); if (!r.ok) throw new Error(`${u} : ${r.status}`); return r[type](); }
