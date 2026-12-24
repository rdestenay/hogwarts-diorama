// The owl you pilot: seen from behind and up close. Feathers one by one (primary and secondary remiges, coverts, fanned tail), natural brown plumage. Same light and same shadows as the rest (equipe). Model with a one-metre wingspan, facing +z.
import { THREE, U, M, equipe } from '../common.js';
// aK: kind (0 body, 1 head, 2 remex, 3 covert, 4 tail, 5 beak), random, side; aP: position along the feather (0 to 1), across (-1 to 1), feather base (x, z)
function modele() {
  const p = [], n = [], k = [], q = [], ix = []; let g = 5; const al = () => (g = g*48271%2147483647)/2147483647, s = (P, N, K, Q) => { const l = Math.hypot(...N) || 1; p.push(...P); n.push(N[0]/l, N[1]/l, N[2]/l); k.push(...K); q.push(...Q); return p.length/3-1; };
  const tube = (A, m, so) => { const R = A.map(([y, z, rx, ry], a) => Array.from({ length: m }, (_, i) => { const t = i/m*6.2832, c = Math.cos(t), e = Math.sin(t), b = A[Math.max(0, a-1)], d = A[Math.min(A.length-1, a+1)], pe = (b[2]-d[2])/Math.max(1e-3, d[1]-b[1]); return s([c*rx, y+e*ry, z], [c/Math.max(rx, .01)*.05, e/Math.max(ry, .01)*.05, pe*.8], [so, 0, 0], [a/(A.length-1), c, 0, 0]); })); for (let a = 0; a+1 < R.length; a++) for (let i = 0; i < m; i++) { const j = (i+1)%m; ix.push(R[a][i], R[a][j], R[a+1][i], R[a][j], R[a+1][j], R[a+1][i]); } };
  // streamlined body, then big round head, no neck
  tube([[.004, -.225, .012, .010], [.004, -.19, .034, .026], [0, -.13, .058, .046], [-.006, -.05, .079, .066], [-.006, .03, .084, .072], [0, .085, .076, .066], [.006, .125, .064, .058], [.008, .15, .03, .03]], 16, 0);
  tube([[.012, .078, .03, .03], [.016, .098, .058, .054], [.020, .125, .075, .069], [.022, .155, .081, .075], [.022, .185, .076, .071], [.020, .208, .058, .055], [.018, .221, .030, .028], [.017, .225, .004, .004]], 18, 1);
  tube([[.010, .216, .010, .014], [.002, .234, .008, .010], [-.008, .236, .002, .003]], 6, 5);
  // a feather: base (x, z), angle (0 = backwards, positive = outwards), length, width, height; stem slightly raised, rounded tip, outer side narrower
  const plume = (c, x, y, z, a, L, W, so, pas = 6, creux = 0) => { const dx = Math.sin(a)*c, dz = -Math.cos(a), tx = -dz*c, tz = dx*c, h = al(), R = []; for (let i = 0; i <= pas; i++) { const t = i/pas, b = t > .72 ? Math.sqrt(Math.max(0, 1-((t-.72)/.28)**2)) : 1, w = W*(.50+.50*Math.min(1, t*2.2))*(i === pas ? .12 : b), d = t*L; R.push([-1, 0, 1].map(e => s([x*c+dx*d+tx*w*e*(e > 0 ? .85 : 1), y+(e ? 0 : W*.10)-creux*t*t, z+dz*d+tz*w*e*(e > 0 ? .85 : 1)], [tx*e*.22, 1, tz*e*.22], [so, h, c], [t, e, x*c, z]))); } for (let i = 0; i < pas; i++) for (let j = 0; j < 2; j++) { const A = R[i][j], B = R[i][j+1], C = R[i+1][j], D = R[i+1][j+1]; c > 0 ? ix.push(A, B, C, B, D, C) : ix.push(A, C, B, B, C, D); } };
  // leading edge: from the shoulder to the wrist, then the hand
  const bord = [[.04, .070], [.12, .098], [.22, .118], [.30, .108], [.38, .078], [.445, .042]], lieu = u => { const f = u*(bord.length-1), i = Math.min(bord.length-2, Math.floor(f)), t = f-i; return [bord[i][0]+(bord[i+1][0]-bord[i][0])*t, bord[i][1]+(bord[i+1][1]-bord[i][1])*t]; };
  for (const c of [-1, 1]) {
    // wing thickness, under the coverts
    const A = []; for (let i = 0; i <= 12; i++) { const u = i/12, [x, z] = lieu(u), l = .105-.065*u; A.push([0, .18, .5, 1].map((f, j) => s([x*c, .012+[-.006, .010, .008, 0][j]*(1-.6*u), z-l*f], [0, 1, [.9, .35, 0, -.1][j]], [3, .5, c], [f*.6, 0, x*c, z]))); } for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) { const a = A[i][j], b = A[i][j+1], d = A[i+1][j], e = A[i+1][j+1]; c > 0 ? ix.push(a, d, b, b, d, e) : ix.push(a, b, d, b, e, d); }
    // secondaries: broad, toward the rear; primaries: fanned out, the seventh is the longest, the last shorter, hence the rounded tip
    for (let i = 0; i < 11; i++) { const u = .03+i*.052, [x, z] = lieu(u); plume(c, x, .004-i*.0003, z-.045, .02+.012*i, .205+.003*i, .0225, 2, 6, .010); }
    const LP = [.212, .216, .221, .226, .230, .232, .228, .217, .199, .172]; for (let i = 0; i < 10; i++) { const u = .60+i*.041, [x, z] = lieu(u); plume(c, x, .001+i*.0007, z-.028+.0012*i, .17+.112*i+.0026*i*i, LP[i], .0220-.0005*i, 2, 7, .006); }
    // coverts: three rows that overlap like tiles
    for (const [nb, dz, L, W, y] of [[17, .030, .108, .0185, .0105], [16, .010, .078, .0170, .0150], [14, -.006, .046, .0160, .0185]]) for (let i = 0; i < nb; i++) { const u = .02+.94*i/(nb-1), [x, z] = lieu(u), f = 1-.35*u; plume(c, x, y-.003*u, z-dz*f, .03+.95*Math.max(0, u-.35)**1.2, L*f, W*(1-.25*u), 3, 4, .006); }
    // scapulars: the shoulder blends into the back
    for (let i = 0; i < 5; i++) plume(c, .030+.011*i, .058-.0085*i, .062-.012*i, .10+.05*i, .105, .019, 3, 4, .034-.004*i);
  }
  for (let i = 0; i < 12; i++) { const t = i-5.5; plume(t < 0 ? -1 : 1, .004+.0022*Math.abs(t), .010-.0006*Math.abs(t), -.165, .045*Math.abs(t), .150-.0012*t*t, .0175, 4, 6, 0); }
  for (let i = 0; i < 7; i++) { const t = i-3; plume(t < 0 ? -1 : 1, .009*Math.abs(t), .034-.002*Math.abs(t), -.112, .10*Math.abs(t), .085, .017, 0, 4, .016); }
  const G = new THREE.BufferGeometry(), a = (nom, v, t) => G.setAttribute(nom, new THREE.BufferAttribute(new Float32Array(v), t)); a('position', p, 3); a('normal', n, 3); a('aK', k, 3); a('aP', q, 4); G.setIndex(ix); return G;
}
// uA: folded wing (0 to 1), arm angle, extra hand angle, wing rotation; uB: tail open, tail raised, tail turned, head turned
const POSE = `vec3 tourneX(vec3 v,float a){float c=cos(a),s=sin(a);return vec3(v.x,c*v.y-s*v.z,s*v.y+c*v.z);}
void pose(inout vec3 p,inout vec3 n){float so=aK.x;
 if(so>1.5&&so<3.5&&abs(p.x)>.0){float c=sign(aK.z),x=p.x*c,r=max(0.,x-.045),i=min(r,.20),e=max(0.,r-.20),t=aP.x*step(so,2.5);
  // plie : l'aile revient contre le corps, les plumes vers l'arrière
  float f=uA.x;vec2 pi=vec2(abs(aP.z),aP.w),d=vec2(x,p.z)-pi;float a=uA.y,b=uA.y+uA.z;
  float ca=cos(a),sa=sin(a),cb=cos(b),sb=sin(b),souple=uC*e*e*(.6+1.2*t);vec3 o=vec3(c*(min(x,.045)+i*ca+e*cb),i*sa+e*sb+souple,p.z-.10*abs(uA.z)*e);float ha=p.y*(1.-.2*t);
  vec2 no=x<.245?vec2(-sa,ca):vec2(-sb,cb);o.xy+=vec2(c*no.x,no.y)*ha;o.y+=uA.w*(p.z-.06)*smoothstep(0.,.25,r);
  vec3 m=vec3(c*(.052+.12*pi.x*.35+d.x*.10),.030-.10*pi.x+p.y*.6,.085-pi.x*.42-length(d)*.75);p=mix(o,m,f);
  n=normalize(vec3(c*(n.x*c*no.y+n.y*no.x),n.y*no.y-n.x*c*no.x,n.z-uA.w*.6));n=normalize(mix(n,vec3(c,.6,0.),f*.7));}
 else if(so>3.5&&so<4.5){vec2 o=vec2(0.,-.165),d=p.xz-o;float a=-aK.z*(abs(aP.z)-.004)*uB.x*26.,c=cos(a),s=sin(a);d=vec2(c*d.x-s*d.y,s*d.x+c*d.y);p.xz=o+d;vec3 q=p-vec3(0.,.005,-.15);q.y-=.16*uB.x*q.x*q.x*4.;q=tourneX(q,uB.y);float z=uB.z,cz=cos(z),sz=sin(z);q.xy=vec2(cz*q.x-sz*q.y,sz*q.x+cz*q.y);p=q+vec3(0.,.005,-.15);}
 else if(so>.5&&so<1.5||so>4.5){vec3 q=p-vec3(0.,.01,.09);float c=cos(uB.w),s=sin(uB.w);q.xz=vec2(c*q.x+s*q.z,-s*q.x+c*q.z);n.xz=vec2(c*n.x+s*n.z,-s*n.x+c*n.z);p=q+vec3(0.,.01,.09);}}`;
const COUL = `float so=vK.x,h=vK.y,t=vP.x,e=vP.y;vec3 br=vec3(.082,.055,.036),fo=vec3(.029,.020,.013),cl=vec3(.23,.175,.118),c=br;
 if(so>1.5&&so<2.5||so>3.5&&so<4.5){bool qu=so>3.5;float u=t*(qu?5.:5.5)+.35+(h-.5)*.25-abs(e)*.22,b=abs(fract(u)-.5)*2.,w=clamp(fwidth(u)*2.,.06,1.);float ba=smoothstep(.42-w,.42+w,b);c=mix(br*1.18,fo*1.25,ba*.72);c=mix(c,cl*.72,(1.-ba)*.34*smoothstep(.05,.5,t));c*=.90+.20*h;c=mix(c,fo,smoothstep(.16,.02,abs(e))*.40);c=mix(c,cl*.80,smoothstep(.93,1.,t)*.5);c*=mix(1.,.80,smoothstep(.75,1.,abs(e)));}
 else if(so>2.5&&so<3.5){c=br*(.86+.34*h);c=mix(c,fo,smoothstep(.16,.02,abs(e))*.45);float bo=smoothstep(.70,.98,max(t,abs(e)*.92));c=mix(c,cl*.62,bo*.42);c*=mix(.72,1.,smoothstep(0.,.45,t));}
 else if(so<.5){float r=bruit(vec3(vL.x*70.,vL.y*70.,vL.z*22.));c=mix(br*1.05,fo,smoothstep(.5,.72,r)*.5);c=mix(c,cl*1.15,smoothstep(.01,-.045,vL.y));}
 else if(so<1.5){float r=bruit(vec3(vL.x*80.,vL.y*80.,vL.z*45.));c=mix(br*1.12,fo,smoothstep(.5,.74,r)*.45);float f=smoothstep(.186,.200,vL.z);c=mix(c,cl*1.25,f);vec2 y=vec2(abs(vL.x)-.028,vL.y-.030);c=mix(c,vec3(.010),smoothstep(.0145,.0115,length(y))*step(.19,vL.z));}
 else c=vec3(.10,.085,.06);
 if(!gl_FrontFacing&&so>1.5&&so<4.5)c=mix(c,cl,.45);diffuseColor.rgb=c;rugosite=.95;`;
export class Oiseau {
  constructor(taille = 1.35) {
    this.u = { uA: { value: new THREE.Vector4(0, .08, .05, 0) }, uB: { value: new THREE.Vector4(.1, 0, 0, 0) }, uC: { value: .4 }, uFondu: { value: 1 } };
    const mat = equipe(new THREE.MeshStandardMaterial({ roughness: .95, metalness: 0, side: THREE.DoubleSide, name: 'chouette_vol' }), 'ov_5', { uniforms: this.u, vPars: 'attribute vec3 aK;attribute vec4 aP;uniform vec4 uA,uB;uniform float uC;varying vec3 vK,vL;varying vec2 vP;' + POSE, vNormale: 'vec3 posO=position;pose(posO,objectNormal);', vCorps: 'transformed=posO;vK=aK;vP=aP.xy;vL=position;', fPars: 'uniform float uFondu;varying vec3 vK,vL;varying vec2 vP;', couleur: 'if(uFondu<1.&&h2(gl_FragCoord.xy)>uFondu)discard;'+COUL });
    const o = this.o = new THREE.Mesh(modele(), mat); o.name = 'chouette_vol'; o.frustumCulled = false; o.receiveShadow = true; o.raycast = () => {}; o.scale.setScalar(taille*M); o.rotation.order = 'YXZ'; o.visible = false; this.mat = mat; this.triangles = o.geometry.index.count/3; this.repos(); }
  repos() { Object.assign(this, { ph: 0, amp: 0, coups: 0, pause: 3, pli: 0, lev: .10, que: .3, tq: 0, te: 0, rq: 0 }); }
  // vol: piloting state; pli: wings closed (leaving the aviary)
  maj(v, dt, pli = 0, sobre = false) {
    const k = (a, b, t) => a+(b-a)*(1-Math.exp(-t*dt)), monte = Math.max(0, v.tangage-.06), desc = Math.max(0, -v.tangage-.05); this.pli = k(this.pli, pli, 5);
    // it flaps its wings when climbing, when accelerating and when pulling free; otherwise it glides, with a few wingbeats now and then; when descending the wings stay outstretched
    let A = 0; if (v.aBattre > 0) { A = .66; this.coups = Math.max(this.coups, 1); } else if (v.battre || v.tient) A = .62; { const x = Math.min(1, Math.max(0, ((v.allure || 0)-.2)/.45)); A *= 1-.86*x*x*(3-2*x); }          /* the faster she goes, the shallower the beats : at high speed the wings stay stretched, almost still */          // it only flaps its wings when asked (each flap = one surge); otherwise it glides
    const f = 2.3+Math.min(3.2, (v.cadence || 0)*.75), av = this.ph; if (A || this.amp > .02) this.ph += dt*6.2832*f; if (Math.floor(this.ph/6.2832) > Math.floor(av/6.2832) && v.aBattre > 0) v.aBattre--; this.amp = k(this.amp, A*(1-this.pli), A > this.amp ? 4 : 2.2); if (this.ph > 6283) this.ph -= 6283.2;
    // the wing's downstroke is slower than its upstroke; the hand follows the arm a quarter beat behind
    const p = this.ph-.35*Math.cos(this.ph), s = Math.sin(p), r = Math.sin(p-1.05), a = this.amp; this.lev = k(this.lev, desc > .02 ? .16+.2*Math.min(.5, desc) : .10, 2); const u = this.u; u.uA.value.set(this.pli, this.lev+a*(s*.95+.08), -.02+a*(r*.80-.10)-(desc > .02 ? .03 : 0), -a*.35*Math.cos(p)); u.uC.value = .35-a*1.1*Math.cos(p);
    this.que = k(this.que, .16+.55*Math.min(1, Math.abs(v.rl)*.7)+.35*monte+.5*v.gene+(a > .1 ? .1 : 0), 2.5); this.tq = k(this.tq, -.10+.35*v.tangage, 3); this.rq = k(this.rq, v.rl*.22, 2.5); this.te = k(this.te, Math.max(-.5, Math.min(.5, v.rl*.42)), 3); u.uB.value.set(this.que*(1-.8*this.pli), this.tq, this.rq, this.te);
    const o = this.o, b = this.bond = sobre ? 0 : -.045*a*Math.sin(p-.4); o.position.set(v.p[0]*M, (v.p[1]+b)*M, v.p[2]*M); o.rotation.set(-v.tangage*.85-.05, v.lacet, v.roulis*(sobre ? .45 : 1)); o.updateMatrixWorld(true);
  }
  libere() { this.o.removeFromParent(); this.o.geometry.dispose(); this.mat.dispose(); }
}
