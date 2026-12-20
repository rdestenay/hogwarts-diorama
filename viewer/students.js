// Wizards and witches coming and going in and around the castle, depending on the time of day: a few early risers at dawn, the crowd by day, dinner at dusk, a patrol at night.
// Paths computed and checked on the real castle by etudiants/places.py (-> etudiants/trajets.js and trajets.bin) : people enter and leave through doors that lead somewhere, nobody walks through anybody. Character : etudiants/eleve.js (Hagrid : his own model, geoHagrid, drawn separately). Everything moves in the vertex shader.
//
// USER GUIDE (main page), like the other modules
//   import { Etudiants } from './etudiants.js';                 // the module waits for its data (trajets.bin) before resolving
//   const et = new Etudiants(scene, { qualite: 0|1|2 });         // warm up the shaders with et.racine
//   every frame: const bouge = et.maj(t, dt, A, cam);        // A.moment ('dawn' | 'day' | 'dusk' | 'night'), otherwise the sun height; A.meteo (weather name, optional); U.uNeige for winter
//   et.visible, et.cadence (useful frames per second, 0 otherwise), et.qualite(n), et.dispose()
// Moment change: nobody appears or disappears before one's eyes. Those who leave finish their path to their door; those who arrive come in through theirs; far away or out of view, they fade out in a second and a half.
import { THREE, U, va, liss, equipe, COD } from './common.js';
import { geoEleve, geoHagrid, matiereEleve, instances } from './students/student.js';
import { T0, FREIN, ORIGINE, GROUPES, ELEVES } from './students/paths.js';
import { avance, moment } from './students/schedule.js';
// Hagrid's hut (runtime fixes until trajets.bin is rebuilt with the matching groupes.py) : the random comings and goings drawn to the hut door are dropped (they sent ~7 students there at once,
// all along the hut-forest path, nowhere else), leaving the 2 students of 'retour de chez Hagrid' ; and Hagrid, by day, pauses in front of his door (halt = share of the path, seconds, facing, as the dawn/dusk groups do).
// Hagrid always waits standing (a walker's halt otherwise blends into the seated pose, on the ground when there is no seat). The windows (t 100-220 s and 300-480 s of the 600 s loop) never meet the 2 students (557-593 s) : no one walks through him. Hagrid is then seen about half of the day instead of 14 %.
const HUTTE = GROUPES.map(g => !!g.auto && g.nom.includes('cabane de Hagrid')), HALTE_HAGRID = { 'Hagrid : vers la forêt': [.06, 60, -2.249], 'Hagrid : retour de la forêt': [.90, 120, -1.15] };          // facing : towards the forest, then out towards the path to the castle
GROUPES.forEach((g, i) => { const h = HALTE_HAGRID[g.nom]; if (!h || g.sp >= 0) return; g.sp = h[0]*g.L; g.tp = h[1]; ELEVES.forEach(e => { if (e[1] === i) e[2] = h[2]; }); });
const BIN = new Int8Array(await (await fetch(new URL('./students/paths.bin', import.meta.url))).arrayBuffer());
const K = 293, COUCHE = 3, LARG = 1024, NG = GROUPES.length, PX = [95, 24, 1.4], MAX0 = [5, 12, 18], PRES = 22, al = (i, k) => { const s = Math.sin(i*127.1+k*311.7)*43758.5453; return s-Math.floor(s); };
const MOM = 'AJSN', PLUIE = /Showers|Thunderstorm|Snowfall/;
// ---------- placement: s = advance of the group; feet rest on the exact ground, the body follows its average over one metre
const LIEU = `
attribute vec4 aI,aT,aU;uniform highp sampler2D uTr,uGt;uniform float uBag;float gV,gA;          // aI : premier relevé, nombre, groupe, direction à l'arrêt ; aT : taille, foulée, longueur parcourue au bout, lumière (1 baguette, 2 lanterne) ; aU : siège, carrure, ampleur, longueur du groupe
vec4 rel(int i){i=clamp(i,0,int(aI.y)-1)+int(aI.x);return texelFetch(uTr,ivec2(i%${LARG},i/${LARG}),0);}
float corps(int i){return (rel(i-2).y+2.*rel(i-1).y+3.*rel(i).y+2.*rel(i+1).y+rel(i+2).y)/9.;}
void place(out vec3 O,out mat3 B,out Pose o,out float vu){
 vec4 g=texelFetch(uGt,ivec2(int(aI.z+.5),0),0);float u=aU.w>0.?clamp(g.x/aU.w,0.,1.)*(aI.y-1.):0.,h=aId.w*6.28,as=g.y,arr=g.z,ma=1.-arr;int k=int(u);float f=u-float(k);vec4 a=rel(k),b=rel(k+1),p=mix(a,b,f);vec2 d=rel(k+3).xz-rel(k-2).xz;
 float an=aI.w;if(dot(d,d)>1e-4&&aU.w>0.){an=atan(d.x,d.y);float e=aI.w-an;e=atan(sin(e),cos(e));an+=e*arr;}an+=arr*(1.-as)*.16*sin(uTemps*.23+h*3.);
 float t=aT.x,y=mix(corps(k),corps(k+1),f),pe=abs(rel(k+2).y-rel(k-2).y);O=vec3(p.x,y-.10*pe,p.z);vec3 av=vec3(sin(an),0.,cos(an));
 o=poseRepos();float F=aT.y,ph=p.w/(t*F)+aId.x*7.;vec2 gq=piedMarche(ph,F),dq=piedMarche(ph+.5,F);
 float pas=max(aU.w/max(aI.y-1.,1.),.05),sg=rel(int(floor(u+gq.x*t/pas+.5))).y-O.y,sd=rel(int(floor(u+dq.x*t/pas+.5))).y-O.y;          // marche sous chaque pied
 if(ma<1.){gq=mix(vec2(.02,0.),gq,ma);dq=mix(vec2(-.03,0.),dq,ma);sg*=ma;sd*=ma;}
 float ho=.720-.012*ma*(1.-cos(12.5664*ph))-.004*(1.-ma);vec2 G=jambeVers(gq.x,ho-gq.y-sg/t),D=jambeVers(dq.x,ho-dq.y-sd/t);o.jambes=vec4(G.x,D.x,G.y,D.y);O.y+=(ho-.712)*t;
 float ba=(.75+.5*fract(aId.w*7.3))*ma,r=sin(uTemps*.9+h);o.brasG=vec2(dq.x*1.15*ba+.05+arr*.05*r,.05);o.brasD=vec2(gq.x*1.15*ba+.05+arr*(1.-as)*max(0.,sin(uTemps*.37+h*5.)-.55)*1.3,.06);
 o.tete=vec2(.05*sin(uTemps*.31+h*2.)+.04+as*.12,mix(.30,.42,arr)*sin(uTemps*.21+h*4.)*(.4+.6*fract(aId.w*3.7)));
 if(aT.w>1.5){o.brasD=vec2(.18*gq.x+.10,.10);}else if(aT.w>.5&&uBag>.02)o.brasD=vec2(mix(o.brasD.x,1.05+.04*r,uBag),mix(.06,-.12,uBag));          // lanterne au bout du bras, baguette levée la nuit
 if(as>0.){o.jambes=mix(o.jambes,vec4(1.42,1.38,1.46,1.40),as);o.assis=as;o.brasG=mix(o.brasG,vec2(.62,.10),as);o.brasD=mix(o.brasD,vec2(.55,.12),as);O.y+=as*(aU.x+.06-.80*t);O.xz-=av.xz*as*.33;}
 vec3 c=vec3(av.z,0.,-av.x)*aU.y;B=mat3(c*t,vec3(0.,t,0.),av*t)/${K}.;O=(O+vec3(${ORIGINE.join(',')}))/${K}.;gV=ma;gA=aU.z;
 vu=g.w*(aU.w>0.?smoothstep(.1,1.5,p.w)*smoothstep(0.,1.2,aT.z-p.w):1.);}`;
const TISSU = `if(aSorte.x==0.||aSorte.x==5.&&aSorte.z>.5){float w=aSorte.x==0.?smoothstep(.85,.2,position.y):smoothstep(1.2,.9,position.y)*.7;p.x+=w*.013*sin(uTemps*2.7+aId.x*40.+position.z*7.);p.z-=w*(.045+.012*sin(uTemps*3.9+aId.y*30.+position.x*5.))*gV;if(aSorte.x==0.)p.xz*=1.+gA*smoothstep(.75,.2,position.y);}`;
const ENTETE = `attribute vec4 aId,aGenre;uniform float uTemps;struct Pose{vec2 tete;vec2 brasG;vec2 brasD;vec4 jambes;float assis;};Pose poseRepos(){return Pose(vec2(0.),vec2(0.),vec2(0.),vec4(0.),0.);}vec2 piedMarche(float a,float b){return vec2(0.);}vec2 jambeVers(float a,float b){return vec2(0.);}`;
export class Etudiants {
  constructor(scene, opts = {}) {
    this.calme = opts.calme ?? (typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches); this.t = opts.debut ?? T0+Math.random()*600; this.cadence = 0; this.visible = false; this.racine = new THREE.Group(); this.racine.name = 'etudiants'; this.racine.matrixWorldAutoUpdate = false; this.racine.visible = false; scene.add(this.racine);
    // records: start as 3 16-bit integers, then deltas as 3 8-bit integers (-128: next delta on 16 bits); the distance traveled is recomputed here
    const n = ELEVES.reduce((s, e) => s+e[0], 0), H = Math.ceil(n/LARG), f = new Float32Array(LARG*H*4), d16 = o => (BIN[o] & 255) | (BIN[o+1] << 8); this.deb = []; let o = 0, j = 0;
    for (const [m] of ELEVES) { this.deb.push(j); let x = d16(o), y = d16(o+2), z = d16(o+4), w = 0; o += 6; for (let i = 0; i < m; i++) { if (i) { let a, b, c; if (BIN[o] === -128) { a = d16(o+1); b = d16(o+3); c = d16(o+5); o += 7; } else { a = BIN[o]; b = BIN[o+1]; c = BIN[o+2]; o += 3; } x += a; y += b; z += c; w += Math.hypot(a, c)/100; } f.set([x/100, y/100, z/100, w], 4*j++); } }
    this.rel = f; this.tex = new THREE.DataTexture(f, LARG, H, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true;
    this.gd = new Float32Array(NG*4); this.gt = new THREE.DataTexture(this.gd, NG, 1, THREE.RGBAFormat, THREE.FloatType); this.gt.needsUpdate = true; this.u = { uTr: { value: this.tex }, uGt: { value: this.gt }, uBag: { value: 0 }, uLan: { value: 0 } };
    this.P = new Float32Array(NG); this.veut = new Uint8Array(NG); this.sort = new Uint8Array(NG); this.av = [0, 0, 0, 0]; this.prem = true; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sph = new THREE.Sphere(new THREE.Vector3(), 3.5/K); this.ms = 0; this.px = new Float32Array(NG); this.mom = -1;
    this.chef = GROUPES.map(() => -1); ELEVES.forEach((e, i) => { if (this.chef[e[1]] < 0) this.chef[e[1]] = i; }); this.membres = GROUPES.map(() => []); ELEVES.forEach((e, i) => this.membres[e[1]].push(i));
    this.rang = GROUPES.map((g, i) => (g.auto ? .35 : 0)+.65*al(i, 31));          // low quality: scenes are kept first
    this.abri = GROUPES.map((g, i) => [g.abri, i]).sort((a, b) => b[0]-a[0]); this.eleves(); this.ombres(); this.lumieres(); this.qualite(opts.qualite ?? 1);
  }
  ajoute(nom, o, ordre = 0) { o.name = 'etudiants_'+nom; o.frustumCulled = false; o.layers.set(COUCHE); o.renderOrder = ordre; o.matrixAutoUpdate = false; o.raycast = () => {}; o.visible = false; this.racine.add(o); return o; }
  eleves() {          // fixed traits: size, build, fullness of the robe, stride, hair, skin, house; a group mostly shares its house
    const N = ELEVES.length; this.E = { aI: new Float32Array(4*N), aT: new Float32Array(4*N), aU: new Float32Array(4*N), aId: new Float32Array(4*N), aGenre: new Float32Array(4*N) }; this.prof = []; this.hag = [];
    ELEVES.forEach(([nr, g, a, y], i) => { const G = GROUPES[g], chef = this.chef[g] === i, prof = !!G.prof && chef, hag = !!G.hag, age = al(g, 1)*.7+al(i, 2)*.3, t = hag ? 1.72 : prof ? 1.14+.05*al(i, 3) : .84+.28*age, m = al(i, 4) < .72 ? Math.floor(al(g, 5)*4) : Math.floor(al(i, 6)*4), sil = Math.floor(al(i, 17)*4);
      this.E.aI.set([this.deb[i], nr, g, a], 4*i); this.E.aT.set([t, hag ? 1.02 : .96+.12*al(i, 7)+(G.v-1.1)*.35, this.rel[4*(this.deb[i]+nr-1)+3], G.lum && (chef || G.lum === 1) ? G.lum : 0], 4*i); this.E.aU.set([y, hag ? 1.2 : [.92, 1, 1.06, 1.12][sil], [-.06, 0, .05, .10][(sil+i)%4], G.L], 4*i); this.E.aId.set(hag ? [.04, .42, 4, .97] : [prof ? .95 : al(i, 8)*.92, al(i, 9), m, al(i, 10)], 4*i); this.prof.push(prof); this.hag.push(hag); });
    const M = this.mat = matiereEleve('promeneur2', LIEU, this.u, { apres: TISSU }), D = THREE.DynamicDrawUsage; this.L = [0, 1, 2].map(l => { const o = this.ajoute('niveau'+l, new THREE.Mesh(instances(geoEleve(l), this.vide(), D), M)); o.receiveShadow = true; return o; });
    const nh = this.hag.filter(Boolean).length; this.H = [0, 1, 2].map(l => { const o = this.ajoute('hagrid'+l, new THREE.Mesh(instances(geoHagrid(l), this.vide(nh), D), M)); o.receiveShadow = true; return o; });          // Hagrid : same material and placement, own geometry
  }
  vide(n) { return Object.fromEntries(Object.keys(this.E).map(k => [k, [4, new Float32Array(n ? 4*n : this.E[k].length)]])); }
  ombres() {          // two spots per person, on the ground: contact under the feet, and cast shadow away from the light source, only where the sun really reaches
    const g = new THREE.BufferGeometry(), p = [], i = []; for (const s of [0, 1]) { const b = p.length/3; p.push(-1, s, 0, 1, s, 0, 1, s, 1, -1, s, 1); i.push(b, b+2, b+1, b, b+3, b+2); } g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.map((_, k) => +(k%3 === 1))), 3)); g.setIndex(i);
    const m = equipe(new THREE.MeshStandardMaterial({ roughness: 1, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, name: 'eleve_ombre' }), 'eleve_ombre2', { uniforms: this.u,
      vPars: ENTETE+`uniform vec3 uAstre;varying vec3 vOm;vec3 mondeE;` + LIEU,
      vNormale: `{vec3 O;mat3 B;Pose o;float vu;place(O,B,o,vu);float m=aT.x/${K}.;vec2 d=-normalize(uAstre.xz+1e-5),q=vec2(d.y,-d.x);float lo=min(1.5*length(uAstre.xz)/max(uAstre.y,.05),3.4);vec2 r=position.y<.5?vec2(position.x,position.z*2.-1.)*.42:q*position.x*.30+d*(position.z*(lo+.25)-.12);mondeE=vu<.004?vec3(0.,-9.,0.):O+vec3(r.x,.030,r.y)*m;vOm=vec3(position.x,position.z,position.y<.5?-vu:vu);}`, vCorps: 'transformed=mondeE;',
      fPars: 'varying vec3 vOm;', couleur: 'diffuseColor=vec4(1.);', sortie: `{float a,v=abs(vOm.z);if(vOm.z<0.){float r=length(vec2(vOm.x,vOm.y*2.-1.));a=.70*(1.-smoothstep(.10,1.,r));}else{float l=mix(.62,.42,smoothstep(.55,.85,vOm.y));l*=smoothstep(1.02,.93,vOm.y);a=.74*(1.-smoothstep(l*.72,l+.10,abs(vOm.x)))*smoothstep(0.,.05,vOm.y)*mix(1.,.65,vOm.y);a*=clamp(3.4*reflectedLight.directDiffuse.g/max(uDirect.g*max(uAstre.y,.05),1e-3),0.,1.)*(1.-.8*uCouvert)*smoothstep(.02,.35,uDirect.g);}a*=v;if(a<.004)discard;outgoingLight=vec3(0.);diffuseColor.a=a;}` });
    this.omb = this.ajoute('ombres', new THREE.Mesh(instances(g, this.vide(), THREE.DynamicDrawUsage), m), 1); this.omb.receiveShadow = true;
  }
  lumieres() {          // lanterns (iron and amber glass, small halo, pool of light on the ground) and wand light (small white dot): a single draw, in premultiplied alpha
    const I = ELEVES.map((_, k) => k).filter(k => this.E.aT[4*k+3] > .5), g = new THREE.InstancedBufferGeometry(), p = [], s = [], ix = [];
    const n = 6, r = .055, h0 = -.08, h1 = .09; for (let i = 0; i < n; i++) { const a0 = i/n*6.2832, a1 = (i+1)/n*6.2832, b = p.length/3; for (const [a, y] of [[a0, h0], [a1, h0], [a1, h1], [a0, h1]]) { p.push(Math.sin(a)*r, y, Math.cos(a)*r); s.push(0, +(y > 0 ? .3 : 0)+(i%2)); } ix.push(b, b+1, b+2, b, b+2, b+3); }
    { const b = p.length/3; p.push(0, h1+.06, 0); s.push(0, 0); for (let i = 0; i < n; i++) { const a0 = i/n*6.2832, a1 = (i+1)/n*6.2832; p.push(Math.sin(a0)*r*1.15, h1, Math.cos(a0)*r*1.15, Math.sin(a1)*r*1.15, h1, Math.cos(a1)*r*1.15); s.push(0, 0, 0, 0); ix.push(b, b+1+2*i, b+2+2*i); } }          // chapeau de fer
    for (const k of [1, 2]) { const b = p.length/3; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(x, y, 0); s.push(k, 0); } ix.push(b, b+1, b+2, b, b+2, b+3); }          // halo, flaque
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(s), 2)); g.setIndex(ix);
    for (const k of Object.keys(this.E)) { const d = new Float32Array(I.length*4); I.forEach((e, j) => d.set(this.E[k].subarray(4*e, 4*e+4), 4*j)); g.setAttribute(k, new THREE.InstancedBufferAttribute(d, 4)); } g.instanceCount = I.length; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e3);
    const m = new THREE.ShaderMaterial({ uniforms: { ...U, ...this.u }, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      vertexShader: ENTETE+`attribute vec2 aK;uniform float uLan;varying vec2 vQ;varying float vA,vK,vL,vV;` + LIEU + `
void main(){vec3 O;mat3 B;Pose o;float vu;place(O,B,o,vu);vK=aK.x;vQ=position.xy;vL=step(1.5,aT.w);vV=aK.y;vA=vu*(vL>.5?uLan:uBag);
 vec3 c=O+B*(vL>.5?vec3(-.235,.62,.07):vec3(-.17,1.09,.60));vec4 P;
 if(aK.x<.5){P=projectionMatrix*viewMatrix*vec4(c+B*position,1.);if(vL<.5)vA=0.;}
 else if(aK.x<1.5){P=projectionMatrix*viewMatrix*vec4(c,1.);P.xy+=position.xy*vec2(projectionMatrix[0][0],projectionMatrix[1][1])*(vL>.5?.20:.11)*aT.x/${K}.;}
 else{P=projectionMatrix*viewMatrix*vec4(O+vec3(position.x,.025,position.y)*2.4*aT.x/${K}.,1.);if(vL<.5)vA=0.;}
 gl_Position=vA>.004?P:vec4(2.,2.,2.,1.);}`,
      fragmentShader: COD + `uniform float uNuit;varying vec2 vQ;varying float vA,vK,vL,vV;const vec3 AMBRE=vec3(1.,.60,.24);
void main(){if(vK<.5){vec3 c=vV>.65?AMBRE*(.30+.40*uNuit):vV>.25?vec3(.03,.026,.022):AMBRE*(.2+.3*uNuit)*fract(vV)*2.;if(vV<.01)c=vec3(.02,.018,.016);gl_FragColor=vec4(cod(c),1.)*vA;return;}
 float r=length(vQ);if(r>1.)discard;vec3 t=vL>.5?AMBRE:vec3(.86,.92,1.);
 if(vK<1.5){float a=1.-r;gl_FragColor=vec4(cod(t*(a*a*a*.16+smoothstep(.30,.06,r)*(vL>.5?.10:.45))*vA),0.);return;}
 float a=(1.-r)*(1.-r);gl_FragColor=vec4(cod(t*a*.12*vA),0.);}` });
    this.lum = this.ajoute('lumieres', new THREE.Mesh(g, m), 2);
  }
  qualite(n) { this.n = n = va(n | 0, 0, 2); this.dans = GROUPES.map((g, i) => !HUTTE[i] && (n > 0 || this.rang[i] < .4)); this.tri = null; this.mom = -1; return this; }
  // who must be there: the moment, winter (people stay near the doors, nobody on the benches) and bad weather (half as many people, under the galleries and porches first)
  veulent(m, hiver, pluie) {
    const c = MOM[m]; this.veut.fill(0); GROUPES.forEach((g, i) => { this.veut[i] = +(this.dans[i] && g.mo.includes(c) && (g.hiver === 0 || (g.hiver > 0) === hiver)); });
    if (pluie) { let tot = 0, pris = 0; GROUPES.forEach((g, i) => { if (this.veut[i]) tot += g.n; }); for (const [, i] of this.abri) { if (!this.veut[i]) continue; if (pris < tot/2) pris += GROUPES[i].n; else this.veut[i] = 0; } }
  }
  maj(t, dt, A, cam) {
    const t0 = performance.now(); dt = va(dt || 0, 0, .25); if (!this.calme) this.t += dt; this.cadence = 0; const nuit = U.uNuit.value, hiver = U.uNeige.value > .4, pluie = PLUIE.test(A?.meteo || '') || (U.uPluie?.value ?? 0) > .3, m = moment(A, U.uSoleil.value.y, nuit), cm = m*4+hiver*2+pluie;
    if (cm !== this.mom) { this.mom = cm; this.veulent(m, hiver, pluie); }
    const py = cam.projectionMatrix.elements[5]*(innerHeight || 900)/2*1.5/K, pc = cam.position, R = this.rel, av = this.av, gd = this.gd; this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); let vis = 0, proche = 0, cle = 0, partent = 0;
    for (let g = 0; g < NG; g++) {          // those who leave and are seen up close: the arrivals wait until they have gone out
      if (this.sort[g] && this.px[g] > PRES) partent++;
    }
    for (let g = 0; g < NG; g++) {
      const G = GROUPES[g]; this.px[g] = 0; gd[4*g+3] = 0; let s = 0, mo = 2; av[2] = 1; av[3] = 0;
      if (!G.fixe) { avance(G, this.t, FREIN, av); s = av[0]; mo = av[1]; } else av[3] = G.n && ELEVES[this.chef[g]][3] > 0 ? 1 : 0;
      const e = this.chef[g], k = this.deb[e]+Math.min(ELEVES[e][0]-1, Math.round(G.L > 0 ? va(s/G.L, 0, 1)*(ELEVES[e][0]-1) : 0)); this.sph.center.set(R[4*k]+ORIGINE[0], R[4*k+1]+ORIGINE[1]+1, R[4*k+2]+ORIGINE[2]).multiplyScalar(1/K);
      const vu = mo > 0 && this.fr.intersectsSphere(this.sph), px = vu ? py/Math.max(pc.distanceTo(this.sph.center), 1e-4) : 0, pres = px > PRES, porte = G.fixe ? false : s < 1.2 || s > G.L-1.2;
      // presence: nothing changes before one's eyes, except at a door
      const but = this.veut[g] && !(partent && pres && this.P[g] < .01 && !porte) ? 1 : 0;
      if (this.prem || !dt) this.P[g] = this.veut[g] && mo > 0 ? 1 : 0;
      else if (mo === 0) this.P[g] = this.veut[g] ? 1 : 0;
      // R047 : a fade caught mid-way when the group comes close into view (camera move, moment switch, film camera light) used to freeze there, leaving a half-dithered ghost ;
      // in view it now finishes, quickly (0.6 s), so anyone seen is either fully there or gone
      else if (!pres || porte || (this.P[g] > 0 && this.P[g] < 1)) { const r = !pres || porte ? 1.5 : .6; this.P[g] = va(this.P[g]+va(but-this.P[g], -dt/r, dt/r), 0, 1); }
      this.sort[g] = +(!this.veut[g] && this.P[g] > .01);
      if (mo === 0 || this.P[g] < .004 || !vu || px < PX[2]) continue;
      this.px[g] = px; gd[4*g] = s; gd[4*g+1] = G.hag ? 0 : av[3]; gd[4*g+2] = av[2]; gd[4*g+3] = this.P[g]*liss(PX[2], PX[2]*1.5, px); vis++; proche = Math.max(proche, px); cle = (cle*7+g*4+(px > PX[0] ? 0 : px > PX[1] ? 1 : 2)+1)%1000003;
    }
    this.prem = false; this.visible = this.racine.visible = vis > 0; this.gt.needsUpdate = true; if (!vis) { this.ms += (performance.now()-t0-this.ms)*.05; return false; }
    cam.layers.enable(COUCHE); cle += hiver ? .5 : 0; this.u.uBag.value = liss(.55, .8, nuit)*.9; this.u.uLan.value = liss(.15, .5, nuit); if (cle !== this.tri) { this.tri = cle; this.trie(hiver); } this.lum.visible = this.lum.geometry.instanceCount > 0 && nuit > .12;
    this.ms += (performance.now()-t0-this.ms)*.05; if (this.calme) return false; this.cadence = proche > 14 ? 30 : 20; return true;
  }
  trie(hiver) {          // distributes the visible people among the three levels of detail; only when the distribution changes
    const O = [...this.L, this.omb, ...this.H], N = [0, 0, 0, 0, 0, 0, 0], K_ = Object.keys(this.E), gen = this.E.aGenre; const ordre = GROUPES.map((_, g) => g).filter(g => this.px[g] > 0).sort((a, b) => this.px[b]-this.px[a]);
    for (const g of ordre) for (const e of this.membres[g]) {
      const hg = this.hag[e], long = hg ? .9 : al(e, 11) < .5 ? .45+.55*al(e, 12) : 0, co = hg ? 0 : this.prof[e] ? (al(e, 13) < .6 && !hiver ? 1 : 0) : hiver && al(e, 14) < .42 ? 2 : 0; gen.set([long, co, hg ? 0 : hiver ? +(al(e, 15) < .7) : +(al(e, 15) < .12), +(!hg && !this.prof[e] && al(e, 16) < .4)], 4*e);
      const l = this.px[g] > PX[0] && N[0]+N[4] < MAX0[this.n] ? 0 : this.px[g] > PX[1] ? 1 : 2; for (const q of [hg ? 4+l : l, 3]) { const A_ = O[q].geometry.attributes; for (const k of K_) A_[k].array.set(this.E[k].subarray(4*e, 4*e+4), 4*N[q]); N[q]++; } }
    O.forEach((o, q) => { o.geometry.instanceCount = N[q]; o.visible = N[q] > 0; for (const k of K_) { const a = o.geometry.attributes[k]; a.clearUpdateRanges(); a.addUpdateRange(0, 4*N[q]); a.needsUpdate = N[q] > 0; } }); this.N = N;
  }
  // position (page frame) of member m of group g at the module's current time
  lieu(g, m = 0) { const G = GROUPES[g], e = this.membres[g][m] ?? this.membres[g][0], s = G.fixe ? 0 : avance(G, this.t, FREIN)[0], n = ELEVES[e][0], u = G.L > 0 ? va(s/G.L, 0, 1)*(n-1) : 0, a = 4*(this.deb[e]+Math.floor(u)), b = 4*(this.deb[e]+Math.min(n-1, Math.floor(u)+1)), f = u%1; return new THREE.Vector3(...[0, 1, 2].map(c => (this.rel[a+c]*(1-f)+this.rel[b+c]*f+ORIGINE[c])/K)); }
  etat() { const T = [...this.L, this.omb, ...this.H].map(o => o.geometry.index.count/3); return { visibles: this.N && [0, 1, 2].map(l => this.N[l]+this.N[4+l]), triangles: this.N ? this.N.reduce((s, n, i) => s+n*T[i], 0) : 0, appels: this.racine.children.filter(o => o.visible).length, ms: this.ms, cadence: this.cadence, presents: GROUPES.reduce((s, g, i) => s+(this.P[i] > .5 ? g.n : 0), 0) }; }
  dispose() { this.racine.removeFromParent(); for (const o of [...this.racine.children]) { o.geometry.dispose(); o.material.dispose(); } this.tex.dispose(); this.gt.dispose(); }
}
