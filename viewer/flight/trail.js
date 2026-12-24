// Air trails left by the owl's wingtips at high speed: two thin ribbons, lit by the sky like the chimney smoke, that fade out in under a second. One draw call, nothing drawn below SEUIL.
// maj(oiseau, vol, dt) after oiseau.maj ; vide() when a flight starts ; libere(). Positions in castle units (M = one metre).
import { THREE, M } from '../common.js';
import { matiere, lis } from '../magic/tools.js';
const N = 60, VIE = .95, SEUIL = 27, PLEIN = 50;          // points per wing, life (s), speeds (m/s) where the trail starts and is complete
export class Trainee {
  constructor() {
    const g = new THREE.BufferGeometry(), n = N*4, I = [], S = new Float32Array(n*3), a = (k, v) => g.setAttribute(k, new THREE.BufferAttribute(v, 3).setUsage(THREE.DynamicDrawUsage)); this.P = new Float32Array(n*3); this.T = new Float32Array(n*3); this.S = S;
    for (let w = 0; w < 2; w++) for (let i = 0; i < N; i++) { const q = 2*(w*N+i); S[3*q] = -1; S[3*q+3] = 1; if (i < N-1) I.push(q, q+1, q+2, q+1, q+3, q+2); }
    a('position', this.P); a('aT', this.T); a('aS', S); g.setIndex(I);
    // aS : side, strength, age ; seen along its own axis the ribbon narrows instead of twisting ; never thinner than a pixel and a half, paler instead
    const mat = matiere(`uniform float uBat;attribute vec3 aT,aS;varying vec4 vC;varying float vU;void main(){vec3 c=position-cameraPosition;float D=max(length(c),1e-6),w=.019+.070*aS.z,px=D/M/(projectionMatrix[1][1]*uPix*.5)*.75,W=max(w,px);vec3 s=cross(aT,c/D);s/=max(length(s),.06);gl_Position=ecran(position+s*aS.x*W*M);vU=aS.x;
 vC=vec4(min((uAmbHaut*.85+uAmbBas*.15+uDirect*.30)*vec3(.95,.97,1.),vec3(1.1)),aS.y*(1.-.45*uNuit)*pow(1.-aS.z,1.5)*smoothstep(-.004-.02*uBat,.012+.05*uBat,aS.z)*mix(1.,smoothstep(0.,.03,aS.z),uBat)*(w/W)*smoothstep(.8,2.6,D/M));}`,
    'varying vec4 vC;varying float vU;void main(){float b=1.-vU*vU,A=vC.a*b*b;if(A<.002)discard;gl_FragColor=vec4(cod(vC.rgb)*A,A);}', { lum: true, u: this.u = { uBat: { value: 0 } } });
    const o = this.o = new THREE.Mesh(g, mat); o.name = 'chouette_trainee'; o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 45; o.visible = false; this.L = []; this.v = new THREE.Vector3();
  }
  vide() { this.L.length = 0; this.o.visible = false; }
  // where the wingtip is when the wings are at rest (oiseau.js, lev) : the beats, and the bob of the body that goes with them, never shake the trail
  bout(oiseau, c) { const a = oiseau.lev, b = a-.02; return this.v.set(c*(.045+.2*Math.cos(a)+.31*Math.cos(b)), .2*Math.sin(a)+.31*Math.sin(b), -.07).applyMatrix4(oiseau.o.matrixWorld).setY(this.v.y-(oiseau.bond || 0)*M).toArray(); }
  maj(oiseau, vol, dt, fondu = 1) {
    const L = this.L, f = lis(SEUIL, PLEIN, vol.v)*fondu; for (const e of L) e.t += dt/VIE; while (L.length && L[L.length-1].t >= 1) L.pop(); this.u.uBat.value = Math.min(1, oiseau.amp*3); if (f < .004 && !L.length) { this.o.visible = false; return; }
    // the first point stays on the wing ; a new one is kept each time she has moved far enough
    const e = { g: this.bout(oiseau, -1), d: this.bout(oiseau, 1), t: 0, f }, pas = Math.max(.4, vol.v*VIE/(N-4))*M, s = L[1]; if (s && Math.hypot(e.g[0]-s.g[0], e.g[1]-s.g[1], e.g[2]-s.g[2]) < pas) L[0] = e; else L.unshift(e); if (L.length > N) L.length = N;
    const { P, T, S } = this, n = L.length; for (let w = 0; w < 2; w++) { const k = w ? 'd' : 'g'; for (let i = 0; i < N; i++) { const j = Math.min(i, n-1), p = L[j][k], a = L[Math.max(0, j-1)][k], b = L[Math.min(n-1, j+1)][k], x = a[0]-b[0], y = a[1]-b[1], z = a[2]-b[2], l = Math.hypot(x, y, z) || 1; for (let c = 0; c < 2; c++) { const q = 3*(2*(w*N+i)+c); P[q] = p[0]; P[q+1] = p[1]; P[q+2] = p[2]; T[q] = x/l; T[q+1] = y/l; T[q+2] = z/l; S[q+1] = i < n ? L[j].f*.36 : 0; S[q+2] = Math.min(1, L[j].t); } } }
    for (const k of ['position', 'aT', 'aS']) this.o.geometry.attributes[k].needsUpdate = true; this.o.visible = true;
  }
  libere() { this.o.removeFromParent(); this.o.geometry.dispose(); this.o.material.dispose(); }
}
