// Sols pavés calculés : aucune image, donc aucune répétition. Même fonction pour les cours du château et, si besoin, pour les chemins du terrain.
// Usage : mettre PAVAGE dans fPars (après BRUIT), puis : Pave v=pavage(p, sorte, taille, uMotif) ;
//   p : position à plat en mètres, dans le repère de la cour ; sorte : 0 rangs, 1 arcs autour de p = 0, 2 dalles irrégulières ; taille : 1 = pavé d'environ 60 cm.
//   rend n (numéro au hasard du pavé, 0..1), e (distance au joint, m), g (pente du bord, pour le relief), c (hauteur dans le pavé, -1..1).
export const PAVAGE = `
struct Pave{float n;float e;vec2 g;float c;};
float jt(float i,float s){return (h2(vec2(i,s))-.5);}
// bande irrégulière contenant x (en unités de bande) : numéro, début, fin ; m : période des numéros (0 : aucune)
vec3 bande(float x,float s,float a,float m){float i=floor(x);float k0=m>0.?mod(i,m):i,k1=m>0.?mod(i+1.,m):i+1.;float b0=i+a*jt(k0,s),b1=i+1.+a*jt(k1,s);
 if(x<b0){i-=1.;b1=b0;b0=i+a*jt(m>0.?mod(i,m):i,s);}else if(x>b1){i+=1.;b0=b1;b1=i+1.+a*jt(m>0.?mod(i+1.,m):i+1.,s);}return vec3(m>0.?mod(i,m):i,b0,b1);}
Pave pavage(vec2 p,int sorte,float t){
 p+=(vec2(bruit(vec3(p*.45,3.)),bruit(vec3(p*.45,9.)))-.5)*.34*t;          // posé à la main : lignes qui ondulent à peine
 vec2 c,h;float n;vec2 ax=vec2(1.,0.);
 if(sorte==1){float r=length(p),H=.58*t;vec3 b=bande(r/H,5.,.34,0.);float m=max(5.,floor(6.2832*(b.x+.5)*H/(.80*t)));float a=(atan(p.y,p.x)/6.2832+.5)*m+floor(h2(vec2(b.x,2.))*m);vec3 k=bande(mod(a,m),b.x+31.,.46,m);float u=mod(a,m),w=6.2832*r/m;
  c=vec2((u-(k.y+k.z)*.5)*w,(r/H-(b.y+b.z)*.5)*H);h=vec2((k.z-k.y)*w,(b.z-b.y)*H)*.5;n=h2(vec2(b.x,k.x)+.7);ax=normalize(vec2(-p.y,p.x)+1e-5);}
 else{float H=(sorte==2?1.45:.60)*t,W=(sorte==2?1.75:.82)*t;vec3 b=bande(p.y/H,5.,.36,0.);W*=.85+.4*h2(vec2(b.x,8.));float u=p.x/W+h2(vec2(b.x,2.))*37.;vec3 k=bande(u,b.x+31.,.5,0.);
  c=vec2((u-(k.y+k.z)*.5)*W,(p.y/H-(b.y+b.z)*.5)*H);h=vec2((k.z-k.y)*W,(b.z-b.y)*H)*.5;n=h2(vec2(b.x,k.x)+.7);
  if(sorte==2){float d=h2(vec2(k.x,b.x)+4.3),f=(h2(vec2(k.x,b.x)+9.1)-.5)*.7;          // une grande dalle sur trois reste entière, les autres sont recoupées
   if(d>.34){float s=h.x*f;bool o=c.x>s;n=fract(n+(o?.37:0.));float a0=o?s:-h.x,a1=o?h.x:s;c.x-=(a0+a1)*.5;h.x=(a1-a0)*.5;}
   if(d>.62||d<.12){float s=h.y*(f*.6+(n-.5)*.5);bool o=c.y>s;n=fract(n+(o?.61:0.));float a0=o?s:-h.y,a1=o?h.y:s;c.y-=(a0+a1)*.5;h.y=(a1-a0)*.5;}}}
 float ra=min(.13*t,min(h.x,h.y)*.7);vec2 d=abs(c)-h+ra,m=max(d,0.);Pave v;v.n=n;v.e=ra-length(m)-min(max(d.x,d.y),0.);vec2 g=(length(m)>1e-4?m/length(m):d.x>d.y?vec2(1.,0.):vec2(0.,1.))*sign(c);v.g=ax*g.x+vec2(-ax.y,ax.x)*g.y;v.c=c.y/max(h.y,.01);return v;}
`;
