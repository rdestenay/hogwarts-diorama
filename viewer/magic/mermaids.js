// Merpeople of the Black Lake: never a model, only a soft dark shape gliding just under the surface, rising, then sinking out of sight.
// Rare: one pass of PASSE seconds per cycle of CYCLE seconds, one at a time, in a few fixed places of the lake (never chosen from the camera).
// One quad of 4 vertices, drawn only during a pass; outside a pass the object is hidden and nothing is computed but a few numbers.
// Frozen lake (winter): nothing. Night: almost invisible. ?sirenes=2.5 : forced pass, frozen at 2.5 s in capture mode (time runs from there otherwise ; -40 : starts 40 s after load) ; ?sirenes_zone=k picks the place.
import { THREE, M, Y_LAC, U } from '../common.js';
import { V, f1, matiere } from './tools.js';
import * as TER from '../terrain.js';
const GEL = TER.uGel ?? { value: 0 };
// seconds between passes, length of a pass, speed (m/s)
const CYCLE = 210, PASSE = 9, VIT = 1.3;
// places [x, z, heading x, heading z] : under the castle cliff, open water, west shore, north water, under the north cliff ; all 24 to 100 m from the shore and far from the squid
const ZONES = [[-.20, -.42, .12, -1], [-.50, -.50, .6, -.8], [-.78, -.40, .15, 1], [-.28, -1.10, -.7, .7], [.15, -1.70, 1, .25]];
const ha = x => { const s = Math.sin(x*12.9898)*43758.5453; return s-Math.floor(s); };
const lis = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };
const VS = `uniform vec3 uC;uniform vec2 uH;uniform vec4 uS;varying vec2 vL;varying vec3 vR;
void main(){vL=position.xy;vec2 s=vec2(-uH.y,uH.x),xz=uC.xz+(uH*position.x+s*position.y)*uS.w*M;vec3 W=vec3(xz.x,YL,xz.y);vR=W-cameraPosition;gl_Position=ecran(cameraPosition+vR*.9985);}`;
// local frame in metres : x forward (head at +1), y across ; d < 0 inside the shape
const FS = `uniform vec4 uS;uniform float uMT,uGel;varying vec2 vL;varying vec3 vR;
float cap(vec2 p,vec2 a,vec2 b,float ra,float rb){vec2 pa=p-a,ba=b-a;float h=clamp(dot(pa,ba)/dot(ba,ba),0.,1.);return length(pa-ba*h)-mix(ra,rb,h);}
float ell(vec2 p,vec2 r){return (length(p/r)-1.)*min(r.x,r.y);}
void main(){float b=uS.z,fw=length(fwidth(vL));vec2 p=vL;
 p+=vec2(sin(p.y*2.3+uMT*1.1),sin(p.x*1.7-uMT*.9+1.3))*(.02+.12*b);
 float d=length(p-vec2(1.04,0.))-.115;
 d=min(d,ell(p-vec2(.90,0.),vec2(.22,.18)));
 d=min(d,ell(p-vec2(.58,0.),vec2(.38,.28)));
 d=min(d,ell(p-vec2(.26,0.),vec2(.24,.22)));
 float st=.5+.5*sin(uMT*1.3);
 for(int i=0;i<2;i++){float sg=float(i)*2.-1.,a=mix(.14,.55,st);vec2 sh=vec2(.78,.23*sg);d=min(d,cap(p,sh,sh+.52*vec2(-cos(a),sg*sin(a)),.08,.05));}
 vec2 q=vec2(.30,0.),q0=q;float w=uMT*2.6;
 for(int i=1;i<=6;i++){float f=float(i)/6.,f0=float(i-1)/6.;vec2 n=vec2(.30-1.55*f,.25*f*f*sin(w-f*3.4));d=min(d,cap(p,q,n,mix(.22,.08,f0),mix(.22,.08,f)));q0=q;q=n;}
 vec2 t=normalize(q-q0),o=vec2(-t.y,t.x);float fl=.8+.2*sin(w-3.4+1.6);
 for(int i=0;i<2;i++){float sg=float(i)*2.-1.;d=min(d,cap(p,q,q+(t*.75+o*sg*.75)*.44*fl,.075,.025));}
 float bb=max(b,fw*1.3),bh=max(.35+2.2*b,fw*2.),a=(.62*smoothstep(bb,-bb,d)+.38*smoothstep(bh,-.4*bh,d))*uS.y*(1.-uGel)*mix(1.,.21,uNuit);
 float T=brume(vec3(1.),vR,cameraPosition.y).g-brume(vec3(0.),vR,cameraPosition.y).g;a*=clamp(T,0.,1.)*smoothstep(520.,300.,length(vR)*293.);
 if(a<.003)discard;gl_FragColor=vec4(0.,0.,0.,a);}`;
export class Sirenes {
  constructor(magie) {
    this.m = magie; this.u = { uC: f1(V(0, Y_LAC, 0)), uH: f1(new THREE.Vector2(1, 0)), uS: f1(new THREE.Vector4(0, 0, .1, 1)), uGel: GEL };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-2.3, -1.4, 0, 1.6, -1.4, 0, 1.6, 1.4, 0, -2.3, 1.4, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.o = new THREE.Mesh(g, matiere(VS, FS, { u: this.u, fciel: true })); magie.pose('sirenes', this.o, V(0, Y_LAC, 0), .018, 520/293, 15, 39);
    const q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search), f = q.get('sirenes'), z = q.get('sirenes_zone');
    this.force = f !== null && f !== '0' ? Math.max(-600, Math.min(PASSE, isFinite(+f) ? +f : 0)) : null; this.zf = z !== null && isFinite(+z) ? Math.abs(+z|0)%ZONES.length : null; this.t0 = null; this.zv = null;
  }
  // the pass under way at time t : { k : cycle, s : seconds into the pass } or null
  passe(t) {
    if (this.force !== null) { if (this.t0 === null) this.t0 = t; const s = this.force+t-this.t0; if (s < 0) return null; if (s < PASSE) return { k: -1, s }; this.force = null; }
    if (this.m.calme) return null; const k = Math.floor(t/CYCLE), s = t-k*CYCLE-(20+ha(k+.37)*(CYCLE-PASSE-40)); return s >= 0 && s < PASSE ? { k, s } : null;
  }
  // forced pass without a chosen place : the place nearest to where the camera looks at the lake (testing only)
  proche(cam) { const p = cam.position, d = cam.getWorldDirection(V(0, 0, 0)), l = d.y < -1e-3 ? Math.min(3, (Y_LAC-p.y)/d.y) : 1, x = p.x+d.x*l, z = p.z+d.z*l; let b = 0, m = 1e9; ZONES.forEach(([a, c], i) => { const e = Math.hypot(a-x, c-z); if (e < m) { m = e; b = i; } }); return b; }
  // sets magie.actif.sirenes ; nothing else to do when no pass is under way
  maj(t, cam) {
    const P = GEL.value < .05 ? this.passe(t) : null; this.m.actif.sirenes = !!P; if (!P) return false;
    const h = ha(P.k*1.73+.11), zi = P.k < 0 ? this.zf ?? this.zv ?? this.proche(cam) : Math.floor(ha(P.k*2.31+.7)*ZONES.length); if (P.k < 0 && this.m.e.sirenes.o[0].visible) this.zv = zi;
    const [zx, zz, hx, hz] = ZONES[zi], sg = h < .5 ? 1 : -1, a0 = Math.atan2(hz*sg, hx*sg), cu = (ha(P.k+5.1)-.5)*.9, x = P.s/PASSE;
    // heading turns slowly through the pass ; position integrated from the middle of the pass, so the zone point is crossed half way
    const ang = s => a0+cu*(s/PASSE-.5); let px = zx, pz = zz; const n = 8, s0 = PASSE/2, ds = (P.s-s0)/n; for (let i = 0; i < n; i++) { const a = ang(s0+(i+.5)*ds); px += Math.cos(a)*VIT*ds*M; pz += Math.sin(a)*VIT*ds*M; }
    const dep = .35+1.75*(1-lis(0, .45, x))+2.4*lis(.6, 1, x), vis = Math.exp(-dep*.75)*lis(0, .12, x)*(1-lis(.86, 1, x)), a = ang(P.s);
    const u = this.u; u.uC.value.set(px, Y_LAC, pz); u.uH.value.set(Math.cos(a), Math.sin(a)); u.uS.value.set(P.s, vis, .12+.16*dep, 1.3+.15*ha(P.k+9.3)); this.m.e.sirenes.s.center.set(px, Y_LAC, pz);
    return true;
  }
}
