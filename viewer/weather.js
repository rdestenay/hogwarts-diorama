// Weather: three states per season, no external calls. The module glides from one set of settings to the next, adjusts the common values (sky, haze, lights) right after Ciel.applique(), and draws rain, snow and leaves.
//   const meteo = new Meteo(scene, { qualite, calme });  meteo.liste(3) -> ['Clear', 'Snowfall', 'Overcast'] ; meteo.choisit(saison, nom, immediat) ; nom absent ou inconnu : 'Clear'
//   ciel.applique({ ...A, couvert: A.couvert+meteo.couvert }); meteo.apres(ciel);     // each time the ambience is recomputed, and as long as meteo.enCours
//   meteo.maj(dt, cam, hauteurPx)                                                    // at each frame; hauteurPx: height of the render target
// Rain and snowflakes are fixed in the world: the camera passes through them, it carries none along. Nothing is drawn within 12 m of it, and no flake exceeds 3 pixels (out of 900).
import { THREE, U, COD, va, liss } from './common.js';
const u = v => ({ value: v });
// uMouille: wet surfaces; uOmbreN: strength of cloud shadows; uVent: 0 calm, 1 windy; uDerive: cloud advance (replaces uTemps*.0006); uEclair: direction, strength; uArc: rainbow; uPluie: rings on the lake; uNuages: extra clouds
Object.assign(U, { uMouille: u(0), uOmbreN: u(0), uVent: u(0), uDerive: u(.012), uPluie: u(0), uArc: u(0), uNuages: u(0), uEclair: u(new THREE.Vector4(0, .1, 1, 0)) });
// ciel, amb, direct: colour multipliers; couvert, brume: added to the current values; allure: speed of the clouds
const CALME = { couvert: 0, brume: 0, ciel: [1, 1, 1], amb: [1, 1, 1], direct: [1, 1, 1], mouille: 0, vent: 0, allure: 1, ombres: 0, pluie: 0, flocons: 0, feuilles: 0, eclairs: 0, arc: 0, nuages: 0, nappe: 0, clair: 0, scene3: 0, scene1: 0, chaud: 0 /* warmth of the castle (uChaud, ciel.js) asked by the weather of one film shot */ };
const TEMPS = {
  Showers: { couvert: .50, nuages: .05, brume: .06, ciel: [.88, .92, .97], amb: [.92, .95, 1], direct: [1.3, 1.2, 1.05], mouille: .75, vent: .15, allure: 1.6, ombres: .5, pluie: .6, arc: 1 },
  Cloudy: { couvert: 1, nuages: .10, brume: .10, ciel: [1.24, 1.10, .98], direct: [1.15, 1.1, 1.03], allure: 2.2, ombres: .85, vent: .1 },
  Thunderstorm: { couvert: 1, nuages: .04, brume: .11, ciel: [.30, .34, .44], amb: [.46, .52, .66], direct: [1.15, 1.05, .9], mouille: 1, vent: .55, allure: 3, ombres: .3, pluie: 1, eclairs: 1 },
  Rain: { couvert: .72, brume: .13, ciel: [.64, .68, .75], amb: [.80, .86, .96], direct: [.95, .98, 1.05], mouille: .95, vent: .3, allure: 1.4, ombres: .2, pluie: .75, feuilles: .5 },
  Windy: { couvert: .12, nuages: .08, ciel: [.95, .97, 1], direct: [1.1, 1.06, 1], vent: 1, allure: 6, ombres: .75, feuilles: 1 },
  Snowfall: { couvert: .60, brume: .17, ciel: [.97, .99, 1.02], amb: [.97, .99, 1.02], allure: .8, flocons: 1 },
  Overcast: { couvert: .95, brume: .14, ciel: [1.2, 1.08, .98], amb: [.97, .99, 1.02], direct: [.9, .95, 1.02], allure: .8, ombres: .25 } };
TEMPS.Overcast2 = { ...TEMPS.Overcast, ciel: [1.2, 1.12, .96], amb: [1.06, 1., .88], direct: [.98, .96, .92] };          // the same grey sky in autumn (season 2): greener, warmer light, as in the film ; winter stays cold
TEMPS.Mist = { nappe: .5, brume: .16 };          // film camera 3 : grey night, warm mist lying in the courts
TEMPS.Fog = { ...TEMPS.Mist, nappe: .31, brume: .11, couvert: .85, nuages: -1.5, scene3: 1 };          // film camera 3 : the background drowns in the dark haze
TEMPS.Dawn = { couvert: .15, nappe: .22, brume: .30, ciel: [1.16, 1.02, .80], amb: [1.22, 1.08, .86], direct: [1.5, 1.2, .82], ombres: 0, allure: .8 };          // Hagrid's hut : golden morning haze
TEMPS.Haze = { ...TEMPS.Overcast, brume: .60, nuages: -1.5, ciel: [1.10, 1.09, 1.04], amb: [.95, 1., 1.06], flocons: .35 };          // snowy aerial shot (cameras 2, 10) : the hills fade into the white
TEMPS.Clear = { ombres: .32, clair: 1 }; TEMPS.Lake = { ...TEMPS.Clear, scene1: 1 };          // Lake : film camera 1, clear night with its own lamps
//          // fair weather : discreet cloud shadows, gliding slowly
TEMPS.Dore = { couvert: .30, nuages: -1.5, ciel: [1.42, 1.20, .78], amb: [1.12, 1., .76], direct: [1.22, 1.02, .74], chaud: 1.6, allure: .8 };          // 1:24, under the stone bridge : pale golden afternoon, cream to pale green sky, no fog
TEMPS.Veil = { couvert: .70, nuages: -1.5, brume: .16, ciel: [1.26, 1.12, .96], amb: [1.06, 1.02, .92], direct: [1.1, 1.02, .86], ombres: .15, allure: .8 };          // 0:08, glasshouses in summer : pale milky sky, soft warm light
const FILM = [[], ['Lake', 'Veil', 'Dore'], ['Overcast', 'Cloudy', 'Mist', 'Fog', 'Dawn', 'Dore'], ['Haze']];          // weathers of the film scenes only (overcast autumn of the Quidditch shots): accepted by choisit, absent from the visitor's dial
const SAISONS = [['Clear', 'Showers', 'Cloudy'], ['Clear', 'Cloudy', 'Thunderstorm'], ['Clear', 'Rain', 'Windy'], ['Clear', 'Snowfall', 'Overcast']];
const AIR = U.uAir.value;
const LOINA = new URLSearchParams(location.search).get('loin') === '1' ? 0 : 1, LOIN = LOINA ? .38 : 1, mel1 = (a, b, t) => a+(b-a)*t;          // 23/12, user : the far haze looked like fog ; ?loin=1 shows the former strength (dusk)
const CLES = Object.keys(CALME), plat = m => CLES.flatMap(k => m[k] ?? CALME[k]), DUREE = 2.5;
// the wind blows in the direction the clouds go
const VENT = 'const vec2 VT=vec2(-.894,-.447);', COINS = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), FACES = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
// two grain grids: tight around the camera (150 m), wide for the whole site (880 m). fract() folds the lattice without ever moving a grain on screen.
const RESEAU = `attribute vec4 aG;uniform float uT,uQte,uPx;varying vec2 vU;varying float vA;` + VENT + `
vec3 grain(vec3 w,float B){return (fract(aG.xyz+(w-cameraPosition)/B)-.5)*B;}`;
const PLUIE = RESEAU + `
void main(){float pr=step(aG.w,.32),B=mix(3.,.5,pr),vi=mix(.17,.075,pr)*(.85+.3*fract(aG.w*37.));vec3 ch=vec3(VT.x*.10,-1.,VT.y*.10);vec3 q=grain(ch*vi*uT,B);float d=length(q);
 vec3 a=q+cameraPosition,b=a+ch*.019*clamp(d*1.1,.10,1.);vec4 A=projectionMatrix*viewMatrix*vec4(a,1.),C=projectionMatrix*viewMatrix*vec4(b,1.);vU=position.xy;
 float as=projectionMatrix[1][1]/projectionMatrix[0][0];vec2 di=(C.xy/C.w-A.xy/A.w)*vec2(as,1.);di/=max(length(di),1e-5);vec4 P=position.y>0.?C:A;P.xy+=vec2(-di.y/as,di.x)*position.x*uPx*1.1/900.*P.w;
 vA=step(fract(aG.w*7.3),uQte)*smoothstep(.5,.36,d/B)*smoothstep(.045,.11,d);gl_Position=vA>0.&&A.w>0.&&C.w>0.?P:vec4(2.,2.,2.,1.);}`;
const NEIGE = RESEAU + `
void main(){float pr=step(aG.w,.30),B=mix(3.,.5,pr);vec3 w=vec3(VT.x*.45,-1.,VT.y*.45)*uT*(.0046+.0026*fract(aG.w*17.))+vec3(sin(uT*.55+aG.w*600.),0.,cos(uT*.47+aG.w*900.))*.0016;vec3 q=grain(w,B);float d=length(q);
 vec4 P=projectionMatrix*viewMatrix*vec4(q+cameraPosition,1.);float px=.0011*(.75+.6*fract(aG.w*31.))*projectionMatrix[1][1]*450./max(P.w,1e-4),t=clamp(px,1.5,3.);vU=position.xy;
 P.xy+=position.xy*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*uPx*t/900.*P.w;vA=step(fract(aG.w*7.3),uQte)*min(1.,px/t+.15)*smoothstep(.5,.36,d/B)*smoothstep(.045,.11,d);gl_Position=vA>0.&&P.w>0.?P:vec4(2.,2.,2.,1.);}`;
// leaves: each starts from the crown of a real broadleaf tree, falls swaying in the wind, fades out on the ground. aG: start and random value; aH: fall height
const FEUILLES = `attribute vec4 aG;attribute float aH;uniform float uT,uQte,uPx;varying vec2 vU;varying float vA,vR;` + VENT + `
void main(){float D=8.+6.*fract(aG.w*13.),k=uT/D+aG.w*9.,n=floor(k),f=k-n,h=fract(sin(n*12.9+aG.w*78.)*437.5);float ph=uT*2.2+aG.w*90.;vec3 p=aG.xyz;p.y-=aH*f*(.75+.25*f);p.xz+=VT*(.03+.09*h)*f*(1.+.6*f)+vec2(sin(ph*.7),cos(ph*.5))*.0028;p.y+=.0016*sin(ph);
 vec4 P=projectionMatrix*viewMatrix*vec4(p,1.);float px=.0013*projectionMatrix[1][1]*450./max(P.w,1e-4),t=clamp(px,1.3,6.);vec2 c=position.xy*vec2(1.,.55+.4*sin(ph*1.3));float a=ph*.8;c=mat2(cos(a),sin(a),-sin(a),cos(a))*c;vU=position.xy;
 P.xy+=c*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.)*uPx*t/900.*P.w;vR=fract(aG.w*53.);vA=step(h,uQte*.8)*min(1.,px/t+.25)*smoothstep(0.,.06,f)*smoothstep(1.,.88,f)*smoothstep(.02,.05,P.w);gl_Position=vA>0.&&P.w>0.?P:vec4(2.,2.,2.,1.);}`;
const ECLAT = COD + `varying vec2 vU;varying float vA;uniform vec3 uAmbHaut,uDirect;uniform float uNuit;`;
export class Meteo {
  constructor(scene, { qualite = 2, calme = false } = {}) {
    this.calme = calme; this.saison = 1; this.nom = 'Clear'; this.v = plat(CALME); this.but = [...this.v]; this.de = null; this.k = 1; this.t = 100; this.ec = { t: -1, att: 12 }; this.groupe = new THREE.Group(); this.groupe.name = 'meteo'; scene.add(this.groupe);
    let g = 11; const al = () => (g = g*48271%2147483647)/2147483647, N = 11000, G = new Float32Array(4*N).map(al); this.tirage = al; this.max = N;
    const fait = (geo, vs, fs) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: { uT: u(0), uQte: u(0), uPx: u(1), uAmbHaut: U.uAmbHaut, uDirect: U.uDirect, uNuit: U.uNuit }, vertexShader: vs, fragmentShader: fs, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); m.frustumCulled = false; m.visible = false; m.renderOrder = 60; m.raycast = () => {}; this.groupe.add(m); return m; };
    const geo = new THREE.InstancedBufferGeometry(); geo.setAttribute('position', COINS); geo.setIndex(FACES); geo.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 4)); geo.instanceCount = N; this.geo = geo;
    this.pluie = fait(geo, PLUIE, ECLAT + `void main(){float a=vA*(1.-vU.x*vU.x)*(1.-vU.y*vU.y)*.46;if(a<.004)discard;gl_FragColor=vec4(cod(uAmbHaut*(1.+.5*uNuit)+uDirect*.22),a);}`);
    this.neige = fait(geo, NEIGE, ECLAT + `void main(){float a=vA*smoothstep(1.,.45,length(vU))*.9;if(a<.01)discard;gl_FragColor=vec4(cod(uAmbHaut*(.95+.5*uNuit)+uDirect*.25),a);}`);
    this.feuilles = fait(new THREE.InstancedBufferGeometry(), FEUILLES, ECLAT + `varying float vR;void main(){float e=abs(vU.y)-(1.-vU.x*vU.x)*.8;if(e>0.)discard;vec3 c=mix(vec3(.50,.17,.045),vec3(.62,.36,.07),vR);gl_FragColor=vec4(cod(c*(uAmbHaut*.8+uDirect*.55)),vA);}`); this.prete = false;
    this.objets = [this.pluie, this.neige, this.feuilles]; this.qualite(qualite);
  }
  liste(s) { return SAISONS[s]; }
  choisit(saison, nom, immediat = false) {
    if (!SAISONS[saison].includes(nom) && !FILM[saison].includes(nom)) nom = 'Clear'; this.saison = saison; this.nom = nom; this.but = plat(TEMPS[nom+saison] ?? TEMPS[nom]); this.de = [...this.v]; this.k = immediat || this.calme ? 1 : 0; if (this.k) this.v = [...this.but]; this.change = true; return nom;
  }
  get enCours() { return this.k < 1 || !!this.change; }
  lis(c) { let i = 0; for (const k of CLES) { const n = CALME[k].length ?? 0; if (k === c) return n ? this.v.slice(i, i+n) : this.v[i]; i += n || 1; } }
  get couvert() { return this.lis('couvert'); }
  // desired frames per second at rest: what falls must stay smooth
  get cadence() { return this.objets.some(o => o.visible) || this.ec.t >= 0 ? 30 : this.nom !== 'Clear' && this.lis('ombres') > .05 ? 20 : 0; }          // in fair weather, the shadows do not keep the page from going to rest
  qualite(q) { this.q = q; this.geo.instanceCount = [0, 6500, this.max][q]; }          // low: nothing falls, only the sky, the mist and the wet ground remain
  // from the terrain's trees (7 columns: x z y height radius type): the broadleaves near the castle
  plante(T) { const L = []; for (let i = 0; i < T.length/7; i++) { const t = Math.round(T[7*i+5]), x = T[7*i], z = T[7*i+1]; if (t !== 0 && t !== 3 && Math.hypot(x-.5, z+.1) < 1.3) L.push(7*i); } const n = L.length ? 320 : 0, G = new Float32Array(4*n), H = new Float32Array(n), al = this.tirage; for (let i = 0; i < n; i++) { const o = L[Math.floor(al()*L.length)], a = al()*6.283, r = T[o+4]*Math.sqrt(al())*.9, h = T[o+3]; G.set([T[o]+Math.cos(a)*r, T[o+2]+h*(.55+.35*al()), T[o+1]+Math.sin(a)*r, al()], 4*i); H[i] = G[4*i+1]-T[o+2]; }
    const g = this.feuilles.geometry; g.dispose(); g.setAttribute('position', COINS); g.setIndex(FACES); g.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 4)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 1)); g.instanceCount = n; this.prete = n > 0; }
  // after Ciel.applique(), which has just reset everything
  apres(ciel) {
    this.change = false; const fois = (x, m) => { x.value.x *= m[0]; x.value.y *= m[1]; x.value.z *= m[2]; }, c = this.lis('ciel'), a = this.lis('amb'), d = this.lis('direct'), jour = 1-.85*U.uNuit.value, ce = c.map(x => 1+(x-1)*jour), am = a.map(x => 1+(x-1)*jour);
    fois(U.uZenith, ce); fois(U.uHorizon, ce); fois(U.uLueur, ce); fois(U.uAmbHaut, am); fois(U.uAmbBas, am); fois(U.uDirect, d.map((x, i) => x*ce[i])); for (const [l, m] of [[ciel.lum.color, d], [ciel.hemi.color, am], [ciel.hemi.groundColor, am]]) { l.r *= m[0]; l.g *= m[1]; l.b *= m[2]; }
    { const n = U.uNuit.value; let k = this.lis('nappe')*n; const vers = (x, t, w) => { x.value.x += (t[0]-x.value.x)*w; x.value.y += (t[1]-x.value.y)*w; x.value.z += (t[2]-x.value.z)*w; }; U.uNappe.value = k; const s3 = this.lis('scene3'), s1 = this.lis('scene1'); U.uS3.value = Math.abs(s3-s1)*n; U.uScene.value = s3 > s1 ? 3 : 1; k = Math.max(k, .72*s3*n); if (k > 0) { vers(U.uZenith, [.0060, .0112, .0130], k); vers(U.uHorizon, [.0175, .0205, .0205], k); U.uEtoiles.value *= 1-k; ciel.hemi.color.r += (.080-ciel.hemi.color.r)*k; ciel.hemi.color.g += (.112-ciel.hemi.color.g)*k; ciel.hemi.color.b += (.150-ciel.hemi.color.b)*k; U.uAmbHaut.value.set(ciel.hemi.color.r, ciel.hemi.color.g, ciel.hemi.color.b); } }
    { const k = this.lis('clair')*liss(4, 18, ciel.el); U.uBrume.value *= LOIN*(1-.45*k); U.uAir.value = AIR*mel1(1, .55, LOINA)*(1-.2*k); }          // R102 : clear day, the far hills keep their colour ; dusk and night unchanged
    U.uBrume.value += this.lis('brume')*(LOINA ? .65 : 1); U.uMouille.value = this.lis('mouille'); U.uVent.value = this.lis('vent'); U.uOmbreN.value = this.lis('ombres')*liss(-1, 8, ciel.el); U.uPluie.value = this.lis('pluie'); U.uNuages.value = this.lis('nuages'); U.uArc.value = this.lis('arc')*liss(0, 5, ciel.el)*(1-liss(36, 42, ciel.el));
  }
  maj(dt, cam, hauteur = 900) {
    if (this.k < 1) { this.k = Math.min(1, this.k+Math.min(dt, .1)/DUREE); const k = this.k*this.k*(3-2*this.k); this.v = this.but.map((b, i) => this.de[i]+(b-this.de[i])*k); this.change = true; }
    if (!this.calme) { this.t = (this.t+dt)%5000; U.uDerive.value += dt*.0006*this.lis('allure'); } const tombe = this.q > 0 && !this.calme;
    for (const [o, k] of [[this.pluie, 'pluie'], [this.neige, 'flocons'], [this.feuilles, 'feuilles']]) { const q = tombe ? this.lis(k) : 0, x = o.material.uniforms; o.visible = q > .01 && (o !== this.feuilles || this.prete); x.uQte.value = q; x.uT.value = this.t; x.uPx.value = Math.max(1, 900/hauteur); }
    this.eclair(dt, cam);
  }
  // distant glow behind the hills: rises in a quarter of a second, fades in two seconds; 22 to 40 s between two, never if the visitor asks for fewer animations
  eclair(dt, cam) { const e = this.ec, E = U.uEclair.value; if (this.calme || this.lis('eclairs') < .9) { e.t = -1; e.att = 8+6*Math.random(); E.w = 0; return; } if (e.t < 0) { e.att -= dt; if (e.att > 0) return; e.t = 0; const d = cam.getWorldDirection(new THREE.Vector3()), a = Math.atan2(d.x, d.z)+(Math.random()-.5)*.9; E.set(Math.sin(a), .10, Math.cos(a), 0); } e.t += dt; E.w = liss(0, .25, e.t)*(1-liss(.3, 2.2, e.t))*.9; if (e.t > 2.2) { e.t = -1; e.att = 22+18*Math.random(); E.w = 0; } }
  libere() { this.groupe.removeFromParent(); for (const o of this.objets) { o.geometry.dispose(); o.material.dispose(); } }
}
