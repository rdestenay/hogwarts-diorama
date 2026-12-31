// Render chain: scene -> HDR target (several resolution levels, kept in memory) -> halo (night) -> output. The canvas is never resized to fit: that would clear it (black image).
import { THREE, COD, U } from './common.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { Tempo } from './tempo.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export const NIVEAUX = [1, .82, .67, .54];
// depth blur: one pass, 24 spiral taps, radius = the pixel's circle of confusion. Mode 1: miniature (soft blur in front of and behind the focus); mode 2: distant background only. A tap counts only if its own blur reaches the centre: a sharp pixel (tower) never bleeds onto the background.
// Same code in its own pass (fm) or read in place by the final pass (define FLOU).
const flouU = () => ({ fT: { value: null }, fD: { value: null }, fPx: { value: new THREE.Vector2() }, fM: { value: 1 }, fF: { value: 3 }, fK: { value: 1 }, fNr: { value: new THREE.Vector2(.001, 40) }, fR: { value: 6 } });
const FLOU = `uniform sampler2D fT,fD;uniform vec2 fPx,fNr;uniform float fM,fF,fK,fR;
float lin(float z){return fNr.x*fNr.y/(fNr.y-(fNr.y-fNr.x)*z);}
float F=3.;float coc(float z){float L=lin(z);float x;if(fM<1.5){x=max(0.,abs(L-F)/F-.35);x=1.-exp(-x*1.1);}else{float a0=max(F*3.,7.5);x=smoothstep(a0,a0*2.6,L);}return x*fR*fK;}
vec3 flou(vec2 v){float z0=texture2D(fD,v).r;F=fF;if(F<0.){F=lin(texture2D(fD,vec2(.5)).r);if(F>fNr.y*.5)F=3.;}
 float c0=coc(z0);vec4 o=texture2D(fT,v);if(c0<.35)return o.rgb;
 vec3 a=o.rgb;float w=1.;float R=c0;for(int i=0;i<24;i++){float fi=float(i)+.5,r=sqrt(fi/24.),an=fi*2.39996;vec2 e=vec2(cos(an),sin(an))*r*R;float dr=length(e);vec2 u=v+e*fPx;float zs=texture2D(fD,u).r;float cs=coc(zs);float ww=clamp(cs-dr+1.,0.,1.);if(lin(zs)<lin(z0)*.97)ww*=clamp(cs/max(c0,1e-3),0.,1.);a+=texture2D(fT,u).rgb*ww;w+=ww;}
 return a/w;}
`;
export { Tempo };
const NET = +(new URLSearchParams(location.search).get('net') ?? .16);          // sharpening after the temporal pass
export class Rendu {
  constructor(R) {
    this.R = R; this.cibles = new Map(); this.w = this.h = 4; this.msaa = 4; this.fxaa = false; this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .4, .55, 1); this.force = 0; this.expo = 1; this.flou = 0; this.mise = 3; this.fort = 1; this.dep = false; this.fl = null; this.tempo = null; this.noir = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.noir.needsUpdate = true;
    // extraction: 16 taps covering the whole footprint of the small target, weighted by 1/(1+luminance); soft knee. Fixed output size, whatever the resolution level.
    this.ex = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { t: { value: null }, s: { value: 1 }, p: { value: new THREE.Vector2() } }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: COD + `\n#define KARIS ${new URLSearchParams(location.search).get('karis') ?? .12}\nvarying vec2 v;uniform sampler2D t;uniform float s;uniform vec2 p;void main(){vec3 a=vec3(0.);float w=0.;for(int i=0;i<4;i++)for(int j=0;j<4;j++){vec2 o=(vec2(float(i),float(j))-1.5)*.5;vec3 c=min(dec(texture2D(t,v+o*p).rgb),12.);float l=max(c.r,max(c.g,c.b)),k=exp(-dot(o,o)*.9)/(1.+KARIS*l);float e=clamp(l-s*.4,0.,s*1.2);e=max(e*e/(2.4*s),l-s);a+=c*max(e,0.)/max(l,1e-4)*k;w+=k;}gl_FragColor=vec4(a/w,1.);}` });

    this.fm = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: flouU(), vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;' + FLOU + 'void main(){gl_FragColor=vec4(flou(v),1.);}' });
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.uq = { tS: { value: null }, tH: { value: null }, uH: { value: 0 }, uE: { value: 1 }, uA: { value: 0 }, uF: { value: 0 }, uPx: { value: new THREE.Vector2() }, uG: { value: new THREE.Vector4(1, 0, 0, 0) }, ...flouU() }, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: COD + `varying vec2 v;uniform sampler2D tS,tH;uniform float uH,uE,uA,uF;uniform vec2 uPx;uniform vec4 uG;
#ifdef FLOU
${FLOU}
#endif
// cheap edge smoothing for the low quality (no MSAA): works on the packed colours, which are already compressed to 0..1
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}
vec3 fx(){
#ifdef FLOU
return flou(v);
#endif
vec3 M=texture2D(tS,v).rgb;
 // after the temporal pass : gives back the sharpness it takes, never beyond the colours around (no halo)
 if(uF<0.){vec3 a=texture2D(tS,v+vec2(-uPx.x,0.)).rgb,b=texture2D(tS,v+vec2(uPx.x,0.)).rgb,c=texture2D(tS,v+vec2(0.,-uPx.y)).rgb,d=texture2D(tS,v+vec2(0.,uPx.y)).rgb;return clamp(M-uF*(4.*M-a-b-c-d),min(M,min(min(a,b),min(c,d))),max(M,max(max(a,b),max(c,d))));}
 if(uF<.5)return M;vec2 p=uPx;vec3 a=texture2D(tS,v+vec2(-1.,-1.)*p).rgb,b=texture2D(tS,v+vec2(1.,-1.)*p).rgb,c=texture2D(tS,v+vec2(-1.,1.)*p).rgb,d=texture2D(tS,v+vec2(1.,1.)*p).rgb;
 float lM=lu(M),lA=lu(a),lB=lu(b),lC=lu(c),lD=lu(d),mn=min(lM,min(min(lA,lB),min(lC,lD))),mx=max(lM,max(max(lA,lB),max(lC,lD)));if(mx-mn<max(.07,mx*.25))return M;
 vec2 g=vec2(-((lA+lB)-(lC+lD)),(lA+lC)-(lB+lD));float r=1./(min(abs(g.x),abs(g.y))+max((lA+lB+lC+lD)*.03125,.0078));g=clamp(g*r,-8.,8.)*p;
 vec3 q=.5*(texture2D(tS,v+g*(1./3.-.5)).rgb+texture2D(tS,v+g*(2./3.-.5)).rgb),w=q*.5+.25*(texture2D(tS,v-g*.5).rgb+texture2D(tS,v+g*.5).rgb);float lw=lu(w);return lw<mn||lw>mx?q:w;}
// courbe de tons : pied léger, milieu droit (les aplats gardent leur couleur), épaule longue (la neige ne brûle pas)
vec3 f(vec3 x){const float m=.20,l=.31,s0=m+l,s1=m+(1.-m)*l,cp=1./(1.-s1);vec3 w0=1.-smoothstep(0.,m,x),w2=step(s1,x);vec3 t=m*pow(x/m,vec3(1.15)),e=1.-(1.-s1)*exp(-cp*(x-s1));return mix(mix(x,t,w0),e,w2);}
void main(){vec3 c=dec(fx())+uH*texture2D(tH,v).rgb;c=clamp(c,0.,200.)*uE;
 // une lueur très vive vire au clair au lieu de rester d'une seule couleur ; puis étalonnage : uG = (saturation, vert vers olive, ombres bleues, lumières chaudes)
 float mx=max(c.r,max(c.g,c.b));c=mix(c,vec3(mx),.25*smoothstep(1.,7.,mx));c=f(c);float y=dot(c,vec3(.2126,.7152,.0722)),ve=max(0.,c.g-max(c.r,c.b));c+=ve*uG.y*vec3(.42,-.30,.06);c=mix(vec3(y),c,uG.x);c*=1.+uG.z*(1.-smoothstep(0.,.35,y))*vec3(-.10,-.01,.14)+uG.w*smoothstep(.25,.9,y)*vec3(.04,.008,-.06);c=clamp(c,0.,1.);
 c=mix(c*12.92,1.055*pow(c,vec3(1./2.4))-.055,step(.0031308,c));c*=1.-uA*smoothstep(.55,1.,v.y);float n=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;gl_FragColor=vec4(c+n/255.,1.);}` }));
    // veil of the passage Wizard / Muggle : what is appearing (alpha below 1 in the scene target) is blurred, mostly upwards, and spreads softly around itself. Only during the passage (this.voile)
    // Two steps : the blur at half size (veil colour, coverage), then laid over the image.
    const pl = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', mat = (u, f) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: pl, fragmentShader: 'varying vec2 v;uniform sampler2D t;' + f });
    this.voile = 0; this.vl = this.vd = null; this.mv = mat({ t: { value: null }, r: { value: new THREE.Vector2() } }, `uniform vec2 r;float k(float a){return a<.02?0.:clamp((1.-a)*4.,0.,1.);}void main(){vec3 s=vec3(0.);float w=0.,n=0.,g=6.283*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));for(int i=0;i<20;i++){float f=(float(i)+.5)/20.,q=sqrt(f),a=float(i)*2.39996+g;vec4 c=texture2D(t,v+vec2(cos(a),sin(a))*q*r);float p=1.-.75*f,m=k(c.a)*p;s+=c.rgb*m;w+=m;n+=p;}gl_FragColor=vec4(s/max(w,1e-4),w/n);}`);
    this.mc = mat({ t: { value: null }, d: { value: null }, p: { value: new THREE.Vector2() } }, `uniform sampler2D d;uniform vec2 p;void main(){vec3 o=texture2D(t,v).rgb,s=vec3(0.);float w=0.;for(int i=0;i<4;i++){vec4 c=texture2D(d,v+(vec2(i&1,i>>1)-.5)*1.6*p);s+=c.rgb*c.a;w+=c.a;}gl_FragColor=vec4(w<.004?o:mix(o,s/w,clamp(w*.34,0.,1.)),1.);}`);
    // same final pass with the depth of field read in place (one full-screen pass less), used when the scene target has the size of the canvas
    this.qf = new FullScreenQuad(Object.assign(this.q.material.clone(), { uniforms: this.uq, defines: { FLOU: 1 } })); this.fusion = true;
  }
  taille(w, h, msaa = 4) { if (w === this.w && h === this.h && msaa === this.msaa) return; this.w = w; this.h = h; this.msaa = msaa; for (const c of this.cibles.values()) c.dispose(); this.cibles.clear(); this.fl?.dispose(); this.fl = null; this.bloom.setSize(w/2, h/2); }
  // every pass's shader compiled ahead (KHR_parallel_shader_compile when present) : the separate depth of field and the plain final pass are first used when the resolution drops while moving, the halo at nightfall
  // one program at a time, pas() between two (a displayed frame) : never a long stall of the graphics process
  async chauffe(cam, pas = async () => {}) {
    const R = this.R, b = this.bloom, q = b._fsQuad, L = [[this.q._mesh, null, null], [this.qf._mesh, null, null], ...[this.fm, this.mv, this.mc, this.ex, ...b.separableBlurMaterials, b.compositeMaterial].map(m => [q._mesh, m, b.renderTargetBright])];
    for (const [o, m, c] of L) { const r = R.getRenderTarget(), a = o.material; if (m) o.material = m; R.setRenderTarget(c); let p; try { p = R.compileAsync(o, cam); } finally { o.material = a; R.setRenderTarget(r); } await p.catch(() => {}); await pas(); }
  }
  cible(n) { let c = this.cibles.get(n); if (!c) this.cibles.set(n, c = new THREE.WebGLRenderTarget(Math.max(4, Math.round(this.w*NIVEAUX[n])), Math.max(4, Math.round(this.h*NIVEAUX[n])), { type: THREE.HalfFloatType, samples: this.msaa, depthTexture: this.dep ? Object.assign(new THREE.DepthTexture(Math.max(4, Math.round(this.w*NIVEAUX[n])), Math.max(4, Math.round(this.h*NIVEAUX[n])), THREE.FloatType), {}) : null })); return c; }
  halo(tex) {          // extraction, blurs, sum: the steps of UnrealBloomPass, without the final blend into the MSAA target
    const R = this.R, b = this.bloom, q = b._fsQuad, va = (m, c) => { q.material = m; R.setRenderTarget(c); q.render(R); }; this.ex.uniforms.t.value = tex; this.ex.uniforms.s.value = b.threshold; this.ex.uniforms.p.value.set(1/b.renderTargetBright.width, 1/b.renderTargetBright.height); va(this.ex, b.renderTargetBright); let e = b.renderTargetBright;
    for (let i = 0; i < b.nMips; i++) { const m = b.separableBlurMaterials[i], u = m.uniforms; u.colorTexture.value = e.texture; u.direction.value = UnrealBloomPass.BlurDirectionX; va(m, b.renderTargetsHorizontal[i]); u.colorTexture.value = b.renderTargetsHorizontal[i].texture; u.direction.value = UnrealBloomPass.BlurDirectionY; va(m, e = b.renderTargetsVertical[i]); }
    const u = b.compositeMaterial.uniforms; u.bloomStrength.value = 1; u.bloomRadius.value = b.radius; u.bloomTintColors.value = b.bloomTintColors; va(b.compositeMaterial, b.renderTargetsHorizontal[0]);
  }
  // top of the image slightly deeper across the full width, like a gradient filter: the white title stays readable, without a stain around it (a = 0: nothing)
  coin(a) { this.q.material.uniforms.uA.value = a ? .12 : 0; }
  // calibration: s = 4 season weights, n = night (0 to 1)
  saison(s, n) { const m = (a, nu) => { const j = a.reduce((x, v, i) => x+v*s[i], 0); return j+(nu-j)*n; }; this.q.material.uniforms.uG.value.set(m([.98, 1.01, 1.0, 1.0], 1.06), m([.5, .65, .3, .2], .2), m([.4, .4, .4, .65], .5), m([.7, .75, 1, .6], 1.4)); this.expo = m([.90, .97, .88, .74], 1.0); }
  // depth blur: active only if a value is requested; the targets are rebuilt (with readable depth) on change
  regleFlou(u, c, cam) { u.fT.value = c.texture; u.fD.value = c.depthTexture; u.fPx.value.set(1/c.width, 1/c.height); u.fM.value = this.flou; u.fF.value = this.mise; u.fK.value = this.fort; u.fNr.value.set(cam.near, cam.far); u.fR.value = c.height*(this.flou === 1 ? .0075 : .011); }
  flouPasse(c, cam) {
    const R = this.R;
    if (!this.fl || this.fl.width !== c.width || this.fl.height !== c.height) { this.fl?.dispose(); this.fl = new THREE.WebGLRenderTarget(c.width, c.height, { type: THREE.HalfFloatType }); }
    this.regleFlou(this.fm.uniforms, c, cam);
    const q = this.bloom._fsQuad; q.material = this.fm; R.setRenderTarget(this.fl); q.render(R); return this.fl;
  }
  voilePasse(c) {
    const R = this.R, W = c.width, h = c.height, w2 = W >> 1, h2 = h >> 1, q = this.bloom._fsQuad, a = R.autoClear, neuf = (o, w, k) => o && o.width === w && o.height === k ? o : (o?.dispose(), new THREE.WebGLRenderTarget(w, k, { type: THREE.HalfFloatType, depthBuffer: false }));
    this.vl = neuf(this.vl, W, h); this.vd = neuf(this.vd, w2, h2); R.autoClear = false; this.mv.uniforms.t.value = c.texture; this.mv.uniforms.r.value.set(.013*h/W, .024); q.material = this.mv; R.setRenderTarget(this.vd); q.render(R);
    const u = this.mc.uniforms; u.t.value = c.texture; u.d.value = this.vd.texture; u.p.value.set(1/w2, 1/h2); q.material = this.mc; R.setRenderTarget(this.vl); q.render(R); R.autoClear = a; return { texture: this.vl.texture, depthTexture: c.depthTexture, width: W, height: h };
  }
  image(scene, cam, n) {
    const ta = this.tempo, on = this.flou > 0, dp = on || !!ta || this.voile === 2; if (dp !== this.dep) { this.dep = dp; for (const c of this.cibles.values()) c.dispose(); this.cibles.clear(); }
    const R = this.R, u = this.q.material.uniforms; let c = this.cible(n); R.setRenderTarget(c); ta?.decale(cam, c.width, c.height); R.render(scene, cam); ta?.remet(cam); const c0 = c; if (this.voile > 0) c = this.voile === 2 && c.depthTexture ? this.passage.applique(R, scene, cam, c, this.bloom._fsQuad, this.fondu) : this.voilePasse(c);          // PASSAGE
    const halo = this.force > .02, ac = R.autoClear;
    const cv = R.domElement, fus = on && !ta && this.fusion && !this.fxaa && c.width === cv.width && c.height === cv.height, src0 = on && !fus ? (R.autoClear = false, this.flouPasse(c, cam)) : c, src = ta ? ta.passe(R, src0, c, cam, cv.width, cv.height) : src0; R.autoClear = ac; if (fus) this.regleFlou(u, c, cam);          // fused : the final pass samples the scene target at its own texel centres, so the blur is computed exactly where the separate pass would have stored it
    if (this.muet) return c0;          // warm-up : every pass is run, nothing reaches the screen
    if (halo) this.halo(ta ? src.texture : c.texture); u.tS.value = src.texture; u.tH.value = halo ? this.bloom.renderTargetsHorizontal[0].texture : this.noir; u.uH.value = halo ? this.force*1.3 : 0; u.uE.value = this.expo; u.uF.value = ta ? -NET : this.fxaa ? 1 : 0; u.uPx.value.set(1/src.width, 1/src.height); R.setRenderTarget(null); R.autoClear = false; (fus ? this.qf : this.q).render(R); R.autoClear = ac; return c0;          // depth of field and final pass : opaque full-screen quads without depth test, every pixel written, so no clear before them
  }
}
