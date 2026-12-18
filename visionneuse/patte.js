// Patte commune du diorama : palette, neige, brossage à sec. Une seule écriture pour le château, le terrain et les accessoires.
// Usage : import { PATTE } from './patte.js'; mettre PATTE dans fPars (equipe() place déjà BRUIT, CIEL et NEIGE avant), puis dans « couleur » :
//   diffuseColor.rgb = brossage(diffuseColor.rgb, arete, creux);                  // avant la neige
//   diffuseColor.rgb = neige(diffuseColor.rgb, q, Ng, creux, rugosite);           // en dernier ; vaut pour murs, corniches, sols et toits
//   diffuseColor.rgb = neigeToit(diffuseColor.rgb, q, Ng, creux, bord, rugosite); // si la distance à l'égout est connue : l'ardoise reste nue en bas, en lobes
// q : position en mètres (pM*293.) ; Ng : normale monde GÉOMÉTRIQUE, sans la carte de relief (sinon la neige se mouchette) ;
// creux : 0 au fond d'un creux, 1 à découvert ; arete : 0..1, 1 sur l'arête ; bord : mètres depuis le bas du pan (9. si inconnu).
// Seuil par défaut : pente de 63° (Ng.y = .46). Un pan plan est entièrement couvert ou entièrement nu, sauf entre 59° et 66° ; pour un autre seuil, appeler neigeS().
// Après l'appel, nvS (0..1) donne la couverture : s'en servir pour effacer le relief sous la neige, p. ex. nd = normalize(mix(nd, Ng, nvS*.85)).
// Coût : 4 lectures de bruit, aucune si uNeige = 0. Pas de demi-teinte à ajouter autour (ni gris, ni « givre » sur les murs).
// U.uMotif : force des motifs peints (château, neige).
import { U } from './commun.js';
U.uMotif = { value: .75 };
export const PATTE = `
uniform float uMotif;
const vec3 P_MIEL=vec3(.42,.31,.185),P_OCRE=vec3(.17,.105,.055),P_ARDOISE=vec3(.10,.125,.16),P_CUIVRE=vec3(.13,.25,.21),P_ROCHE=vec3(.207,.184,.147),P_ROCHE_S=vec3(.104,.091,.073),P_HERBE=vec3(.135,.155,.052),P_HERBE_S=vec3(.072,.092,.036),P_SAPIN=vec3(.035,.075,.06),P_TERRE=vec3(.215,.17,.115),P_PAVE=vec3(.196,.175,.130),P_AMBRE=vec3(1.,.56,.22),P_OMBRE=vec3(.60,.68,.86);
float nvS=0.;
vec3 neigeS(vec3 c,vec3 q,vec3 N,float creux,float seuil,float bord,inout float rug){
 nvS=0.;if(uNeige<=0.)return c;
 float n=(bruit(q*.42+7.)-.5)*.85+(bruit(q*1.35+2.)-.5)*.3;
 float v=clamp((N.y-seuil)*6.,-1.,1.)+n*.62-(1.-uNeige)*2.2-.55*smoothstep(.35,.0,creux);
 v=min(v,(bord-.38)*1.6+n*1.1);
 float px=max(length(dFdx(q)),length(dFdy(q))),gr=fwidth(v),s=smoothstep(-.5,.5,v/clamp(gr,.004,.9));
 float d=v*px/max(gr,1e-4);                                  // distance au bord de la couche, en mètres
 float l=clamp(.5/max(px,.01),0.,1.)*.8;                        // le liseré disparaît quand il est plus fin que le pixel
 c*=mix(vec3(1.),P_OMBRE*.84,smoothstep(-.6,-.02,d)*l*step(-1.2,v));
 // blanc sous la saturation ; un pan en pente tire vers le bleu, de grandes ondulations (7 et 20 m) donnent l'épaisseur
 vec3 b=BLANC*(.80+uMotif*(.06*bruit(q*.05+11.)+.04*bruit(q*.14+4.)-.05));b*=mix(vec3(.83,.90,1.),vec3(1.),smoothstep(.45,.97,N.y));
 b*=mix(vec3(.86,.91,1.),vec3(1.03),smoothstep(0.,4.5,bord))*mix(.86,1.,smoothstep(.3,.9,bord));      // seulement si bord est connu : bas du pan bleuté, lèvre arrondie
 b*=mix(P_OMBRE*.93,vec3(1.),mix(1.,smoothstep(0.,.42,d),.75*l*smoothstep(.75,.35,v)));b*=mix(P_OMBRE*.8,vec3(1.),smoothstep(0.,.55,creux));
 rug=mix(rug,.92,s);nvS=s;return mix(c,b,s);}
vec3 neige(vec3 c,vec3 q,vec3 N,float creux,inout float rug){return neigeS(c,q,N,creux,.46,9.,rug);}
vec3 neigeToit(vec3 c,vec3 q,vec3 N,float creux,float bord,inout float rug){return neigeS(c,q,N,creux,.46,bord,rug);}
// brossage à sec : creux teintés de brun froid, arêtes à peine éclaircies
vec3 brossage(vec3 c,float arete,float creux){c*=mix(vec3(.50,.48,.52),vec3(1.),smoothstep(0.,.85,creux));return mix(c,c*1.28+vec3(.035,.031,.024),clamp(arete,0.,1.)*.6);}
`;
