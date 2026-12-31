// Snow on foliage : crisp patches on the top side, like on the firs ; dark cold green below, never any speckle. Shader only.
// To be put in fPars (after BRUIT, CIEL and NEIGE from commun.js), then called in "couleur", in place of ordinary snow:
//   diffuseColor.rgb = givre(diffuseColor.rgb, q, N, h, creux, rugosite);
// q: position in meters (rest pose if the object moves); N: world normal, pointing outward; h: height of the sheet 0..1 (texture luminance), .5 if unknown;
// creux : 0 at the bottom of a hollow, 1 in the open. givreP : slope threshold and sharpness of choice (facets : sharp, a face is covered or bare).
export const GIVRE = `
vec3 givreP(vec3 c,vec3 q,vec3 N,float seuil,float raide,float creux,inout float rug){
 if(uNeige<=0.)return c;
 float n=(bruit(q*.9+3.)-.5)*.8+(bruit(q*2.6+2.)-.5)*.35;
 c=mix(c,BLANC*vec3(.60,.68,.71),uNeige*(.10+.42*smoothstep(.30,.70,bruit(q*1.3+8.))*(.55+.45*smoothstep(-.6,.5,N.y))));seuil-=.27;          // rime on the whole bush, thicker towards the sky (snowball fight of the film, scene s7 : hardly any bare green left)
 float v=clamp((N.y-seuil)*raide,-1.2,1.2)+n*.7-(1.-uNeige)*2.4-.4*smoothstep(.35,0.,creux),s=smoothstep(-.5,.5,v/clamp(fwidth(v),.004,.9));
 c=c*mix(1.,.8,uNeige)+vec3(.007,.020,.028)*uNeige;
 vec3 b=BLANC*.80*mix(vec3(.83,.90,1.),vec3(1.),smoothstep(.35,.95,N.y))*mix(.80,1.,smoothstep(0.,.45,v))*mix(.75,1.,creux);
 rug=mix(rug,.92,s);return mix(c,b,s);}
vec3 givre(vec3 c,vec3 q,vec3 N,float h,float creux,inout float rug){return givreP(c,q,N,.52,2.6,creux,rug);}`;
// topiary court only (scene s7, measured region by region on the film picture, 30/12) : snow on the tops, broken by the leaves ; flanks, legs and undersides stay dark green. The other bushes keep givre and givreP
export const GIVRE_TOPIAIRE = `
vec3 givreT(vec3 c,vec3 q,vec3 N,float creux,inout float rug){
 if(uNeige<=0.)return c;
 float n=(bruit(q*1.7+3.)-.5)*.9+(bruit(q*5.2+2.)-.5)*.9,u=smoothstep(-.05,.75,N.y);
 c=c*mix(1.,.8,uNeige)+vec3(.007,.020,.028)*uNeige;
 c=mix(c,BLANC*vec3(.55,.64,.67),uNeige*(.03+.55*u*smoothstep(.30,.60,bruit(q*2.3+8.))));
 float v=clamp((N.y-.60)*2.2,-1.2,1.)+n*1.15-(1.-uNeige)*2.4-.4*smoothstep(.35,0.,creux),s=smoothstep(-.5,.5,v/clamp(fwidth(v),.03,.9));
 vec3 b=BLANC*.78*mix(vec3(.83,.90,1.),vec3(1.),smoothstep(.35,.95,N.y))*mix(.84,1.,smoothstep(0.,.45,v))*mix(.75,1.,creux);
 rug=mix(rug,.92,s);return mix(c,b,s);}`;
// hollows from the vertex tint (tint x occlusion) of hedges, ivy and animals
export const CREUX = 'smoothstep(0.,.15,max(vColor.r,vColor.g)*1.3)';
