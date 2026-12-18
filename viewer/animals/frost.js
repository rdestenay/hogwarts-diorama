// Snow on foliage: speckle the size of the leaves, dense on top, sparse on the sides, dark green visible between the tufts. Shader only.
// To be put in fPars (after BRUIT, CIEL and NEIGE from commun.js), then called in "couleur", in place of ordinary snow:
//   diffuseColor.rgb = givre(diffuseColor.rgb, q, N, h, creux, rugosite);
// q: position in meters (rest pose if the object moves); N: world normal, pointing outward; h: height of the sheet 0..1 (texture luminance), .5 if unknown;
// creux: 0 at the bottom of a hollow, 1 in the open. From a distance, the noise blends into its average (mipmaps) and the threshold widens accordingly: the average tint stays the same, with no flicker.
export const GIVRE = `
vec3 givre(vec3 c,vec3 q,vec3 N,float h,float creux,inout float rug){
 if(uNeige<=0.)return c;
 float px=max(length(dFdx(q)),length(dFdy(q))),gros=bruit(q*1.7+3.);
 float d=smoothstep(-.80,1.05,N.y+(gros-.5)*.5)*mix(.55,1.,creux);d=(.05+.93*d)*smoothstep(0.,.9,uNeige);
 float n=(bruit(q*11.)-.5)*.55+(bruit(q*25.+5.)-.5)*1.05+(bruit(q*53.+9.)-.5)*.7+(h-.5)*.3;
 float w=mix(.26,.62,smoothstep(.012,.07,px)),s=smoothstep(-w,w,n+(d-.5)*1.05);
 c=c*mix(1.,.8,uNeige)+vec3(.007,.020,.028)*uNeige;c=mix(c,vec3(.10,.17,.20)*mix(.5,1.,creux),.55*smoothstep(-w-.34,w-.1,n+(d-.5)*1.05));
 vec3 b=vec3(.70,.78,.83)*mix(.6,1.,creux)*mix(.78,1.02,smoothstep(-.25,.4,n));
 rug=mix(rug,.9,s);return mix(c,b,s*.84);}`;
// hollows from the vertex tint (tint x occlusion) of hedges, ivy and animals
export const CREUX = 'smoothstep(0.,.15,max(vColor.r,vColor.g)*1.3)';
