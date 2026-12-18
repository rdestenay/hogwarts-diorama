// Météo : trois temps par saison, aucun appel extérieur. Le module glisse d'un jeu de réglages à l'autre, retouche les valeurs communes (ciel, brume, lumières) juste après Ciel.applique(), et dessine pluie, neige et feuilles.
//   const meteo = new Meteo(scene, { qualite, calme });  meteo.liste(3) -> ['Clear', 'Snowfall', 'Overcast'] ; meteo.choisit(saison, nom, immediat) ; nom absent ou inconnu : 'Clear'
//   ciel.applique({ ...A, couvert: A.couvert+meteo.couvert }); meteo.apres(ciel);     // chaque fois que l'ambiance est recalculée, et tant que meteo.enCours
//   meteo.maj(dt, cam, hauteurPx)                                                    // à chaque image ; hauteurPx : hauteur de la cible de rendu
// Pluie et flocons sont fixes dans le monde : la caméra passe au milieu d'eux, elle n'en emporte aucun. Rien n'est dessiné à moins de 12 m d'elle, et aucun flocon ne dépasse 3 pixels (sur 900).
import { THREE, U, COD, va, liss } from './commun.js';
const u = v => ({ value: v });
// uMouille : surfaces mouillées ; uOmbreN : force des ombres de nuages ; uVent : 0 calme, 1 venteux ; uDerive : avancée des nuages (remplace uTemps*.0006) ; uEclair : direction, force ; uArc : arc-en-ciel ; uPluie : ronds sur le lac ; uNuages : nuages en plus
Object.assign(U, { uMouille: u(0), uOmbreN: u(0), uVent: u(0), uDerive: u(.012), uPluie: u(0), uArc: u(0), uNuages: u(0), uEclair: u(new THREE.Vector4(0, .1, 1, 0)) });
// ciel, amb, direct : multiplicateurs de couleur ; couvert, brume : s'ajoutent aux valeurs du moment ; allure : vitesse des nuages
const CALME = { couvert: 0, brume: 0, ciel: [1, 1, 1], amb: [1, 1, 1], direct: [1, 1, 1], mouille: 0, vent: 0, allure: 1, ombres: 0, pluie: 0, flocons: 0, feuilles: 0, eclairs: 0, arc: 0, nuages: 0 };
const TEMPS = {
  Showers: { couvert: .36, nuages: .05, brume: .05, ciel: [.80, .85, .91], amb: [.90, .94, 1], direct: [1.2, 1.15, 1.05], mouille: .75, vent: .15, allure: 1.6, ombres: .5, pluie: .6, arc: 1 },
  Cloudy: { couvert: .22, nuages: .10, direct: [1.1, 1.07, 1.02], allure: 2.2, ombres: .85, vent: .1 },
  Thunderstorm: { couvert: .72, nuages: .04, brume: .07, ciel: [.20, .25, .33], amb: [.50, .58, .72], direct: [1.2, 1.1, .92], mouille: 1, vent: .55, allure: 3, ombres: .35, pluie: 1, eclairs: 1 },
  Rain: { couvert: .62, brume: .10, ciel: [.74, .77, .82], amb: [.86, .91, 1], direct: [.95, .98, 1.05], mouille: .95, vent: .3, allure: 1.4, ombres: .25, pluie: .75, feuilles: .5 },
  Windy: { couvert: .14, nuages: .08, ciel: [.95, .97, 1], direct: [1.1, 1.06, 1], vent: 1, allure: 6, ombres: .75, feuilles: 1 },
  Snowfall: { couvert: .16, brume: .10, ciel: [.93, .96, 1], amb: [.95, .98, 1.02], allure: .8, flocons: 1 },
  Overcast: { couvert: .36, brume: .03, ciel: [.58, .69, .85], amb: [.68, .79, 1], direct: [.86, .96, 1.12], allure: .8 } };
const SAISONS = [['Clear', 'Showers', 'Cloudy'], ['Clear', 'Cloudy', 'Thunderstorm'], ['Clear', 'Rain', 'Windy'], ['Clear', 'Snowfall', 'Overcast']];
const CLES = Object.keys(CALME), plat = m => CLES.flatMap(k => m[k] ?? CALME[k]), DUREE = 2.5;
// le vent souffle dans le sens où vont les nuages
const VENT = 'const vec2 VT=vec2(-.894,-.447);', COINS = new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3), FACES = new THREE.BufferAttribute(new Uint16Array([0, 1, 2, 0, 2, 3]), 1);
// deux mailles de grains : serrée autour de la caméra (150 m), large pour tout le site (880 m). fract() replie le réseau sans jamais déplacer un grain à l'écran.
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
// feuilles : chacune part du houppier d'un vrai feuillu, descend en se balançant sous le vent, s'efface au sol. aG : départ et hasard ; aH : hauteur de chute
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
    if (!SAISONS[saison].includes(nom)) nom = 'Clear'; this.saison = saison; this.nom = nom; this.but = plat(nom === 'Clear' ? CALME : TEMPS[nom]); this.de = [...this.v]; this.k = immediat || this.calme ? 1 : 0; if (this.k) this.v = [...this.but]; this.change = true; return nom;
  }
  get enCours() { return this.k < 1 || !!this.change; }
  lis(c) { let i = 0; for (const k of CLES) { const n = CALME[k].length ?? 0; if (k === c) return n ? this.v.slice(i, i+n) : this.v[i]; i += n || 1; } }
  get couvert() { return this.lis('couvert'); }
  // images par seconde souhaitées au repos : ce qui tombe doit rester fluide
  get cadence() { return this.objets.some(o => o.visible) || this.ec.t >= 0 ? 30 : this.lis('ombres') > .05 ? 20 : 0; }
  qualite(q) { this.q = q; this.geo.instanceCount = [0, 6500, this.max][q]; }          // basse : rien ne tombe, il reste le ciel, la brume et les sols mouillés
  // à partir des arbres du terrain (7 colonnes : x z y hauteur rayon type) : les feuillus proches du château
  plante(T) { const L = []; for (let i = 0; i < T.length/7; i++) { const t = Math.round(T[7*i+5]), x = T[7*i], z = T[7*i+1]; if (t !== 0 && t !== 3 && Math.hypot(x-.5, z+.1) < 1.3) L.push(7*i); } const n = L.length ? 320 : 0, G = new Float32Array(4*n), H = new Float32Array(n), al = this.tirage; for (let i = 0; i < n; i++) { const o = L[Math.floor(al()*L.length)], a = al()*6.283, r = T[o+4]*Math.sqrt(al())*.9, h = T[o+3]; G.set([T[o]+Math.cos(a)*r, T[o+2]+h*(.55+.35*al()), T[o+1]+Math.sin(a)*r, al()], 4*i); H[i] = G[4*i+1]-T[o+2]; }
    const g = this.feuilles.geometry; g.dispose(); g.setAttribute('position', COINS); g.setIndex(FACES); g.setAttribute('aG', new THREE.InstancedBufferAttribute(G, 4)); g.setAttribute('aH', new THREE.InstancedBufferAttribute(H, 1)); g.instanceCount = n; this.prete = n > 0; }
  // après Ciel.applique(), qui vient de tout remettre à neuf
  apres(ciel) {
    this.change = false; const fois = (x, m) => { x.value.x *= m[0]; x.value.y *= m[1]; x.value.z *= m[2]; }, c = this.lis('ciel'), a = this.lis('amb'), d = this.lis('direct'), jour = 1-.85*U.uNuit.value, ce = c.map(x => 1+(x-1)*jour), am = a.map(x => 1+(x-1)*jour);
    fois(U.uZenith, ce); fois(U.uHorizon, ce); fois(U.uLueur, ce); fois(U.uAmbHaut, am); fois(U.uAmbBas, am); fois(U.uDirect, d.map((x, i) => x*ce[i])); for (const [l, m] of [[ciel.lum.color, d], [ciel.hemi.color, am], [ciel.hemi.groundColor, am]]) { l.r *= m[0]; l.g *= m[1]; l.b *= m[2]; }
    U.uBrume.value += this.lis('brume'); U.uMouille.value = this.lis('mouille'); U.uVent.value = this.lis('vent'); U.uOmbreN.value = this.lis('ombres')*liss(-1, 8, ciel.el); U.uPluie.value = this.lis('pluie'); U.uNuages.value = this.lis('nuages'); U.uArc.value = this.lis('arc')*liss(0, 5, ciel.el)*(1-liss(36, 42, ciel.el));
  }
  maj(dt, cam, hauteur = 900) {
    if (this.k < 1) { this.k = Math.min(1, this.k+Math.min(dt, .1)/DUREE); const k = this.k*this.k*(3-2*this.k); this.v = this.but.map((b, i) => this.de[i]+(b-this.de[i])*k); this.change = true; }
    if (!this.calme) { this.t = (this.t+dt)%5000; U.uDerive.value += dt*.0006*this.lis('allure'); } const tombe = this.q > 0 && !this.calme;
    for (const [o, k] of [[this.pluie, 'pluie'], [this.neige, 'flocons'], [this.feuilles, 'feuilles']]) { const q = tombe ? this.lis(k) : 0, x = o.material.uniforms; o.visible = q > .01 && (o !== this.feuilles || this.prete); x.uQte.value = q; x.uT.value = this.t; x.uPx.value = Math.max(1, 900/hauteur); }
    this.eclair(dt, cam);
  }
  // lueur lointaine derrière les collines : monte en un quart de seconde, retombe en deux secondes ; 22 à 40 s entre deux, jamais si le visiteur demande moins d'animations
  eclair(dt, cam) { const e = this.ec, E = U.uEclair.value; if (this.calme || this.lis('eclairs') < .9) { e.t = -1; e.att = 8+6*Math.random(); E.w = 0; return; } if (e.t < 0) { e.att -= dt; if (e.att > 0) return; e.t = 0; const d = cam.getWorldDirection(new THREE.Vector3()), a = Math.atan2(d.x, d.z)+(Math.random()-.5)*.9; E.set(Math.sin(a), .10, Math.cos(a), 0); } e.t += dt; E.w = liss(0, .25, e.t)*(1-liss(.3, 2.2, e.t))*.9; if (e.t > 2.2) { e.t = -1; e.att = 22+18*Math.random(); E.w = 0; } }
  libere() { this.groupe.removeFromParent(); for (const o of this.objets) { o.geometry.dispose(); o.material.dispose(); } }
}
