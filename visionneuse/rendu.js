// Chaîne de rendu : scène -> cible HDR (plusieurs niveaux de résolution, gardés en mémoire) -> halo (nuit) -> sortie. Le canvas n'est jamais redimensionné pour s'adapter : ça le viderait (image noire).
import { THREE, COD, U } from './commun.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export const NIVEAUX = [1, .82, .67, .54];
export class Rendu {
  constructor(R) {
    this.R = R; this.cibles = new Map(); this.w = this.h = 4; this.msaa = 4; this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .55, 1); this.force = 0; this.expo = 1; this.noir = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.noir.needsUpdate = true;
    // extraction : 16 prises qui couvrent toute la maille de la petite cible, pondérées par 1/(1+luminance) ; genou doux. Taille d'arrivée fixe, quel que soit le niveau de résolution.
    this.ex = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, s: { value: 1 }, p: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: COD + `\n#define KARIS ${new URLSearchParams(location.search).get('karis') ?? .12}\nvarying vec2 v;uniform sampler2D t;uniform float s;uniform vec2 p;void main(){vec3 a=vec3(0.);float w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 o=(vec2(float(i),float(j))-1.5)*.5;vec3 c=min(dec(texture2D(t,v+o*p).rgb),12.);float l=max(c.r,max(c.g,c.b)),k=exp(-dot(o,o)*.9)/(1.+KARIS*l);float e=clamp(l-s*.4,0.,s*1.2);e=max(e*e/(2.4*s),l-s);a+=c*max(e,0.)/max(l,1e-4)*k;w+=k;}gl_FragColor=vec4(a/w,1.);}` });
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { tS: { value: null }, tH: { value: null }, uH: { value: 0 }, uE: { value: 1 }, uA: { value: 0 }, uG: { value: new THREE.Vector4(1, 0, 0, 0) } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: COD + `varying vec2 v;uniform sampler2D tS,tH;uniform float uH,uE,uA;uniform vec4 uG;
// courbe de tons : pied léger, milieu droit (les aplats gardent leur couleur), épaule longue (la neige ne brûle pas)
vec3 f(vec3 x){const float m=.20,l=.31,s0=m+l,s1=m+(1.-m)*l,cp=1./(1.-s1);vec3 w0=1.-smoothstep(0.,m,x),w2=step(s1,x);vec3 t=m*pow(x/m,vec3(1.15)),e=1.-(1.-s1)*exp(-cp*(x-s1));return mix(mix(x,t,w0),e,w2);}
void main(){vec3 c=dec(texture2D(tS,v).rgb)+uH*texture2D(tH,v).rgb;c=clamp(c,0.,200.)*uE;
 // une lueur très vive vire au clair au lieu de rester d'une seule couleur ; puis étalonnage : uG = (saturation, vert vers olive, ombres bleues, lumières chaudes)
 float mx=max(c.r,max(c.g,c.b));c=mix(c,vec3(mx),.45*smoothstep(1.,7.,mx));c=f(c);float y=dot(c,vec3(.2126,.7152,.0722)),ve=max(0.,c.g-max(c.r,c.b));c+=ve*uG.y*vec3(.42,-.30,.06);c=mix(vec3(y),c,uG.x);c*=1.+uG.z*(1.-smoothstep(0.,.35,y))*vec3(-.10,-.01,.14)+uG.w*smoothstep(.25,.9,y)*vec3(.04,.008,-.06);c=clamp(c,0.,1.);
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c*=1.-uA*smoothstep(.55,1.,v.y);float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(c+n/255.,1.);}` }));
  }
  taille(w, h, msaa = 4) { if (w === this.w && h === this.h && msaa === this.msaa) return; this.w = w; this.h = h; this.msaa = msaa; for (const c of this.cibles.values()) c.dispose(); this.cibles.clear(); this.bloom.setSize(w/2, h/2); }
  cible(n) { let c = this.cibles.get(n); if (!c) this.cibles.set(n, c = new THREE.WebGLRenderTarget(Math.max(4, Math.round(this.w*NIVEAUX[n])), Math.max(4, Math.round(this.h*NIVEAUX[n])), { type: THREE.HalfFloatType, samples: this.msaa })); return c; }
  halo(tex) {          // extraction, flous, somme : les étapes d'UnrealBloomPass, sans le mélange final dans la cible MSAA
    const R = this.R, b = this.bloom, q = b._fsQuad, va = (m, c) => { q.material = m; R.setRenderTarget(c); q.render(R); }; this.ex.uniforms.t.value = tex; this.ex.uniforms.s.value = b.threshold; this.ex.uniforms.p.value.set(1/b.renderTargetBright.width, 1/b.renderTargetBright.height); va(this.ex, b.renderTargetBright); let e = b.renderTargetBright;
    for (let i = 0; i < b.nMips; i++) { const m = b.separableBlurMaterials[i], u = m.uniforms; u.colorTexture.value = e.texture; u.direction.value = UnrealBloomPass.BlurDirectionX; va(m, b.renderTargetsHorizontal[i]); u.colorTexture.value = b.renderTargetsHorizontal[i].texture; u.direction.value = UnrealBloomPass.BlurDirectionY; va(m, e = b.renderTargetsVertical[i]); }
    const u = b.compositeMaterial.uniforms; u.bloomStrength.value = 1; u.bloomRadius.value = b.radius; u.bloomTintColors.value = b.bloomTintColors; va(b.compositeMaterial, b.renderTargetsHorizontal[0]);
  }
  // haut de l'image un peu plus profond sur toute la largeur, comme un filtre dégradé : le titre blanc reste lisible, sans tache autour de lui (a = 0 : rien)
  coin(a) { this.q.material.uniforms.uA.value = a ? .12 : 0; }
  // étalonnage : s = 4 poids de saison, n = nuit (0 à 1)
  saison(s, n) { const m = (a, nu) => { const j = a.reduce((x, v, i) => x+v*s[i], 0); return j+(nu-j)*n; }; this.q.material.uniforms.uG.value.set(m([1.02, 1.10, 1.02, 1.02], .92), m([.5, .65, .3, .2], .2), m([.5, .5, .45, .9], .8), m([.8, .9, 1, 1], 0)); this.expo = m([.90, .97, .88, .74], 1.0); }
  image(scene, cam, n) {
    const R = this.R, c = this.cible(n), u = this.q.material.uniforms; R.setRenderTarget(c); R.render(scene, cam); const halo = this.force > .02;
    if (halo) this.halo(c.texture); u.tS.value = c.texture; u.tH.value = halo ? this.bloom.renderTargetsHorizontal[0].texture : this.noir; u.uH.value = halo ? this.force : 0; u.uE.value = this.expo; R.setRenderTarget(null); this.q.render(R); return c;
  }
}
