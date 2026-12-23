// Living windows: light that goes out and comes back in places, flickering flames.
// No extra draw call: everything is computed in the window material, from position and time (uTemps).
// VITRES is attached after BRUIT (it needs bruit, h2, uTemps, uNuit); vitreMagique(pM, relM, al2, teinteV) returns the emitted light.
import { THREE, U } from '../common.js';
// moving light of the dragon on the walls: uMagP its position, uMagC its color (black outside the event); lueurMagique(pM, Ng) is added to the emitted light, multiplied by the wall color
export const LUEUR = { p: { value: new THREE.Vector3() }, c: { value: new THREE.Color(0, 0, 0) } }; U.uMagP = LUEUR.p; U.uMagC = LUEUR.c;
export const VITRES = `
uniform vec3 uMagP,uMagC;vec3 lueurMagique(vec3 p,vec3 n){if(uMagC.g<.001)return vec3(0.);vec3 d=(uMagP-p)*293.;float q=dot(d,d);return uMagC*(.25+.75*max(0.,dot(n,d)/sqrt(q)))*420./(260.+q)*smoothstep(6400.,900.,q);}
vec3 vitreMagique(vec3 p,vec3 r,float al,vec3 teinte){
 vec3 q=p*293.;
 if(uNuit<.01)return vec3(0.);
 float w=bruit(vec3(q.x*.16,q.y*.21+uTemps*.011,q.z*.16)),f=bruit(vec3(q.xz*.31,uTemps*1.9+q.y*.4));
 al*=mix(.04,1.,smoothstep(.30,.40,w))*(.88+.24*f);
 return al*vec3(1.7,.75,.23)*(.42+2.6*teinte);}
`;
const ANCIEN = 'al2*vec3(1.7,.88,.30)*(.45+3.5*teinteV)';
// for the test page: attaches the function to an already created glass material, without touching chateau.js
export function enchante(mat) {
  if (mat.userData.magie) return; mat.userData.magie = true; const f = mat.onBeforeCompile, k = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => { f.call(mat, s, r); if (!s.fragmentShader.includes(ANCIEN)) { console.warn('magie : ligne des vitres introuvable'); return; } s.fragmentShader = s.fragmentShader.replace(ANCIEN, 'vitreMagique(pM,relM,al2,teinteV)').replace('varying vec3 vLu,vNm;', VITRES + 'varying vec3 vLu,vNm;'); };
  mat.customProgramCacheKey = () => k + '_magie'; mat.needsUpdate = true;
}
