// Patronus : un cerf de brume argentée, toujours là, debout à l'orée de la forêt, de l'autre côté du lac. Il respire, tourne un peu la tête, une oreille bouge. Lueur douce la nuit, très pâle le jour.
// Un seul lieu, une seule orientation, fixés dans le monde (visibles depuis la vue d'ouverture) : rien ne dépend de la caméra, hors du cadre on ne le voit pas. Deux appels de dessin.
import { THREE, M, Y_LAC } from '../commun.js';
import { V, f1, G, matiere, Geo, inst} from './outils.js';
import * as TER from '../terrain.js';
const GEL = TER.uGel ?? { value: 0 };
const NQ = 14, CAP = -1.45, ICI = { p: [.715*293, -.4352*293, -1.527*293], ar: [[.783, -1.521, 7.3], [.779, -1.503, 7.1], [.781, -1.509, 7.8], [.785, -1.521, 5.4]].map(([x, z, h]) => [x*293, -.4352*293, z*293, h]) };          // terrain stade16c : sur la berge, à 8 m de l'eau, bois à 20 m derrière ; il regarde le lac, de trois quarts pour la vue d'ouverture          // à 6 m de l'eau, relevé sur la vue d'ouverture
// corps en mètres, tête levée, z vers l'avant. aK = (sorte, a, b) : 0 tronc, 1 cou et tête (a = part du cou, b = tête), 2 patte (a = numéro), 3 bois, 4 oreille
function corps() {
  const g = new Geo(); g.tube([[0, 1.13, -.80, .03, .05], [0, 1.14, -.74, .15, .18], [0, 1.15, -.60, .215, .25], [0, 1.13, -.36, .23, .265], [0, 1.11, -.05, .225, .265], [0, 1.11, .22, .23, .30], [0, 1.15, .44, .205, .31], [0, 1.21, .60, .14, .22], [0, 1.24, .70, .03, .06]], 14, [0, 0, 0]);
  // tube le long d'une ligne brisée : [x, y, z, rayon, a, b]
  const tige = (A, m, sorte) => { const P = A.map(p => V(p[0], p[1], p[2])), q = A.map((p, i) => { const d = P[Math.min(i+1, P.length-1)].clone().sub(P[Math.max(0, i-1)]).normalize(), u = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), w = d.clone().cross(u); return Array.from({ length: m }, (_, j) => { const t = j/m*6.2832, n = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); return g.s([p[0]+n.x*p[3], p[1]+n.y*p[3], p[2]+n.z*p[3]], [n.x, n.y, n.z], [sorte, p[4] ?? 0, p[5] ?? 0]); }); }); for (let a = 0; a+1 < q.length; a++) for (let i = 0; i < m; i++) { const j = (i+1)%m; g.i.push(q[a][i], q[a+1][i], q[a][j], q[a][j], q[a+1][i], q[a+1][j]); } };
  tige([[0, 1.16, .44, .22, 0, 0], [0, 1.30, .62, .185, .25, 0], [0, 1.50, .77, .14, .6, 0], [0, 1.70, .87, .108, .9, 0], [0, 1.84, .91, .09, 1, 0]], 12, 1); tige([[0, 1.86, .85, .04, 1, 1], [0, 1.875, .91, .092, 1, 1], [0, 1.85, 1.02, .088, 1, 1], [0, 1.80, 1.15, .062, 1, 1], [0, 1.755, 1.28, .047, 1, 1], [0, 1.735, 1.335, .02, 1, 1]], 10, 1);
  tige([[0, 1.24, -.74, .05], [0, 1.12, -.86, .05], [0, 1.02, -.88, .015]], 6, 0);
  for (const s of [-1, 1]) { const b = L => tige(L.map(([x, y, z, r]) => [s*x, y, z, r, 1, 1]), 5, 3);
    b([[.04, 1.93, .90, .024], [.15, 2.06, .80, .021], [.31, 2.25, .70, .019], [.40, 2.47, .72, .016], [.36, 2.68, .84, .007]]); b([[.07, 1.97, .87, .017], [.12, 2.00, 1.02, .014], [.14, 2.11, 1.13, .005]]); b([[.25, 2.18, .73, .016], [.31, 2.25, .90, .013], [.32, 2.37, .99, .005]]); b([[.40, 2.45, .72, .015], [.49, 2.62, .66, .005]]);
    tige([[s*.07, 1.92, .88, .018, 1, 1], [s*.14, 1.955, .86, .036, 1, 1], [s*.22, 1.985, .85, .006, 1, 1]], 6, 4);
    tige([[s*.11, 1.10, .42, .13, 0], [s*.13, .88, .42, .095, 0], [s*.13, .70, .43, .060, 0], [s*.13, .50, .43, .047, 0], [s*.13, .30, .42, .030, 0], [s*.13, .09, .42, .032, 0], [s*.13, .0, .45, .042, 0]].map(p => [...p.slice(0, 4), s > 0 ? 1 : 0]), 8, 2); tige([[s*.11, 1.12, -.50, .19], [s*.14, .92, -.47, .15], [s*.14, .74, -.50, .088], [s*.13, .52, -.65, .050], [s*.13, .30, -.63, .032], [s*.13, .08, -.60, .033], [s*.13, .0, -.56, .042]].map(p => [...p, s > 0 ? 3 : 2]), 8, 2); }
  return g.fin();
}
const COUL = 'vec3(.56,.72,.98)';
export class Patronus {
  constructor(m) {
    this.m = m; this.L = [ICI].map(l => ({ p: V(...l.p), ar: l.ar, face: l.face ?? 1, tete: V(...l.p).add(V(0, 2.2, 0)).multiplyScalar(M) }));
    this.u = { uB: f1(V()), uF: f1(V(0, 0, 1)), uH: f1(V(0, 1, 0)), uN: f1(V(0, 1, 0)), uS: f1(1.3), uI: f1(0), uForme: f1(0), uOp: f1(0), uTe: f1(V()) }; this.l = this.L[0];
    const g = corps(), mat = matiere(`attribute vec3 aK;uniform vec3 uB,uF,uH,uTe;uniform float uS;varying vec3 vL,vN3,vR,vT;varying float vS;
void main(){vec3 p=position,n=normal;vL=p;vS=aK.x;float k=aK.x;p.xy=vec2(0.,1.12)+(p.xy-vec2(0.,1.12))*(k<.5?1.+.018*sin(uMT*1.7)*smoothstep(-.6,.2,p.z):1.);
 if(k==1.||k>2.5){float w=aK.y;if(k>3.5&&abs(p.x)>.09)p.z-=.05*uTe.z;if(aK.z>.5){vec2 c=vec2(1.84,.91);p.yz=c+tourne(p.yz-c,-.40*uTe.x);n.yz=tourne(n.yz,-.40*uTe.x);}vec2 c=vec2(1.2,.55);p.yz=c+tourne(p.yz-c,uTe.x*w);n.yz=tourne(n.yz,uTe.x*w);p.xz=vec2(0.,.55)+tourne(p.xz-vec2(0.,.55),uTe.y*w);n.xz=tourne(n.xz,uTe.y*w);}
 vec3 x=normalize(cross(uH,uF)),P=uB+(x*p.x+uH*p.y+uF*p.z)*uS*M;vN3=x*n.x+uH*n.y+uF*n.z;vR=P-cameraPosition;vec3 f=brume(vec3(0.),vR,cameraPosition.y);vT=brume(vec3(1.),vR,cameraPosition.y)-f;gl_Position=ecran(P);}`,
    // brume éclairée du dedans : pleine au milieu, perdue aux bords ; jamais de contour brillant
    `uniform float uMT,uI,uForme,uOp;varying vec3 vL,vN3,vR,vT;varying float vS;
void main(){float f=dot(normalize(vN3),-normalize(vR));if(f<=0.)discard;float b=bruit(vL*vec3(5.,4.,4.)+vec3(0.,-uMT*.28,-uMT*.12)),c=bruit(vL*13.+vec3(uMT*.2,-uMT*.5,0.)),fin=vS>2.5?1.:0.,d=mix(pow(f,1.5),.55+.45*f,fin)*(.50+.62*b*(.6+.8*c));d*=smoothstep(b*.75+.25*c-.12,b*.75+.25*c+.18,uForme*1.25-.12);d*=mix(.55,1.,smoothstep(.05,.75,vL.y));if(vS>1.5&&vS<2.5)d*=1.-.92*smoothstep(.72,.98,vL.y);else if(vS>.5&&vS<1.5)d*=smoothstep(1.16,1.42,vL.y+.4*max(0.,vL.z-.6));gl_FragColor=lueur(${COUL}*vT*d*uI*(vS>.5&&vS<1.5?1.12:1.)*(fin>.5?1.25:.92));float o=uOp*min(1.,d*1.5);gl_FragColor+=vec4(vec3(.74,.78,.82)*o,o)*(1.-gl_FragColor.a);}`, { lum: true, u: this.u });
    m.pose('patronus', new THREE.Mesh(inst(g, { aX: [1, [0]] }), mat), V(), 1e6, 1e9, 30, 47);
    // voiles : halo, flaque de lumière au sol, lueur sur les arbres voisins, brume qui se détache, reflet dans le lac
    this.q = new THREE.InstancedBufferGeometry(); this.q.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); this.q.setIndex([0, 1, 2, 0, 2, 3]); inst(this.q, { aP: [4, Array(NQ*4).fill(0)], aV: [4, Array(NQ*4).fill(0)] }); for (const k of ['aP', 'aV']) this.q.attributes[k].setUsage(THREE.DynamicDrawUsage);
    m.pose('patronus', new THREE.Mesh(this.q, matiere(`attribute vec4 aP,aV;uniform vec3 uN,uB;varying float vH;varying vec2 vQ;varying vec4 vV;varying vec3 vT;void main(){vQ=position.xy;vV=aV;vec3 c=aP.xyz,v=c-cameraPosition;vec3 x=normalize(cross(v,vec3(0.,1.,0.))),y=normalize(cross(x,v));vec2 s=position.xy*vec2(aP.w,aP.w*aV.y);if(aV.x<.5){x=normalize(cross(uN,vec3(0.,0.,1.)));y=cross(uN,x);}vec3 P=c+(x*s.x+y*s.y)*M;vH=aV.x>.5&&aV.x<2.5?(P.y-uB.y)/M:9.;vec3 r=P-cameraPosition,f=brume(vec3(0.),r,cameraPosition.y);vT=brume(vec3(1.),r,cameraPosition.y)-f;if(aV.x>2.5)P=miroir(P);gl_Position=ecran(P);}`,
    // aV : sorte (0 sol, 1 halo, 2 voile, 3 reflet), hauteur relative, force, graine
    `uniform float uMT;varying float vH;varying vec2 vQ;varying vec4 vV;varying vec3 vT;void main(){float r=length(vQ);if(r>1.)discard;float k=1.-r*r,d=k*k*smoothstep(0.,1.3,vH);if(vV.x>1.5&&vV.x<2.5)d*=smoothstep(.22,.80,bruit(vec3(vQ*1.7+vV.w*9.,uMT*.16+vV.w*5.))+.25*k);else if(vV.x>2.5)d*=.55+.45*sin(vQ.y*34.+uMT*1.3+3.*sin(vQ.x*3.+uMT*.6));else if(vV.x<.5)d*=.72+.5*bruit(vec3(vQ*3.,uMT*.1));gl_FragColor=lueur(${COUL}*vT*d*vV.z);}`, { lum: true, u: this.u })), V(), 1e6, 1e9, 30, 46);
    this.W = Array.from({ length: 6 }, (_, i) => ({ a: i*2.4, r: .6+.5*((i*.37)%1), g: (i*.618)%1 })); this.choisi = -9; this.lum = 0;
  }
  maj(t, mo) {
    const u = this.u, l = this.l, c = this.m.cam, d = c ? c.position.distanceTo(l.tete)*293 : 80, S = u.uS.value = Math.min(2.6, 1.15+Math.max(0, d-60)/560); const I = { dawn: .30, day: .62, dusk: .30, night: .40 }[mo], vo = { dawn: .5, day: .10, dusk: .55, night: 1 }[mo], a = t;          // grandi avec la distance, comme les chouettes : il reste lisible de loin
    const k = CAP, F = u.uF.value.set(Math.sin(k), 0, Math.cos(k)); u.uH.value.set(0, 1, 0); u.uB.value.set(l.p.x, l.p.y-.03, l.p.z).multiplyScalar(M); const y = this.m.sol?.(u.uB.value.x, u.uB.value.z); if (y > -.46 && y < 1) u.uB.value.y = y-.03*M;
    // deux lentes oscillations sans rapport simple : la boucle ne se voit pas ; l'oreille frémit de loin en loin
    u.uTe.value.set(.16+.10*Math.sin(a*.41)+.05*Math.sin(a*.97+1), -.55+.42*Math.sin(a*.29)+.16*Math.sin(a*.67+2), Math.max(0, Math.sin(a*1.27+.6))**24+Math.max(0, Math.sin(a*.83+2))**30); u.uForme.value = 1; const R = I*(.95+.05*Math.sin(a*.6)); u.uI.value = R; u.uOp.value = { dawn: .3, day: .8, dusk: .25, night: 0 }[mo];
    const P = this.q.attributes.aP, W = this.q.attributes.aV, { x, z } = l.p, y0 = u.uB.value.y*293; let n = 0; const mets = (x, y, z, r, k, ht, f, g) => { if (f > .002) { P.setXYZW(n, x*M, y*M, z*M, r); W.setXYZW(n++, k, ht, f, g); } }, q = vo*R/I; mets(x, y0+1.15*S, z, 3.6*S, 1, .8, .040*q, 0); mets(x, y0+.15, z, 3.4*S, 0, 1, .075*q, 0);
    for (const [X, , Z, h] of l.ar.slice(0, 4)) { const e = x-X, f = z-Z, d = Math.hypot(e, f), r = Math.min(1.1, h*.10); if (d < 14) mets(X+e/d*r, y0+Math.min(2.6, h*.3)*S*.7, Z+f/d*r, (.9+Math.min(12, h)*.07)*S*.8, 1, 1.7, .055*q*(1-d/14), 0); }
    for (const w of this.W) { const p = ((a*.09+w.g)%1+1)%1, b = w.a+a*.05; mets(x+Math.cos(b)*1.3*S, y0+(.2+1.1*p)*S, z+Math.sin(b)*1.3*S, w.r*(1+p)*S, 2, .7, .05*q*Math.sin(Math.PI*p), w.g); } if (l.face || y0 < -125) mets(x, y0+1.3*S, z, 1.6*S, 3, 2.4, .07*q*(1-GEL.value)*Math.max(0, Math.min(1, (d-120)/150)), 0); this.q.instanceCount = n; P.needsUpdate = W.needsUpdate = true; return d;
  }
}
