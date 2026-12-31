// Flying lesson (camera 5): the students stand in a circle, call their brooms, mount them, do two slow laps above the lawn and return to the circle. One student sets off crooked, the professor brings him back.
// Movements: cours_vol/lecon.js (loop of DUREE s, checked by cours_de_vol/controle_lecon.js), put into a small texture read by the shaders. Silhouettes: etudiants/eleve.js.
// Same interface as Joueurs: new CoursVol(scene, { qualite 0-2, calme, debut }), maj(t, dt, ambiance, cam) -> true if visible and animated, cadence, visible, qualite(n), dispose(). Quality 0: simple silhouettes, no shadows. Reduced motion: the starting circle, motionless. Absent at night.
import { THREE, U, CIEL, M } from './common.js';
import { geoEleve, geoBalai, matiereEleve, instances } from './students/student.js';
import { DUREE, N, OR, PENTE, SOL, E, PROF, TOUS, CENTRE, ASSISE, taille, tableau } from './flying_lesson/lesson.js';
const COUCHE = 3, PRES = 270, LOIN = 400, f1 = v => ({ value: v }), lis = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); };          // PRES, LOIN: distances (m) at which the lesson is fully there / absent, for a field of 42 degrees
const LIT = `uniform highp sampler2D uTr;uniform float uT,uVoile;attribute vec2 aE;
vec4 lu(int l,int i){return texelFetch(uTr,ivec2((i%${N}+${N})%${N},l),0);}
vec4 ligne(int k){float x=uT*${(N/DUREE).toFixed(5)};int i=int(floor(x)),l=int(aE.x+.5)*4+k;float f=x-floor(x);vec4 a=lu(l,i-1),b=lu(l,i),c=lu(l,i+1),d=lu(l,i+2);return b+.5*f*(c-a+f*(2.*a-5.*b+4.*c-d+f*(3.*(b-c)+d-a)));}
float onde(float n,float p){return sin(uT*n*${(2*Math.PI/DUREE).toFixed(7)}+p);}
vec3 page(vec3 p){return vec3(${OR.map(v => v.toFixed(5))})+vec3(p.x,p.y+dot(p.xz-vec2(${CENTRE.map(v => v.toFixed(4))}),vec2(${PENTE.map(v => v.toFixed(5))})),p.z)*${M.toFixed(9)};}
`;
const CORPS = LIT + `void place(out vec3 O,out mat3 B,out Pose o,out float vu){vec4 a=ligne(0),b=ligne(1);float m=clamp(a.w,0.,1.),br=clamp(b.w,0.,1.),h=aE.x*2.4,vol=smoothstep(.5,1.,m),tient=smoothstep(.12,.28,m),pr=step(${PROF-.5},aE.x),pas=ligne(2).w;vec3 f=normalize(vec3(b.x,0.,b.y)),g=vec3(f.z,0.,-f.x);vu=uVoile;
 float pen=.24*vol,r=b.z;vec3 y=vec3(0.,1.,0.),F=f*cos(pen)-y*sin(pen),Y=y*cos(pen)+f*sin(pen),X=g*cos(r)-Y*sin(r);Y=Y*cos(r)+g*sin(r);vec3 s=a.xyz+y*.78*aE.y;O=page(s-Y*.78*aE.y);B=mat3(X,Y,F)*aE.y*${M.toFixed(9)};
 o=poseRepos();o.tete=vec2(-.22*vol+.05*onde(17.,h),.22*onde(19.,h)*(1.-vol)+.12*onde(31.,h));
 vec2 repos=vec2(.04+.03*onde(23.,h),.06),tend=vec2(.5,.6),guidon=vec2(mix(.58,.84,vol),-.20);
 o.brasD=mix(mix(repos,tend,br),guidon,tient);o.brasG=mix(mix(repos,vec2(.05,.14),br),guidon,tient);
 if(pr>.5){o.brasD=mix(repos,vec2(.35+.12*onde(61.,0.),1.15+.12*onde(83.,0.)),br);o.brasG=mix(repos,vec2(.35+.12*onde(71.,1.),1.15+.12*onde(67.,2.)),br);if(pas>.3){float am=.45*pas;o.jambes=vec4(am*onde(168.,0.),-am*onde(168.,0.),.25*pas,.25*pas);}}
 float en=4.*m*(1.-m),ba=onde(97.+floor(mod(h,5.)),h)*.10*vol;o.jambes+=vec4(.10*m,.10*m+.75*en*(1.-vol)*.6,.10*m,.10*m+.9*en*(1.-vol)*.6);o.jambes+=vol*vec4(.42+ba,.42-ba,.85+ba,.85-ba);o.assis=vol;}
`;
const BALAI = LIT + `void place(out vec3 O,out mat3 B,out Pose o,out float vu){vec4 a=ligne(2);vec3 f=normalize(ligne(3).xyz),g=normalize(vec3(f.z,0.,-f.x));O=page(a.xyz+f*${ASSISE});B=mat3(g,cross(f,g),f)*${M.toFixed(9)};o=poseRepos();vu=uVoile;}
`;
export class CoursVol {
  constructor(scene, { qualite = 1, calme = matchMedia('(prefers-reduced-motion: reduce)').matches, debut = 0 } = {}) {
    this.calme = calme; this.t = debut; this.cadence = 0; this.visible = false; this.fr = new THREE.Frustum(); this.m4 = new THREE.Matrix4(); this.sph = new THREE.Sphere(new THREE.Vector3(OR[0]+CENTRE[0]*M, OR[1]+1.5*M, OR[2]+CENTRE[1]*M), 17*M);
    const r = this.racine = new THREE.Group(); r.name = 'cours_vol'; r.visible = false; r.matrixWorldAutoUpdate = false; this.tex = new THREE.DataTexture(tableau(), N, TOUS*4, THREE.RGBAFormat, THREE.FloatType); this.tex.needsUpdate = true; this.u = { uTr: f1(this.tex), uT: f1(debut), uVoile: f1(0) };
    const al = (i, k) => { const s = Math.sin(i*91.7+k*47.3)*9731.17; return s-Math.floor(s); }, tous = [...Array(TOUS).keys()];
    // two houses mixed, as in a joint first-year class; aId.w = 2: the professor
    this.at = { aE: [2, tous.flatMap(i => [i, taille(i)])], aId: [4, tous.flatMap(i => i === PROF ? [.97, .2, 3, 2] : [al(i, 1), al(i, 2), al(i, 3) < .5 ? 0 : 1, al(i, 4)])], aGenre: [4, tous.flatMap(i => i === PROF ? [0, 0, 0, 0] : [al(i, 5) < .5 ? 0 : .4+.6*al(i, 6), 0, 0, 0])] }; this.ab = { aE: [2, tous.slice(0, E).flatMap(i => [i, 1])], aId: [4, new Float32Array(E*4)], aGenre: [4, new Float32Array(E*4)] };
    const m = matiereEleve('lecon', CORPS, this.u), av = m.onBeforeCompile; m.onBeforeCompile = (s, R) => { av(s, R); s.fragmentShader = s.fragmentShader.replace('eleveCouleur(vK,vQ,vId,gl_FrontFacing);', `vId.w>1.5&&(vK.x<.5||vK.x>6.5)?vec3(.085,.074,.040)*(gl_FrontFacing?1.:.6)*(.85+.3*step(.5,fract(vQ.x*11.))):eleveCouleur(vK,vQ,vId,gl_FrontFacing);`); };
    this.geo = [[instances(geoEleve(1), this.at), instances(geoBalai(1), this.ab)], [instances(geoEleve(0), this.at), instances(geoBalai(0), this.ab)]];
    this.corps = this.ajoute(new THREE.Mesh(this.geo[1][0], m)); this.balais = this.ajoute(new THREE.Mesh(this.geo[1][1], matiereEleve('lecon_balai', BALAI, this.u))); this.corps.receiveShadow = this.balais.receiveShadow = true; this.ombres(); this.qualite(qualite); scene.add(r);
  }
  ajoute(o, ordre = 0) { o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = ordre; o.layers.set(COUCHE); this.racine.add(o); return o; }
  ombres() {          // soft spots on the ground, stretched away from the sun; the students' only shadow (the castle shadow map is fixed)
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1]), 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    this.tache = this.ajoute(new THREE.Mesh(instances(g, { aE: this.at.aE }), new THREE.ShaderMaterial({ uniforms: { ...U, ...this.u }, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      vertexShader: '#define SOMMET\n' + CIEL + LIT + `varying vec2 vP;varying float vO;void main(){vec4 a=ligne(0);vec3 s=uAstre;float y=max(s.y,.30),h=a.y-${SOL.toFixed(3)};vec2 d=-normalize(s.xz+1e-5),q=vec2(-d.y,d.x),k=a.xz+d*length(s.xz)/y*h;float l=min(1.5*length(s.xz)/y,2.4);vP=position.xz;vO=smoothstep(.06,.2,s.y)*(1.-.6*uCouvert)/(1.+.35*h);vec2 b=k+q*position.x*(.36+.08*h)+d*(position.z*.5+.5)*(l+.3)-d*.2;gl_Position=projectionMatrix*viewMatrix*vec4(page(vec3(b.x,${(SOL+.03).toFixed(3)},b.y)),1.);}`,
      fragmentShader: `uniform float uVoile;varying vec2 vP;varying float vO;void main(){float a=(1.-smoothstep(.25,1.,length(vP)))*.5*vO*uVoile;if(a<.004)discard;gl_FragColor=vec4(0.,0.,0.,a);}` })), 1);
  }
  qualite(n) { this.n = n = Math.max(0, Math.min(2, n | 0)); const g = this.geo[n ? 1 : 0]; this.corps.geometry = g[0]; this.balais.geometry = g[1]; this.tache.visible = n > 0; return this; }
  // dt: seconds since the previous frame; returns true if the lesson is visible and moving; this.cadence = useful frames per second
  maj(t, dt, ambiance, cam) {
    const z = cam.projectionMatrix.elements[5]/2.6, v = (1-lis(PRES*z, LOIN*z, Math.max(0, cam.position.distanceTo(this.sph.center)/M-17)))*(1-lis(.35, .65, U.uNuit.value)), fixe = this.calme; this.cadence = 0;
    this.visible = this.racine.visible = v > .01 && this.fr.setFromProjectionMatrix(this.m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsSphere(this.sph); if (!this.visible) return false;          // out of view, the lesson waits: the visitor finds it in a circle the first time
    if (!fixe) this.t = (this.t+Math.min(Math.max(dt || 0, 0), .25))%DUREE; cam.layers.enable(COUCHE); this.u.uT.value = fixe ? 0 : this.t; this.u.uVoile.value = v; if (fixe) return false; this.cadence = this.n ? 30 : 15; return true;
  }
  dispose() { this.racine.removeFromParent(); for (const g of this.geo.flat()) g.dispose(); for (const o of [...this.racine.children]) { o.geometry.dispose(); o.material.dispose(); } this.tex.dispose(); }
}
