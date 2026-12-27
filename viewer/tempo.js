// Temporal antialiasing : each image is drawn with a sub-pixel shift, then blended with the previous ones laid back at their place (camera motion, from the depth). Details thinner than a pixel stop flickering, and an image computed smaller than the canvas is rebuilt at the size of the canvas.
// The multisampling of the scene stays : where the past cannot be used (moving objects, what has just been uncovered), the image is what it was without this pass.
import { THREE } from './common.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
const hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f*(i%b); i = Math.floor(i/b); } return r; }, SUITE = Array.from({ length: 16 }, (_, i) => [hal(i+1, 2)-.5, hal(i+1, 3)-.5]);
const Qy = new URLSearchParams(location.search), num = (k, d) => Qy.has(k) ? +Qy.get(k) : d;
export class Tempo {
  constructor() {
    this.h = [null, null]; this.k = 0; this.i = 0; this.neuf = true; this.P0 = new THREE.Matrix4(); this.V0 = new THREE.Matrix4(); this.j = [0, 0]; this.m = new THREE.Matrix4();
    this.u = { tC: { value: null }, tD: { value: null }, tH: { value: null }, tL: { value: null }, uQ: { value: 1 }, uK0: { value: .1 }, uK: { value: 1 }, uD: { value: .005 }, uI: { value: new THREE.Vector2() }, uO: { value: new THREE.Vector2() }, uJ: { value: new THREE.Vector2() }, uN: { value: new THREE.Vector2() }, uT: { value: new THREE.Vector4() }, uR: { value: new THREE.Matrix4() }, uP: { value: new THREE.Vector4() }, uA: { value: 1 }, uG: { value: num('tag', 1.25) }, uB: { value: num('tab', .7) }, uV: { value: num('tav', 4) }, uS: { value: num('tas', .02) }, uW: { value: num('taw', 3.2) }, uM: { value: 5 } };
    this.q = new FullScreenQuad(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: this.u, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      glslVersion: THREE.GLSL3, fragmentShader: `precision highp float;layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;varying vec2 v;uniform sampler2D tC,tH,tL;uniform float uQ,uK,uK0,uD;uniform highp sampler2D tD;uniform vec2 uI,uO,uJ,uN;uniform vec4 uT,uP;uniform mat4 uR;uniform float uA,uG,uB,uW,uV,uS,uM;
vec3 yc(vec3 c){return vec3(.25*c.r+.5*c.g+.25*c.b,.5*c.r-.5*c.b,-.25*c.r+.5*c.g-.25*c.b);}
vec3 rg(vec3 c){float t=c.x-c.z;return vec3(t+c.y,c.x+c.z,t-c.y);}
// past image read with a sharp filter (Catmull-Rom, 5 reads) : no blur builds up while moving
vec3 passe(vec2 u){vec2 p=u*uO,c=floor(p-.5)+.5,f=p-c,w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2,a=(c-1.)/uO,b=(c+w2/w)/uO,d=(c+2.)/uO;
 vec4 s=vec4(texture2D(tH,vec2(b.x,a.y)).rgb,1.)*w.x*w0.y+vec4(texture2D(tH,vec2(a.x,b.y)).rgb,1.)*w0.x*w.y+vec4(texture2D(tH,b).rgb,1.)*w.x*w.y+vec4(texture2D(tH,vec2(d.x,b.y)).rgb,1.)*w3.x*w.y+vec4(texture2D(tH,vec2(b.x,d.y)).rgb,1.)*w.x*w3.y;return max(s.rgb/s.a,0.);}
void main(){
 vec2 p=v*uI;ivec2 mx=ivec2(uI)-1,i=ivec2(floor(p-uJ));vec3 m=vec3(0.),m2=vec3(0.),s=vec3(0.),lo=vec3(1e3),hi=vec3(-1e3);float sw=0.,wm=0.,z=1.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ivec2 k=clamp(i+ivec2(x,y),ivec2(0),mx);vec3 c=yc(texelFetch(tC,k,0).rgb);vec2 d=vec2(i+ivec2(x,y))+.5+uJ-p;float w=exp(-uW*dot(d,d));s+=c*w;sw+=w;wm=max(wm,w);m+=c;m2+=c*c;lo=min(lo,c);hi=max(hi,c);if(x*y!=0||(x==0&&y==0))z=min(z,texelFetch(tD,k,0).r);}
 vec3 cur=s/sw;m/=9.;vec3 e=sqrt(max(m2/9.-m*m,0.))*uG;
 float L=uN.x*uN.y/(uN.y-(uN.y-uN.x)*z);vec2 n=v*2.-1.;vec4 q=uR*vec4((n.x+uT.z)*uT.x*L,(n.y+uT.w)*uT.y*L,-L,1.);vec2 u=vec2(uP.x*q.x+uP.z*q.z,uP.y*q.y+uP.w*q.z)/-q.z*.5+.5;
 o1=vec4(L,0.,0.,1.);
 if(uA>.99||q.z>=0.||u.x<0.||u.y<0.||u.x>1.||u.y>1.){o0=vec4(rg(cur),0.);return;}
 // alpha : how unstable this point has been lately (windows thinner than a pixel, seen by one shift and missed by the next) ; there the past is trusted more. Something that only passes by leaves it low, so no trail
 float mo=smoothstep(uK0,uK,length((u-v)*uO)),va=texture2D(tH,u).a*(1.-.5*mo);vec3 lv=max(va-.012,0.)*uV*(1.-mo)*vec3(1.,.5,.5);e+=lv;lo-=lv;hi+=lv;
 vec3 h=yc(passe(u)),a=max(m-e,lo),b=min(m+e,hi);a=min(a,cur);b=max(b,cur);
 vec3 c=.5*(a+b),r=.5*(b-a)+1e-4,o=h-c,t=abs(o/r);float g=max(t.x,max(t.y,t.z)),dv=min(abs(cur.x-h.x),.3);if(g>1.)h=c+o/g;
 float al=max(uA*mix(.35,1.,wm)*(1.+uM*mo),uB*smoothstep(1.5,4.,g));
 // what was hidden a moment ago does not take the colour of what hid it (previous distance, second texture)
 {ivec2 k=ivec2(u*uO),M=ivec2(uO)-1;float l=0.;for(int j=0;j<5;j++){ivec2 d=j==0?ivec2(0):j<3?ivec2(j*2-3,0):ivec2(0,j*2-7);l=max(l,texelFetch(tL,clamp(k+d,ivec2(0),M),0).r);}al=max(al,uQ*smoothstep(uD,uD*3.,1.-l/-q.z)*smoothstep(.2,.6,length((u-v)*uO)));}
 o0=vec4(max(rg(mix(h,cur,al)),0.),mix(va,dv,uS*(1.-mo)));}` }));
  }
  // before the scene : sub-pixel shift of the projection ; w, h : size of the computed image
  decale(cam, w, h) { this.P1 = cam.projectionMatrix.clone(); this.i = (this.i+1)%SUITE.length; const [x, y] = SUITE[this.i]; this.j = [x, y]; const e = cam.projectionMatrix.elements; e[8] += 2*x/w; e[9] += 2*y/h; }
  remet(cam) { cam.projectionMatrix.copy(this.P1); }
  oublie() { this.neuf = true; }
  // c : target of the scene (colour src, depth), W x H : size of the canvas
  passe(R, src, c, cam, W, H) {
    const g = Math.min(1, Math.max(c.height, this.haut?.() ?? 1240)/H), w = Math.round(W*g), h = Math.round(H*g);
    if (this.h[0]?.width !== w || this.h[0]?.height !== h) { this.h.forEach(x => x?.dispose()); this.h = [0, 1].map(() => new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, count: 2 })); for (const x of this.h) { const t = x.textures[1]; t.format = THREE.RedFormat; t.minFilter = t.magFilter = THREE.NearestFilter; } this.neuf = true; }
    const u = this.u, e = this.P1.elements, a = this.h[this.k], b = this.h[this.k ^= 1]; u.tC.value = src.texture; u.tD.value = c.depthTexture; u.tH.value = a.textures[0]; u.tL.value = a.textures[1]; u.uI.value.set(c.width, c.height); u.uO.value.set(w, h); u.uJ.value.set(...this.j); u.uN.value.set(cam.near, cam.far);
    u.uT.value.set(1/e[0], 1/e[5], e[8], e[9]); u.uR.value.multiplyMatrices(this.V0, cam.matrixWorld); const f = this.P0.elements; u.uP.value.set(f[0], f[5], f[8], f[9]); u.uA.value = this.neuf ? 1 : num('taa', .1);
    const r = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; R.setRenderTarget(b); this.q.render(R); R.setRenderTarget(r); R.autoClear = ac; this.V0.copy(cam.matrixWorld).invert(); this.P0.copy(this.P1); this.neuf = false; return b;
  }
}
