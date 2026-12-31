// PASSAGE between the ruin and the castle, one per elementary block (object of niv_*.json), after the clip of episode 2, 44:35 to 44:46.
// One clock only, in seconds of the clip (uPaT) : forwards the castle appears, backwards it vanishes, and everything drawn is a function of that clock (noise and sway included), so the way back is the exact reverse and changing one's mind halfway is continuous.
// Each block : haze at its foot (t0), its own lamps and windows as vertical streaks (t1), blurred image that rises (t2 : readable), sharp from the foot (tb) to the top (t3), last wisps (tf).
//   1. main image : the stone of the castle comes in sharp behind a front that climbs (moldu.js, MO_COUPE) ; the ruin leaves behind the same front ;
//   2. layer : the simplified castle (one draw, the mesh of the lake reflection, same material) in a small target, only the blocks that are on their way ; blurred upwards by the card, lamps more than stone ;
//   3. a few soft veils per block, in the same small target : haze of the foot, column, wisps of the top.
// Nothing runs, and nothing is kept on screen, outside the passage.
import * as THREE from 'three';
const f = (v = 0) => ({ value: v }), K = 1/293;
export const T0 = 2.1, T1 = 9.8;
export const UP = { uPaK: f(), uPaT: f(T1), uPaC: f(), uPaPx: f(1) };
// ---------- shader side
// ob : object ; rows 1 to 3 of uMoO : (t0, t1, t2, t3), (tb, tf, light, seed), (foot, top, -, -) in metres
export const PA_BASE = `uniform float uPaK,uPaT;`;
export const PA_PARS = `uniform float uPaC,uPaPx;vec4 paA,paB,paD;
void paLit(float ob,vec3 p){int i=int(ob+.5);paA=texelFetch(uMoO,ivec2(i,1),0);paB=texelFetch(uMoO,ivec2(i,2),0);paD=texelFetch(uMoO,ivec2(i,3),0);if(paD.z>.5){float t=textureLod(uMoR,(p.xz/293.-uMoC.xy)/uMoC.zw,0.).b;paA=vec4(t-1.5,t-1.,t+.1,t+.9);paB.x=t+.9;paB.z*=.3;}}          // third number of the last row : spread over the whole site (lanterns, ground), or unknown : time of the place

float paTs(float y){return mix(paB.x,paA.w,clamp((y-paD.x)/max(paD.y-paD.x,1.),0.,1.));}
`;
// layer : p metres, mk kind of material ; sets moA (coverage + 2 x radius of the blur, packed), paG (light), paF (0 blurred, 1 sharp)
export const PA_COUCHE = (p, mt, ob) => `float paG=0.,paF=1.,paV=1.;if(uPaC>.5){vec3 mp=${p};int mk=int(uMoM[${mt}]+.5);moldOb(${ob});paLit(${ob},mp);float ts=paTs(mp.y),h=clamp((mp.y-paD.x)/max(paD.y-paD.x,1.),0.,1.);if(mk>2||moldReste>.5||uPaT<paA.y||uPaT>ts+.40)discard;
 paF=clamp((uPaT-paA.y)/max(ts-paA.y,.2),0.,1.);paV=1.-smoothstep(ts-.05,ts+.40,uPaT);
 float mo=smoothstep(0.,1.,(uPaT-paA.y)/max(paA.z-paA.y,.3)*1.55-h),n=smoothstep(.22,.75,bruit(mp*vec3(.13,.045,.13)+vec3(paB.w*9.,-uPaT*.30,paB.w*5.))),cv=mo*mix((.40+.50*n)*mix(.62,1.,smoothstep(.1,.5,paB.z)),1.,smoothstep(.45,.95,paF))*paV;
 float r=mix(mix(2.0,5.2,smoothstep(.02,.26,paF)),0.,smoothstep(.22,1.,paF))*(.75+.5*h)*K293*uPaPx/max(vViewPosition.z,1e-4),b=clamp(floor(sqrt(min(r,48.)/48.)*15.+.5),0.,15.);paG=paB.z*smoothstep(0.,.35,uPaT-paA.y)*(1.-smoothstep(.35,.95,paF));moA=b+.98*clamp(cv,.004,1.);}else `.replace('K293', '0.0034130');
export const PA_LUM = `if(uPaC>.5){float o=smoothstep(.10,.80,uPaT-paA.y),b0=1.-smoothstep(.25,1.,paF);diffuseColor.rgb*=mix(vec3(1.),mix(vec3(.62,.58,.54),vec3(.60,.47,.40),uNuit),b0);totalEmissiveRadiance=mix(totalEmissiveRadiance,max(totalEmissiveRadiance.r,totalEmissiveRadiance.g)*vec3(1.,.70,.45),.55*b0*o)*mix(1.,mix(.16,1.,smoothstep(.12,.55,paB.z)),b0);totalEmissiveRadiance*=mix(vec3(1.),mix(mix(vec3(.55,.42,.36),vec3(2.7,1.15,.32),smoothstep(.2,.8,paB.z)),vec3(1.10,1.06,1.06),o)*(1.+1.5*paB.z*o),smoothstep(1.,.45,paF))*paV*smoothstep(0.,1.,(uPaT-paA.y)*1.5+.45-1.25*clamp((pM.y*293.-paD.x)/max(paD.y-paD.x,1.),0.,1.));{float bl=1.-smoothstep(.25,1.,paF);totalEmissiveRadiance+=paV*bl*mix(uHorizon*.20,mix(vec3(.013,.0085,.0065),vec3(.62,.37,.235),paG*paB.z*o*(1.-.72*clamp((pM.y*293.-paD.x)/max(paD.y-paD.x,1.),0.,1.))),smoothstep(.1,.8,uNuit));}}else `;
const PLEIN = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', COD = `vec3 cod(vec3 c){c=clamp(c,0.,60.);return c/(1.+max(c.r,max(c.g,c.b)));}vec3 dec(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.012);}`;
const LIN = `uniform vec2 uNr;float lin(float z){return uNr.x*uNr.y/(uNr.y-(uNr.y-uNr.x)*z);}`;
const BR = `float h2(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}float br(vec2 x){vec2 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`;
const passe = (u, frag) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: u, vertexShader: PLEIN, fragmentShader: frag, glslVersion: THREE.GLSL3 });
export class Passage {
  constructor() {
    this.L0 = this.LA = this.LB = this.LC = null; this.cam = new THREE.PerspectiveCamera(); this.voiles = null; this.actif = false;
    // blur 1, upwards : every point of the layer spreads over its own radius (short steps near the centre). The bright part (lamps, windows) spreads more, mostly up, and adds light without hiding what is behind
    this.a = passe(this.ua = { t: f(null), d: f(null), dm: f(null), p: { value: new THREE.Vector2() }, uNr: { value: new THREE.Vector2() }, uPaT: UP.uPaT, uPaPx: UP.uPaPx, uNuit: f(1) }, `layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;varying vec2 v;uniform sampler2D t;uniform highp sampler2D d,dm;uniform vec2 p;uniform float uPaT,uPaPx,uNuit;${COD}${LIN}${BR}
void main(){vec3 C=vec3(0.),S=vec3(0.);float A=0.,R=0.,Q=0.,j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));const float M=104.;
 float on=(br(vec2(v.x/p.x*.022,v.y/p.y*.030-uPaT*1.1))-.5)*2.;          // warm air : slow sideways sway, only where the image is still blurred
 for(int i=0;i<30;i++){float s=(float(i)+j)/15.-1.,y=s*abs(s)*M,w=2.*abs(s)*M/15.+.25;ivec2 k=ivec2(floor(gl_FragCoord.xy+vec2(0.,y)));ivec2 n=textureSize(t,0);if(k.y<0||k.y>=n.y)continue;
  vec4 c=texelFetch(t,k,0);if(c.a<=0.)continue;float b=floor(c.a),r=b/15.;r=r*r*48.;int dx=int(floor(on*r*.55+.5));if(dx!=0){k.x=clamp(k.x+dx,0,n.x-1);c=texelFetch(t,k,0);if(c.a<=0.)continue;b=floor(c.a);r=b/15.;r=r*r*48.;}
  float zl=lin(texelFetch(d,k,0).r),zm=lin(textureLod(dm,(vec2(k)+.5)*p,0.).r),vu=1.-smoothstep(.010,.024,zl-zm);if(vu<=0.)continue;
  float cv=(c.a-b)/.98*vu,si=max(r*.62,.75),g=exp(-.5*y*y/(si*si))*w/(si*2.507);vec3 e=dec(c.rgb);C+=e*cv*g;A+=cv*g;R+=r*cv*g;Q+=cv*g;
  float l=max(e.r,e.g),ss=max(r*(y<0.?.95:.85),.8),gs=exp(-.5*y*y/(ss*ss))*w/(ss*2.507);S+=mix(e,l*vec3(1.,.70,.49),.55*smoothstep(.22,.40,e.g/max(e.r,1e-3)))*smoothstep(.16,.60,l)*gs*smoothstep(1.5,6.,r)*vu*mix(.10,1.,uNuit);R+=r*gs*.02;Q+=gs*.02;}
 A=min(A,1.);float lS=max(S.r,S.g);A=max(A,min(.55,lS*.6));o0=vec4(C+S*.50/(1.+.35*lS),A);o1=vec4(R/max(Q,1e-4),0.,0.,1.);}`);
    this.b = passe(this.ub = { t: f(null), r: f(null), p: { value: new THREE.Vector2() } }, `layout(location=0) out vec4 o0;varying vec2 v;uniform sampler2D t,r;uniform vec2 p;void main(){vec4 s=vec4(0.);float W=0.,j=fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.00584,.06711))));for(int i=0;i<15;i++){float q=(float(i)+j)/7.5-1.,x=q*abs(q)*52.,w=2.*abs(q)*52./7.5+.25;vec2 u=v+vec2(x*p.x,0.);float q2=texture(r,u).r,a=max(q2*mix(.08,.42,smoothstep(5.,15.,q2)),.6),g=exp(-.5*x*x/(a*a))*w/a;s+=texture(t,u)*g;W+=g;}o0=s/2.507;o0.a=min(o0.a,1.);}`);
    this.c = passe(this.uc = { t: f(null), l: f(null), p: { value: new THREE.Vector2() } }, `layout(location=0) out vec4 o0;varying vec2 v;uniform sampler2D t,l;uniform vec2 p;${COD}void main(){vec3 o=texture(t,v).rgb;vec4 s=vec4(0.);for(int i=0;i<4;i++)s+=texture(l,v+(vec2(i&1,i>>1)-.5)*1.3*p)*.25;o0=vec4(s.a<.002&&max(s.r,s.g)<.002?o:cod(dec(o)*(1.-clamp(s.a,0.,1.))+s.rgb),1.);}`);
  }
  // veils : one instance per veil. aP : centre x, foot y, centre z, kind (0 haze of the foot, 1 column, 2 wisp of the top) ; aE : half extents x, z, height, light ; aT : start, full, fade, end ; aS : seed
  pose(tab, U) {
    this.voiles?.geometry.dispose(); const P = [], E = [], T = [], S = []; const met = (o, k, x, y, z, hx, hz, h, l, t, s) => { P.push(x*K, y*K, z*K, k); E.push(hx*K, hz*K, h*K, l); T.push(...t); S.push(s, o.h); };
    for (const o of tab) { if (!o || o.h < 4 || !o.voile) continue; const s = o.graine, L = Math.max(o.hx, o.hz); met(o, 0, o.x, o.pied-6, o.z, o.hx*1.15+3, o.hz*1.15+3, Math.min(22, 10+o.h*.4), o.lum, [o.t0, o.t0+.6, o.t2, o.t3], s);
      if (o.h > 16) met(o, 1, o.x, o.pied, o.z, Math.min(o.hx, 11)*(o.h > 55 ? 1.5 : 1)+1.5, Math.min(o.hz, 11)*(o.h > 55 ? 1.5 : 1)+1.5, o.h*(o.h > 55 ? 1.22 : 1.12), o.lum, o.h > 55 ? [o.t0+.55, o.t1+.5, o.tb, o.t3-.1] : [o.t1-.05, o.t1+.7, o.tb, o.t3-.1], s+.31);
      if (o.h > 55 && L < 26 && o.lum > .2) met(o, 2, o.x, o.haut-6, o.z, 7, 7, 20, .35+.65*o.lum, [o.t3-1.1, o.t3-.3, o.t3+.1, o.tf], s+.62); }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const [n, a, k] of [['aP', P, 4], ['aE', E, 4], ['aT', T, 4], ['aS', S, 2]]) g.setAttribute(n, new THREE.InstancedBufferAttribute(new Float32Array(a), k)); g.instanceCount = P.length/4;
    this.uv = { uPaT: UP.uPaT, dm: f(null), uNr: this.ua.uNr, uNuit: U.uNuit, uNeige: U.uNeige, uAmbHaut: U.uAmbHaut, uHorizon: U.uHorizon, q: { value: new THREE.Vector2() } };
    const m = this.mv ??= new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, uniforms: this.uv,
      vertexShader: `attribute vec4 aP,aE,aT;attribute vec2 aS;uniform float uPaT;varying vec2 vU,vM;varying float vK,vA,vZ,vL,vS,vP,vH;void main(){float a=smoothstep(aT.x,aT.y,uPaT)*(1.-smoothstep(aT.z,aT.w,uPaT));vA=a;vK=aP.w;vL=aE.w;vS=aS.x;vH=aE.z;vP=(uPaT-aT.x)/max(aT.w-aT.x,.1);vec3 c=aP.xyz;vec3 d=c-cameraPosition;vec3 r=normalize(vec3(-d.z,0.,d.x));float w=length(vec2(r.x*aE.x,r.z*aE.y)),h=aE.z;if(vK>1.5){c.y+=h*.55*vP;}vec3 q=c+r*position.x*w*(vK>.5?1.25:1.1)+vec3(0.,position.y*h,0.);vU=vec2(position.x,position.y);vM=vec2(position.x*w,position.y*h)*293.;vec4 e=viewMatrix*vec4(q,1.);float a2=min(w,h);e.xyz*=1.-min(a2*.6/max(-e.z,1e-4),.5);vZ=-e.z;gl_Position=projectionMatrix*e;if(a<=.003)gl_Position=vec4(2.,2.,2.,1.);}`,
      fragmentShader: `varying vec2 vU,vM;varying float vK,vA,vZ,vL,vS,vP,vH;uniform float uPaT,uNuit,uNeige;uniform vec3 uAmbHaut,uHorizon;uniform vec2 q;uniform highp sampler2D dm;${LIN}${BR}
void main(){float zm=lin(texture2D(dm,gl_FragCoord.xy*q).r),so=smoothstep(-.030,.022,zm-vZ);if(so<=0.)discard;vec2 m=vM+vS*91.;float h1=vH,n=br(vec2(m.x*.16+.8*br(m*.09+uPaT*.4),m.y*.075-uPaT*.55))*.62+br(vec2(m.x*.37,m.y*.17-uPaT*.9)+7.)*.38,x=abs(vU.x),y=vU.y,a;
 if(vK<.5){y/=.55+.95*br(vec2(m.x*.055,3.+uPaT*.15));float g=br(m*.062+vec2(3.,-uPaT*.12));a=(1.-smoothstep(.15,1.,length(vec2(x,(y-.42)/.55))+.95*(g-.5)))*smoothstep(.22,.78,.35*n+.65*g+.06)*.60;}
 else if(vK<1.5){float o=(br(vec2(y*2.6+vS*7.,uPaT*.55))-.5)*.50*y;x=abs(vU.x*1.25-o);a=(1.-smoothstep(.22,1.02,x*(1.+.35*y)+.55*(n-.5)))*smoothstep(0.,.10,y)*(1.-smoothstep(.55,.98,y+.10*x+.40*(n-.5)))*smoothstep(-.10,.75,n)*mix(.5,.95,smoothstep(.12,.22,h1));}
 else{float o=(br(vec2(y*1.7+vS*5.,uPaT*.35))-.5)*1.3;x=abs(vU.x*1.4-o);a=(1.-smoothstep(0.,.70+.2*n,x))*smoothstep(0.,.30,y)*(1.-smoothstep(.40,1.,y))*smoothstep(.15,.8,n)*.17;}
 a*=vA*so;if(a<=.002)discard;vec3 nu=vK<.5?mix(vec3(.026,.019,.016),vec3(.110,.062,.036),vL*(1.-.6*y)):mix(vec3(.030,.021,.018),vec3(.150,.088,.060),vL*(1.-.5*y));if(vK>1.5)nu=mix(vec3(.10,.085,.085),vec3(.34,.235,.185),vL);vec3 jo=mix(uHorizon,vec3(dot(uHorizon,vec3(.3,.55,.15))),.55)*vec3(.86,.82,.78);
 a*=mix(vK<.5?.72:.60,1.,uNuit);gl_FragColor=vec4(mix(jo,nu,smoothstep(.1,.8,uNuit))*a,a);}` }); m.uniforms = this.uv;
    this.voiles = new THREE.Mesh(g, m); this.voiles.frustumCulled = false; this.sv ??= new THREE.Scene(); this.sv.clear(); this.sv.add(this.voiles); this.nb = P.length/4;
  }
  cibles(w, h) {
    if (this.L0?.width === w && this.L0.height === h) return; for (const k of ['L0', 'LA', 'LB']) this[k]?.dispose(); const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.L0 = new THREE.WebGLRenderTarget(w, h, { ...o, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, depthTexture: new THREE.DepthTexture(w, h, THREE.FloatType) }); this.LA = new THREE.WebGLRenderTarget(w, h, { ...o, count: 2 }); this.LB = new THREE.WebGLRenderTarget(w, h, o);
  }
  eclaire(scene) { if (!this.lum) { this.lum = true; scene.traverse(o => { if (o.isLight) o.layers.enable(5); }); } }
  // its shaders compiled ahead, one per call of pas(): the first use linked five programs at once, up to 1.4 s on a machine that had never seen them
  async chauffe(R, scene, cam, maille, cible, pas) {
    const M = this.maille?.(); if (M) { await pas(); this.eclaire(scene); const r = R.getRenderTarget(), v = M.visible, l = cam.layers.mask, ml = M.layers.mask; let p; M.visible = true; M.layers.set(5); cam.layers.set(5); R.setRenderTarget(cible); try { p = R.compileAsync(M, cam, scene); } finally { M.visible = v; M.layers.mask = ml; cam.layers.mask = l; R.setRenderTarget(r); } await p.catch(() => {}); }
    for (const [o, m] of [[maille, this.a], [maille, this.b], [maille, this.c], [this.voiles, null]]) { if (!o || !m && o === maille) continue; await pas(); const r = R.getRenderTarget(), a = o.material; if (m) o.material = m; R.setRenderTarget(cible); let p; try { p = R.compileAsync(o, cam); } finally { o.material = a; R.setRenderTarget(r); } await p.catch(() => {}); }
  }
  // c : target of the scene, already drawn (colour, depth) ; gives back the same image with the layer laid over it
  applique(R, scene, cam, c, quad, fondu) {
    const m = this.maille?.(); if (!m || !c.depthTexture || !this.voiles) return c; const h = Math.min(480, Math.round(c.height*.5)), w = Math.round(h*c.width/c.height), a = R.autoClear, r = R.getRenderTarget(), v = m.visible, lay = cam.layers.mask, ml = m.layers.mask, au = scene.matrixWorldAutoUpdate, cc = R.getClearColor(this.k ??= new THREE.Color()).clone(), ca = R.getClearAlpha(), va = (mat, t) => { quad.material = mat; R.setRenderTarget(t); quad.render(R); };
    this.cibles(w, h); this.eclaire(scene);
    fondu?.(false); UP.uPaC.value = 1; UP.uPaPx.value = h/2*cam.projectionMatrix.elements[5]; m.visible = true; m.layers.set(5); cam.layers.set(5); scene.matrixWorldAutoUpdate = false; m.updateWorldMatrix(true, false); R.autoClear = false; R.setClearColor(0, 0); R.setRenderTarget(this.L0); R.clear(); const bg = scene.background; scene.background = null; R.render(scene, cam); scene.background = bg; m.visible = v; m.layers.mask = ml; cam.layers.mask = lay; scene.matrixWorldAutoUpdate = au; UP.uPaC.value = 0; fondu?.(true); R.setClearColor(cc, ca);
    const u = this.ua; u.t.value = this.L0.texture; u.d.value = this.L0.depthTexture; u.dm.value = c.depthTexture; u.p.value.set(1/w, 1/h); u.uNr.value.set(cam.near, cam.far); u.uNuit.value = this.uv.uNuit.value; va(this.a, this.LA);
    this.ub.t.value = this.LA.textures[0]; this.ub.r.value = this.LA.textures[1]; this.ub.p.value.set(1/w, 1/h); va(this.b, this.LB);
    this.uv.dm.value = c.depthTexture; this.uv.q.value.set(1/w, 1/h); R.setRenderTarget(this.LB); R.render(this.sv, cam);
    if (!this.LC || this.LC.width !== c.width || this.LC.height !== c.height) { this.LC?.dispose(); this.LC = new THREE.WebGLRenderTarget(c.width, c.height, { type: THREE.HalfFloatType, depthBuffer: false }); }
    this.uc.t.value = c.texture; this.uc.l.value = this.LB.texture; this.uc.p.value.set(1/w, 1/h); va(this.c, this.LC); R.setRenderTarget(r); R.autoClear = a; return { texture: this.LC.texture, depthTexture: c.depthTexture, width: c.width, height: c.height };
  }
}
// ---------- time of each block
// B boxes (viewer units), noms, lampes [x, y, z] (viewer units), F measured times ([start of the name, t0, t1, t2, tb, t3, tf]). Blocks of the clip : their own times. The others : the times of the measured blocks around (closest first), then height and lamps, by the ratios measured on the clip.
const EPARS = /^(groupe_sol|arb_|che_|repris|paysage|lanternes|haut_sol|colline_|man_soubassements|man_drapeaux)/;
export function horaire(B, noms, lampes, vitres, F) {
  const n = noms.length, O = B.map((b, i) => b && { i, nom: noms[i], x: (b[0]+b[3])*146.5, z: (b[2]+b[5])*146.5, pied: b[1]*293, haut: b[4]*293, h: (b[4]-b[1])*293, hx: (b[3]-b[0])*146.5, hz: (b[5]-b[2])*146.5, nl: 0, epars: +EPARS.test(noms[i]), graine: (i*.6180339)%1, voile: true });
  for (const l of lampes) { const X = l[0]*293, Y = l[1]*293, Z = l[2]*293; let m = 1e9, k = null; for (const o of O) if (o) { const d = Math.hypot(Math.max(Math.abs(X-o.x)-o.hx, 0), Math.max(o.pied-Y, Y-o.haut, 0), Math.max(Math.abs(Z-o.z)-o.hz, 0))+.004*(o.hx+o.hz); if (d < m) { m = d; k = o; } } if (k && m < 6) k.nl++; }
  const lu = o => { const s = o.nl+.12*(vitres[o.i] || 0); return Math.min(1, s/(2+.05*(o.hx+o.hz)*2+.05*o.h)); }, M = [];
  for (const o of O) if (o) { o.lum = lu(o)*(vitres[o.i] ? 1 : .35); const m = F.filter(f => o.nom.startsWith(f[0])).pop(); if (m) { [, o.t0, o.t1, o.t2, o.tb, o.t3, o.tf] = m; if (m[7] !== undefined) o.lum = m[7]; o.vu = true; M.push(o); } }
  const bord = (a, b) => Math.hypot(Math.max(Math.abs(a.x-b.x)-a.hx-b.hx, 0), Math.max(Math.abs(a.z-b.z)-a.hz-b.hz, 0));
  const regle = (o, L) => { let s = 0, w = 0; for (const m of L) { const d = bord(o, m)+4, k = 1/(d*d*d); s += k*m.t0; w += k; } const petit = o.h < 9; o.t0 = w ? s/w : 3; if (!petit) o.t0 += (o.graine-.5)*.9+(o.lum < .15 ? .35 : 0); o.t0 = Math.min(7.3, Math.max(1.75, o.t0)); const g = Math.min(1, o.h/60); o.t1 = o.t0+(petit ? .35 : .55+.25*g); o.t2 = o.t1+(petit ? .8 : 1.0+.8*g); o.tb = o.t2+.1+.25*g; o.t3 = o.t2+(petit ? .6 : .8+.75*g); o.tf = o.t3+.35+.75*g*(.4+.6*o.lum); };
  const grands = O.filter(o => o && !o.vu && o.h >= 9); for (const o of grands) regle(o, M); const tous = M.concat(grands.filter(o => !o.epars)); for (const o of O) if (o && !o.vu && o.h < 9) regle(o, tous);
  for (const o of O) if (o) { const d = Math.max(0, Math.max(o.t3+.42, o.tf)-(T1-.02)); if (d) for (const k of ['t0', 't1', 't2', 'tb', 't3', 'tf']) o[k] -= d; o.t0 = Math.max(o.t0, T0); o.t1 = Math.max(o.t1, T0+.1); o.t2 = Math.max(o.t2, o.t1+.3); if (/^(groupe_sol|arb_|che_|repris|paysage|lanternes|aj_|haut_sol|groupe_lierre|man_drapeaux|colline_|col_muret|groupe_quidditch\/quid_t[ea][rl])/.test(o.nom)) o.voile = false; }
  return O;
}
// time of each place on the ground (w x h, over uMoC), seconds of the clip : that of the closest block, softened
export function carteTemps(O, C, w, h) {
  let A = new Float32Array(w*h); const L = O.filter(o => o && o.voile && o.h > 3); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const x = (C.x+(i+.5)/w*C.z)*293, z = (C.y+(j+.5)/h*C.w)*293; let s = 0, q = 0; for (const o of L) { const dx = Math.max(Math.abs(x-o.x)-o.hx, 0), dz = Math.max(Math.abs(z-o.z)-o.hz, 0), d = dx*dx+dz*dz+9, k = 1/(d*d); s += k*(o.t2-.2); q += k; } A[j*w+i] = q ? s/q : 5; }
  return A;
}
