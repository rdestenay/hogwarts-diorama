// Vitres vivantes : lumière qui s'éteint et revient par endroits, flammes qui tremblent.
// Aucun appel de dessin en plus : tout se calcule dans la matière des vitres, à partir de la position et du temps (uTemps).
// VITRES se colle après BRUIT (il lui faut bruit, h2, uTemps, uNuit) ; vitreMagique(pM, relM, al2, teinteV) renvoie la lumière émise.
import { THREE, U } from '../commun.js';
// lumière mobile du dragon sur les murs : uMagP sa place, uMagC sa couleur (noire hors événement) ; lueurMagique(pM, Ng) s'ajoute à la lumière émise, multipliée par la couleur du mur
export const LUEUR = { p: { value: new THREE.Vector3() }, c: { value: new THREE.Color(0, 0, 0) } }; U.uMagP = LUEUR.p; U.uMagC = LUEUR.c;
export const VITRES = `
uniform vec3 uMagP,uMagC;vec3 lueurMagique(vec3 p,vec3 n){if(uMagC.g<.001)return vec3(0.);vec3 d=(uMagP-p)*293.;float q=dot(d,d);return uMagC*(.25+.75*max(0.,dot(n,d)/sqrt(q)))*420./(260.+q)*smoothstep(6400.,900.,q);}
vec3 vitreMagique(vec3 p,vec3 r,float al,vec3 teinte){
 vec3 q=p*293.;
 if(uNuit<.01)return vec3(0.);
 float w=bruit(vec3(q.x*.16,q.y*.21+uTemps*.011,q.z*.16)),f=bruit(vec3(q.xz*.31,uTemps*1.9+q.y*.4));
 al*=mix(.05,1.,smoothstep(.20,.33,w))*(.88+.24*f);
 return al*vec3(1.7,.88,.30)*(.45+3.5*teinte);}
`;
const ANCIEN = 'al2*vec3(1.7,.88,.30)*(.45+3.5*teinteV)';
// pour la page d'essai : branche la fonction sur une matière de vitre déjà créée, sans toucher à chateau.js
export function enchante(mat) {
  if (mat.userData.magie) return; mat.userData.magie = true; const f = mat.onBeforeCompile, k = mat.customProgramCacheKey();
  mat.onBeforeCompile = (s, r) => { f.call(mat, s, r); if (!s.fragmentShader.includes(ANCIEN)) { console.warn('magie : ligne des vitres introuvable'); return; } s.fragmentShader = s.fragmentShader.replace(ANCIEN, 'vitreMagique(pM,relM,al2,teinteV)').replace('varying vec3 vLu,vNm;', VITRES + 'varying vec3 vLu,vNm;'); };
  mat.customProgramCacheKey = () => k + '_magie'; mat.needsUpdate = true;
}
