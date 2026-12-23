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
 float d=v/mix(.3,max(gr,1e-4)/max(px,1e-5),smoothstep(.006,.035,px));/* up close the difference between two pixels is mostly rounding (moire on the snow, user, 22/12) : usual slope of the noise instead */                                  // distance au bord de la couche, en mètres
 float l=clamp(.5/max(px,.01),0.,1.)*.8;                        // le liseré disparaît quand il est plus fin que le pixel
 c*=mix(vec3(1.),P_OMBRE*.84,smoothstep(-.6,-.02,d)*l*step(-1.2,v));
 // blanc sous la saturation ; un pan en pente tire vers le bleu, de grandes ondulations (7 et 20 m) donnent l'épaisseur
 vec3 b=BLANC*(.80+uMotif*(.06*bruit(q*.05+11.)+.04*bruit(q*.14+4.)-.05));b*=mix(vec3(.83,.90,1.),vec3(1.),smoothstep(.45,.97,N.y));
 b*=mix(vec3(.86,.91,1.),vec3(1.03),smoothstep(0.,4.5,bord))*mix(.86,1.,smoothstep(.3,.9,bord));      // seulement si bord est connu : bas du pan bleuté, lèvre arrondie
 b*=mix(P_OMBRE*.93,vec3(1.),mix(1.,smoothstep(0.,.42,d),.75*l*smoothstep(.75,.35,v)));b*=mix(P_OMBRE*.8,vec3(1.),smoothstep(0.,.55,creux));
 rug=mix(rug,.92,s);nvS=s;return mix(c,b,s);}
vec3 neige(vec3 c,vec3 q,vec3 N,float creux,inout float rug){return neigeS(c,q,N,creux,.46,9.,rug);}
vec3 neigeToit(vec3 c,vec3 q,vec3 N,float creux,float bord,inout float rug){return neigeS(c,q,N,creux,.46,bord,rug);}
// herbe du diorama : une seule écriture pour le terrain, les cours et les pelouses du modèle. Nappes de mousse, de pré et d'herbe blonde ; velouté chaud en lumière rasante ; de près, touffes et quelques fleurs des champs
// orange lichen on the slate (user, 22/12) : a few gatherings of crisp patches, on the faces turned to the sky ; nothing elsewhere
vec3 lichen(vec3 c,vec3 q,vec3 N,float px){float z=smoothstep(.72,.84,bruit(q*vec3(.026,.030,.026)+21.))*smoothstep(.15,.60,N.y);if(z<=0.)return c;
 float n=bruit(q*.34+4.)*.75+bruit(q*1.1+9.)*.25,e=.02+px*.12,s=.74-.21*z,m=smoothstep(s-e,s+e,n);return mix(c,mix(vec3(.128,.074,.030),vec3(.150,.104,.042),smoothstep(.4,.6,bruit(q*.11+2.))),m*.24*(1.-.65*uNeige));}
vec3 herbeD(vec3 q,vec3 N,vec3 rel,float px){
 float a=bruit(q*.019+9.),b=bruit(q*.07+vec3(3.+a*3.,0.,a*2.)),t=a*.62+b*.38;
 vec3 c=mix(vec3(.080,.113,.041),vec3(.116,.140,.047),smoothstep(.30,.52,t));c=mix(c,vec3(.208,.174,.063),smoothstep(.50,.72,t)*.70);
 vec2 ca=abs(q.xz-vec2(68.4,-128.2))-vec2(18.6,21.2);float ve=clamp(uSaison.x+uSaison.y+uSaison.z*uDebut,0.,1.)*smoothstep(-1.,1.,max(ca.x,ca.y))*mix(.80,.56,smoothstep(185.,120.,distance(q.xz,vec2(123.,-35.))));          /* natural olive green of the film around the castle, a bit richer beyond */ // the court of the hedge animals keeps its own green (user, 22/12)
c=mix(c,mix(mix(vec3(.041,.086,.030),vec3(.064,.116,.036),smoothstep(.30,.50,t)),vec3(.106,.146,.044),smoothstep(.48,.70,t)*.80)*(1.+.24*uSaison.x-.14*uDebut),ve);          // spring and summer : deep, rich green (user, 22/12 : the light one looked like plastic, the greyed one like dirty khaki)
 float f=1.-smoothstep(.05,.22,px);
 if(f>0.){float s=bruit(vec3(q.x*1.7+b*3.,q.y,q.z*1.7)),u=bruit(vec3(q.x*5.,q.y*2.,q.z*5.)+7.);float e=.03+px*.5,n1=smoothstep(.47-e,.47+e,s*.6+u*.4),n2=smoothstep(.58-e,.58+e,s*.35+u*.65);c*=1.+f*(n1*.13+n2*.11-.12);
  vec2 g=q.xz/.42,k=floor(g);vec3 h=fract(vec3(k.xyx)*vec3(.1031,.1030,.0973));h+=dot(h,h.yzx+33.33);h=fract((h.xxy+h.yzz)*h.zyx);
  float r=length(g-k-.2-.6*h.zx)*.42,o=step(.70,bruit(q*.16+40.)*.62+bruit(q*.031+11.)*.38+(h.z-.5)*.16+.06)*step(.35,h.x)*(1.-uNeige)*(1.-.95*uDebut)*(uSaison.x+uSaison.y*.8)*(1.-smoothstep(.03,.12,px));
  c=mix(c,h.y<.55?vec3(.62,.58,.44):h.y<.82?vec3(.62,.42,.10):vec3(.34,.26,.46),o*(1.-smoothstep(.022+.022*h.z,.022+.022*h.z+max(px,.012),r)));}
 float w=1.-max(dot(N,-normalize(rel)),0.);return c*(1.+w*w*w*vec3(.40,.27,.07)*(1.-.65*ve)*(1.-uNuit));}
// brossage à sec : creux teintés de brun froid, arêtes à peine éclaircies
vec3 brossage(vec3 c,float arete,float creux){c*=mix(vec3(.50,.48,.52),vec3(1.),smoothstep(0.,.85,creux));return mix(c,c*1.28+vec3(.035,.031,.024),clamp(arete,0.,1.)*.6);}
`;
