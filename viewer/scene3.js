// Night film scenes : camera 3 (weather Fog) and camera 1, from the lake (weather Lake). Lamps read on the film images, light by building for these shots only. Data : lumieres_scenes.json.
//   { "<scene>": { batiments: [start of the object name, wall light, windows, lamps], lampes: [name, x, y, z, wall radius (m), wall force, lamp size (m), halo (m)], sol: [name, x, z, radius (m), force] } }
// U.uS3 = share of the active scene (0 elsewhere : nothing is computed nor drawn), U.uScene = its number. From one scene to the other the share goes through 0, where the data are exchanged.
import { THREE, U, M, COD, lit } from './common.js';
const J = await lit('scene_lights.json').catch(() => ({})), S = Object.fromEntries(Object.entries(J).map(([k, j]) => [k, { ...j, mur: j.lampes.filter(l => l[4] > 0 && l[5] > 0), pt: j.lampes.filter(l => l[6] > 0 || l[7] > 0) }]));
const NM = Math.max(1, ...Object.values(S).map(s => s.mur.length)), NS = 12;
export const U3 = { uLa3: { value: Array.from({ length: NM }, () => new THREE.Vector4(0, -9, 0, 1e-4)) }, uLf3: { value: new Array(NM).fill(0) } };
export const GLSL3 = `uniform float uS3;uniform vec4 uLa3[${NM}];uniform float uLf3[${NM}];
vec3 lampes3(vec3 p,vec3 n){float s=0.;for(int i=0;i<${NM};i++){vec3 d=uLa3[i].xyz-p;float r=uLa3[i].w,q=dot(d,d)/(r*r);if(q<1.){float a=1.-q;s+=uLf3[i]*a*a/(1.+22.*q)*max(dot(n,d)/(r*sqrt(q)+1e-6)*.8+.2,0.)*mix(.3,1.,smoothstep(-.35,.15,-d.y/r));}}return vec3(1.,.50,.19)*s*3.4*uS3;}`;
let noms = [], tex = null, active = null, base = null, neuf = false;
export const S3 = { objets(n, t) { noms = n; tex = t; range(); }, sol(t) { base = t; neuf = true; } };
function range() { const s = S[active]; if (!tex || !s) return; const d = tex.image.data; noms.forEach((n, i) => { let v = [d[4*i]/63.75, 1, 1]; for (const [p, ...x] of s.batiments) if (n.startsWith(p)) v = x; v.forEach((x, j) => { d[4*i+1+j] = Math.min(255, Math.round(x*63.75)); }); }); tex.needsUpdate = true; }
export function scenesNuit(scene, R) {
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { uS3: U.uS3 }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: `attribute vec4 aL;attribute vec2 aT;varying vec2 vU;varying float vN;void main(){float R=max(aT.y,aT.x*2.5);vec4 p=viewMatrix*vec4(aL.xyz,1.);float n=max(aT.x,step(1e-6,aT.x)*-p.z/projectionMatrix[1][1]*.0022);R=max(R,n*2.5);p.xy+=position.xy*R;vU=position.xy;vN=n/R;gl_Position=projectionMatrix*p;}`,
    fragmentShader: COD + `uniform float uS3;varying vec2 vU;varying float vN;void main(){float d=length(vU);if(d>1.)discard;float h=1.-d;h=h*h*h;vec3 c=vec3(1.,.50,.20)*.22*h;if(vN>0.)c+=vec3(3.2,1.75,.75)*exp(-pow(d/vN,2.));c=cod(c*uS3);gl_FragColor=vec4(c,max(c.r,max(c.g,c.b)));}` }));
  m.name = 'lampes scenes nuit'; m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = 55; m.visible = false; scene.add(m);
  const geo = PT => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aL', new THREE.InstancedBufferAttribute(new Float32Array(PT.flatMap(l => [l[1], l[2], l[3], 0])), 4)); g.setAttribute('aT', new THREE.InstancedBufferAttribute(new Float32Array(PT.flatMap(l => [l[6]*M*.5, l[7]*M])), 2)); g.instanceCount = PT.length; return g; };
  // light received by the ground, rocks and trees : same map, more contrast, plus the uplights of the film ; one small pass, only while the share changes
  let rt = null, q = null, fait = -1; const us = { tB: { value: null }, uS3: U.uS3, uC: U.uLumCadre, uP: { value: Array.from({ length: NS }, () => new THREE.Vector4(0, 0, 1e-4, 0)) } };
  const passe = () => {
    if (!rt) { rt = new THREE.WebGLRenderTarget(600, 675, { type: THREE.HalfFloatType, depthBuffer: false }); q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: us, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: `uniform sampler2D tB;uniform float uS3;uniform vec4 uC,uP[${NS}];varying vec2 vU;void main(){vec3 b=texture2D(tB,vU).rgb;float m=max(b.r,max(b.g,b.b));vec3 c=b*m/(m+.55);vec2 x=uC.xy+vU*uC.zw;for(int i=0;i<${NS};i++){float k=distance(x,uP[i].xy)/uP[i].z;if(k<1.){float a=1.-k*k;c+=vec3(1.,.62,.28)*uP[i].w*a*a/(1.+8.*k*k);}}gl_FragColor=vec4(mix(b,c,uS3),1.);}` })); q.frustumCulled = false; }
    us.tB.value = base; const r0 = R.getRenderTarget(), ac = R.autoClear; R.autoClear = false; R.setRenderTarget(rt); R.render(q, new THREE.Camera()); R.setRenderTarget(r0); R.autoClear = ac; };
  return () => {
    const k = U.uS3.value, n = String(U.uScene.value);
    if (k > .004 && n !== active && S[n]) { active = n; const s = S[n]; range(); m.geometry.dispose(); m.geometry = geo(s.pt); U3.uLa3.value.forEach((v, i) => { const l = s.mur[i]; l ? v.set(l[1], l[2], l[3], l[4]*M) : v.set(0, -9, 0, 1e-4); U3.uLf3.value[i] = l?.[5] ?? 0; }); us.uP.value.forEach((v, i) => { const l = s.sol?.[i]; l ? v.set(l[1], l[2], l[3]*M, l[4]) : v.set(0, 0, 1e-4, 0); }); fait = -1; }
    m.visible = k > .004 && !!S[n]?.pt.length; if (!base) return;
    if (k <= .004) { if (fait !== 0 || neuf) { U.uLumSol.value = base; fait = 0; neuf = false; } } else if (Math.abs(k-fait) > .004 || neuf) { passe(); U.uLumSol.value = rt.texture; fait = k; neuf = false; }
  };
}
