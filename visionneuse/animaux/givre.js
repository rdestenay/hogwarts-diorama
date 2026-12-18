// Neige sur le feuillage : mouchetis de la taille des feuilles, dense sur le dessus, rare sur les flancs, vert sombre visible entre les touffes. Shader seul.
// À mettre dans fPars (après BRUIT, CIEL et NEIGE de commun.js), puis appeler dans « couleur », à la place de la neige ordinaire :
//   diffuseColor.rgb = givre(diffuseColor.rgb, q, N, h, creux, rugosite);
// q : position en mètres (pose de repos si l'objet bouge) ; N : normale monde, vers l'extérieur ; h : hauteur de la feuille 0..1 (luminance de la texture), .5 si inconnue ;
// creux : 0 au fond d'un creux, 1 à découvert. De loin, le bruit se fond dans sa moyenne (mipmaps) et le seuil s'élargit d'autant : la teinte moyenne reste la même, sans scintiller.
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
// creux à partir de la teinte de sommet (teinte x occlusion) des haies, lierres et animaux
export const CREUX = 'smoothstep(0.,.15,max(vColor.r,vColor.g)*1.3)';
