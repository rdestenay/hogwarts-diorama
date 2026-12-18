// Common hand of the diorama: palette, snow, dry brushing. A single implementation for the castle, the terrain and the accessories.
// Usage: import { PATTE } from './patte.js'; put PATTE in fPars (equipe() already places BRUIT, CIEL and NEIGE before it), then in "couleur":
//   diffuseColor.rgb = brossage(diffuseColor.rgb, arete, creux);                  // before the snow
//   diffuseColor.rgb = neige(diffuseColor.rgb, q, Ng, creux, rugosite);           // last; applies to walls, cornices, floors and roofs
//   diffuseColor.rgb = neigeToit(diffuseColor.rgb, q, Ng, creux, bord, rugosite); // if the distance to the eave is known: the slate stays bare at the bottom, in lobes
// q: position in metres (pM*293.); Ng: GEOMETRIC world normal, without the relief map (otherwise the snow looks speckled);
// creux: 0 at the bottom of a hollow, 1 in the open; arete: 0..1, 1 on the ridge; bord: meters from the bottom of the face (9. if unknown).
// Default threshold: slope of 63° (Ng.y = .46). A flat face is either fully covered or fully bare, except between 59° and 66°; for another threshold, call neigeS().
// After the call, nvS (0..1) gives the coverage: use it to erase the relief under the snow, e.g. nd = normalize(mix(nd, Ng, nvS*.85)).
// Cost: 4 noise reads, none if uNeige = 0. No halftone to add around it (neither gray, nor "frost" on the walls).
// U.uMotif: strength of the painted patterns (castle, snow).
import { U } from './common.js';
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
