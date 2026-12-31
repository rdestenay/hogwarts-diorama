// Sky, celestial bodies, lights: everything follows from the time and the season.
import { THREE, U, COD, BRUIT, CIEL, CIBLE, va, liss, mel } from './common.js';
import { Nuages } from './clouds.js';
const PAL = [ // sun height (°): zenith, horizon, ambient high, ambient low, direct light
 [-16, [.0006,.0062,.0150], [.0024,.0205,.0385], [.036,.050,.072], [.012,.013,.015], [0,0,0]],
 [-9,  [.001,.014,.042], [.012,.056,.112], [.016,.056,.112], [.012,.018,.030], [0,0,0]],
 [-3.5,[.04,.08,.21], [.52,.29,.22], [.19,.22,.37], [.08,.072,.075], [0,0,0]],
 [1,   [.10,.18,.40], [.98,.55,.30], [.36,.37,.56], [.17,.135,.115], [1.5,.55,.18]],
 [8,   [.15,.28,.58], [.95,.72,.50], [.56,.59,.81], [.35,.29,.25], [3.0,1.80,.92]],
 [22,  [.20,.36,.64], [.70,.78,.87], [.60,.68,.86], [.37,.33,.28], [3.40,2.97,2.45]],
 [60,  [.18,.36,.66], [.60,.75,.91], [.58,.67,.87], [.36,.32,.26], [3.75,3.20,2.50]]];
const NUITG = +(new URLSearchParams(location.search).get('nuit') ?? 1.7);          // user, 31/12 : the ordinary night was a little too dark ; sky light and moon times this, the lamps unchanged. 1 = before ; the shots of the series keep their own light
const CHAUD = +(new URLSearchParams(location.search).get('chaud') ?? 1.15);          // user, 30/12 : the castle looked cold on a clear day ; warm stone, a less blue sky light, a slightly golden sun. 0 at night and under cloud, half in the snow
const palette = e => { let i = 0; while (i < PAL.length-2 && e > PAL[i+1][0]) i++; const a = PAL[i], b = PAL[i+1], t = va((e-a[0])/(b[0]-a[0]), 0, 1); return [1,2,3,4,5].map(k => a[k].map((x, j) => mel(x, b[k][j], t))); };
const DECL = [8, 17, -2, -13], COUV = [.18, .08, .26, .30];          // spring, summer, autumn, winter: low, soft sun, veiled sky but not overcast
export const direction = (t, d) => { const r = Math.PI/180, p = 50*r, H = (t-12.8)*15*r, c = Math.cos(d*r), s = Math.sin(d*r); return new THREE.Vector3(-c*Math.sin(H), Math.sin(p)*s+Math.cos(p)*c*Math.cos(H), -(Math.cos(p)*s-Math.sin(p)*c*Math.cos(H))).normalize(); };
// ---------- clock time <-> model time (the one used to set the light of the film views): only sunrise and sunset link them
export const JOUR = [[5.4, 20.8], [4.5, 22], [7.4, 17.6], [8.75, 15.67]];          // Scotland, by season: sunrise, sunset
const modele = sa => { const d = DECL.reduce((s, x, i) => s+x*sa[i], 0)*Math.PI/180, H = Math.acos(-Math.tan(50*Math.PI/180)*Math.tan(d))*12/Math.PI; return [12.8-H, 12.8+H]; };
const relie = (h, [a, b], [c, d]) => { h = (h%24+24)%24; return h >= a && h <= b ? c+(h-a)/(b-a)*(d-c) : (d+((h-b+24)%24)/(24-b+a)*(24-d+c))%24; };
export const versModele = (h, jour, sa) => relie(h, jour, modele(sa)), versHorloge = (h, jour, sa) => relie(h, modele(sa), jour);
// weather season (winter from December 1) and the day's sun path (latitude and longitude of the Highlands, British summer time)
export function present(d) {
  const an = d.getFullYear(), m = d.getMonth(), saison = m === 11 || m < 2 ? 3 : m < 5 ? 0 : m < 8 ? 1 : 2, n = Math.round((Date.UTC(an, d.getMonth(), d.getDate())-Date.UTC(an, 0, 1))/864e5), r = Math.PI/180, dec = -23.44*Math.cos(2*Math.PI*(n+10)/365.25)*r, b = 2*Math.PI*(n-80)/365.25, eq = (9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b))/60;
  const dim = m => { const x = new Date(Date.UTC(an, m, 31)); return x.getUTCDate()-x.getUTCDay(); }, q = (d.getMonth()+1)*100+d.getDate(), ete = q >= 300+dim(2) && q < 1000+dim(9) ? 1 : 0, midi = 12+5/15-eq+ete, H = Math.acos(va((Math.sin(-.83*r)-Math.sin(57*r)*Math.sin(dec))/(Math.cos(57*r)*Math.cos(dec)), -1, 1))*12/Math.PI;
  return { heure: d.getHours()+d.getMinutes()/60+d.getSeconds()/3600, saison, jour: [midi-H, midi+H] };
}
// ---------- four moments per season (dawn, day, dusk, night): clock time, and light composed for the opening view
export const MOMENTS = [[6.2, 11, 20.5, 23], [5.4, 11.5, 21.6, 23.9], [8.1, 12, 17.3, 21], [9.3, 12, 15.4, 20]];
// sun azimuth (° ; the opening camera is at -55), sun height (shadow length), height that gives the colours. Between two moments, it glides from one to the other.
const PLATEAU = [[[28, 11, 6], [4, 33, 34], [-124, 9, .8], [-60, -18, -16]], [[30, 11, 6.5], [8, 40, 46], [-126, 9, 1.2], [-60, -18, -16]], [[26, 11, 5], [0, 27, 24], [-122, 9, .6], [-60, -18, -16]], [[24, 10, 4.5], [-4, 22, 19], [-120, 8, .4], [-60, -18, -16]]], LUNE = [-112, 30];
// cool dawn and golden dusk each have their own palette (zenith, horizon, ambient top, ambient bottom, direct), per season: blue shadows, warm sun
const AUBE = [[1.0, .80, .74], [1.04, .86, .64], [.97, .83, .68], [.90, .79, .85]].map((h, i) => [[.15, .29, .60], h, [.57, .67, 1.00], [.37, .32, .31], [[4.1, 2.75, 1.75], [4.4, 2.9, 1.5], [4.1, 2.55, 1.35], [3.4, 2.35, 1.75]][i]]);
const SOIR = [[.98, .60, .46], [1.0, .62, .32], [.98, .50, .26], [.80, .52, .56]].map((h, i) => [[.10, .17, .42], h, [.50, .455, .63], [.275, .195, .165], [[3.9, 1.75, .78], [4.4, 1.95, .66], [4.1, 1.6, .54], [2.9, 1.35, .78]][i]]);
const teinte = (P, T, w, k) => k < .001 ? P : P.map((c, i) => c.map((x, j) => mel(x, T.reduce((a, t, n) => a+t[i][j]*w[n], 0), k)));
const vers = ([az, el]) => { const a = az*Math.PI/180, e = el*Math.PI/180; return new THREE.Vector3(Math.sin(a)*Math.cos(e), Math.sin(e), Math.cos(a)*Math.cos(e)); };
function plateau(h, w) { const r = [0, 0, 0, 0, 0]; w.forEach((p, s) => { if (!p) return; const H = MOMENTS[s]; let i = 3; for (let k = 0; k < 4; k++) if ((h%24+24)%24 >= H[k]) i = k; if ((h%24+24)%24 < H[0]) i = 3; const j = (i+1)%4, d = (H[j]-H[i]+24)%24, t = liss(0, 1, ((h-H[i])%24+24)%24/d); for (let k = 0; k < 3; k++) r[k] += p*mel(PLATEAU[s][i][k], PLATEAU[s][j][k], t); if (i === 0) r[3] += p*(1-t); if (j === 0) r[3] += p*t; if (i === 2) r[4] += p*(1-t); if (j === 2) r[4] += p*t; }); return r; }
export class Ciel {
  constructor(scene) {
    this.lum = new THREE.DirectionalLight(0xffffff, 1); this.lum.castShadow = true; const s = this.lum.shadow; s.mapSize.set(4096, 4096); Object.assign(s.camera, { left: -1.02, right: 1.02, top: 1.02, bottom: -1.02, near: .2, far: 5.8 }); s.bias = -.0003; s.normalBias = .0010; /* the round towers took hatched shadows with less (user, 22/12) */ s.radius = 1.6;
    this.lum.target.position.copy(CIBLE); this.hemi = new THREE.HemisphereLight(0xffffff, 0xffffff, Math.PI); scene.add(this.lum, this.lum.target, this.hemi); this.dir0 = new THREE.Vector3();
    const m = new THREE.ShaderMaterial({ uniforms: U, depthWrite: false, side: THREE.BackSide, toneMapped: false,
      vertexShader: `varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 vD;uniform float uEtoiles;uniform vec3 uLune;` + BRUIT + CIEL + `
void main(){vec3 d=normalize(vD);vec3 c=cielBas(d);float y=max(d.y,0.);
 // night cloud banks, long and ragged, darker than the sky (film camera 1)
 float nu=0.;if(uProf>.001&&d.y>-.02){vec3 q=vec3(d.x*2.6,d.y*8.5,d.z*2.6)+vec3(uDerive*3.,0.,uDerive*1.5);float n=bruit(q)*.52+bruit(q*2.3+5.)*.27+bruit(q*5.1+9.)*.14+bruit(q*11.+2.)*.07;nu=smoothstep(.47-.18*uCouvert,.66-.12*uCouvert,n)*smoothstep(-.02,.05,d.y)*uProf*(1.-uNappe*.6);c*=1.-.34*nu;}
 if(uEtoiles>.001&&d.y>-.02){float r=uTemps*.0015;vec3 e=vec3(d.x*cos(r)-d.z*sin(r),d.y,d.x*sin(r)+d.z*cos(r));vec3 q=e*190.,i=floor(q);float h=h3(i+57.);
  if(h>.9925){vec3 o=vec3(h3(i+11.),h3(i+23.),h3(i+37.))*.5+.25;float a=length(q-i-o),m=pow(h3(i+71.),5.);c+=uEtoiles*smoothstep(.02,.16,d.y)*(.22+1.5*m)*smoothstep(.22+.09*m,.0,a)*(1.-nu)*mix(vec3(.7,.82,1.),vec3(1.,.86,.7),h3(i+91.))*(.8+.2*sin(uTemps*2.+h*900.));}
  float vl=exp(-pow(dot(e,normalize(vec3(.5,.35,.79)))*3.6,2.));c+=uEtoiles*vl*vec3(.011,.014,.022)*(.3+1.4*bruit(e*7.)*bruit(e*19.+3.))*smoothstep(0.,.3,d.y);}
 float ml=dot(d,uLune);if(uEtoiles>.001&&ml>.6){float r=.0135,a=acos(min(ml,1.));vec3 u=normalize(cross(uLune,vec3(0,1,0))),v=cross(u,uLune);vec2 p=vec2(dot(d,u),dot(d,v))/r;float k=smoothstep(1.,.93,length(p));
  float t=.72+.5*(bruit2(p*2.3+4.)-.5)+.25*(bruit2(p*6.)-.5);c=mix(c,vec3(1.25,1.2,1.05)*t*1.5,k*uEtoiles);c+=uEtoiles*vec3(.10,.13,.18)*(exp(-a*26.)+.35*exp(-a*7.))*smoothstep(.6,.85,ml);}
 float so=dot(d,uSoleil);c+=uLueur*smoothstep(.99989,.99995,so)*26.*(1.-uCouvert)*smoothstep(-.015,.01,d.y);
 if(uArc>0.&&d.y>0.){float a=(acos(clamp(dot(d,-uSoleil),-1.,1.))*57.2958-40.2)/2.4;if(a>0.&&a<1.)c+=uArc*.075*sin(a*3.1416)*clamp(vec3(a*2.2-.7,1.3-abs(a-.5)*3.6,1.5-a*2.2),0.,1.)*smoothstep(.0,.10,d.y)*smoothstep(.75,.25,d.y);}
 if(uEclair.w>0.){float e=max(dot(normalize(vec3(d.x,d.y*1.5,d.z)),normalize(uEclair.xyz)),0.);c+=uEclair.w*(pow(e,26.)*.8+pow(e,7.)*.2)*(c*1.5+vec3(.09,.11,.16));}
 c+=(h2(gl_FragCoord.xy+fract(uTemps))-.5)*.0016;gl_FragColor=vec4(cod(c),1.);}` });
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); this.dome.frustumCulled = false; this.dome.renderOrder = 40; scene.add(this.dome); this.nuages = new Nuages(scene);
  }
  // e: { heure, saison:[4 weights], neige, brume (multiplier) }. Returns true if the shadow must be recomputed.
  applique(e) {
    // film = 1: real course of the sun, the one used to tune the film views; 0: composed light
    U.uFilm.value = e.film ?? 0; const film = e.film ?? 0, pl = plateau(e.heure, e.saison); if (e.jour) e = { ...e, heure: versModele(e.heure, e.jour, e.saison) };
    const p = (T) => T.reduce((s, x, i) => s+x*e.saison[i], 0), dec = p(DECL), S0 = direction(e.heure, dec), el = mel(pl[2], Math.asin(S0.y)*180/Math.PI, film), S1 = vers(pl).lerp(S0, film).normalize(), S = e.astreK > 0 ? S1.lerp(vers(e.astre), e.astreK).normalize() : S1 /* sun of one shot, read on its shadows : direction only, the colours stay those of the hour */, cv = U.uCouvert.value = va(p(COUV)+(e.couvert ?? 0), 0, 1), jour = liss(-7, 14, el), [ze, ho, ah, ab, di] = teinte(teinte(palette(el), AUBE, e.saison, pl[3]*(1-film)), SOIR, e.saison, pl[4]*(1-film)), gris = (a, b, t) => a.map((x, i) => mel(x, b[i], t));
    const g = k => k.map(x => x*mel(.03, 1, jour)), nb = liss(.15, .95, cv), ton = c => { const m = (c[0]+c[1]+c[2])/3; return c.map(x => mel(1, x/Math.max(m, 1e-4), .4)); }; let z = gris(ze, g([.60,.69,.77]).map((x, i) => x*ton(ze)[i]), nb), h = gris(ho, g([.76,.82,.86]).map((x, i) => x*ton(ho)[i]), nb), H = gris(ah, g([1.0,1.09,1.18]), nb*jour), B = gris(ab, g([.55,.585,.63]), nb*jour), D = di.map(x => x*(1-.88*nb)); B = gris(B, [.50,.53,.60], .85*e.neige*jour); { const kd = e.direct ?? 1, ka = e.ambiante ?? 1; D = D.map(x => x*kd); H = H.map(x => x*ka); B = B.map(x => x*ka); }          // weather: e.couvert (added to the season), e.brume, e.direct, e.ambiante (multipliers)
    const kc = U.uChaud.value = Math.max(CHAUD*(1-film), e.chaud ?? 0) /* the film shots keep their own light, already warm, unless their weather asks for warmth (e.chaud : Dore, 1:24) */*liss(2, 14, el)*(1-nb)*(1-.5*e.neige); if (kc) { const t = (c, m) => c.map((x, i) => x*(1+kc*(m[i]-1))); D = t(D, [1.03, 1, .92]); H = t(H, [1.07, 1, .88]); B = t(B, [1.05, 1, .92]); }
    const nuit = 1-liss(-7, 5, el), L = direction((e.heure+12.8+9.2)%24, 12); if (L.y < .25) { L.y = .25; L.normalize(); } L.lerp(vers(LUNE), 1-film).normalize(); const lune = liss(-4, -10, el); let A = S;
    if (el < -3.5) { A = L; D = [.052, .066, .088].map(x => x*lune*(1-.5*nb)*(1-.3*e.neige)); H = H.map(x => x*(1-.3*e.neige*lune)); const kn = 1+(NUITG-1)*lune*(1-film)*(1-.6*e.neige), f = (T, k) => T.map(x => x*k); H = f(H, kn); B = f(B, kn); D = f(D, kn); z = f(z, 1+.35*(kn-1)); h = f(h, 1+.35*(kn-1)); }
    const cs = e.cielK > .001 && e.cielFilm, ck = cs ? e.cielK : 0; if (cs) { const x = (a, b) => a.map((q, i) => mel(q, b[i], ck)); z = x(z, cs.zenith); h = x(h, cs.horizon); H = x(H, cs.haut); B = x(B, cs.bas); D = x(D, cs.lune); }          // sky and light of one night shot of the film, measured on its picture (CIELN in cameras.js) : the ordinary night does not go through here
    const v = (u, a) => u.value.set(...a); v(U.uZenith, z); v(U.uHorizon, h); v(U.uAmbHaut, H); v(U.uAmbBas, B); v(U.uDirect, D); U.uSoleil.value.copy(S); U.uLune.value.copy(L); U.uAstre.value.copy(A); const lu = liss(-9, 0, el)*(1-.75*liss(6, 35, el)); v(U.uLueur, [1.15*lu, .52*lu, .20*lu]); if (cs) { U.uSoleil.value.lerp(vers(cs.vers), ck).normalize(); v(U.uLueur, cs.lueur.map(x => x*ck)); } U.uArbreF.value = mel(1, cs?.arbres ?? 1, ck); U.uLacF.value = mel(1, cs?.eau ?? 1, ck);          /* last light of the sky behind the castle : a glow around a point under the horizon, no disc */
    U.uNuit.value = nuit; U.uSoir.value = pl[4]*(1-film); U.uProf.value = liss(-5, -13, el); U.uEtoiles.value = liss(-5, -13, el)*(1-.85*nb)*(1-ck*(1-(cs?.etoiles ?? 1))); U.uNeige.value = e.neige; U.uSaison.value.set(...e.saison); U.uFeuilles.value = va(1-e.saison[3]*1.15, 0, 1); const b = e.brume ?? 1;
    U.uBrume.value = (.42+.06*liss(14, 2, el)-.08*nuit+.35*nb)*b; U.uVallee.value = 0; this.nuages.regle(cv+(U.uNuages?.value ?? 0)-.5*ck, nuit);          /* no small round clouds in these shots : the film has long dark banks only */
    this.lum.color.setRGB(...D, THREE.LinearSRGBColorSpace); this.lum.intensity = Math.PI; this.hemi.color.setRGB(...H, THREE.LinearSRGBColorSpace); this.hemi.groundColor.setRGB(...B, THREE.LinearSRGBColorSpace);
    const basse = A.clone(); if (basse.y < .03) { basse.y = .03; basse.normalize(); } this.lum.position.copy(CIBLE).addScaledVector(basse, 3); this.nuit = nuit; this.el = el;
    if (basse.angleTo(this.dir0) > .0015) { this.dir0.copy(basse); const c = this.lum.shadow.camera, h = 1.05*basse.y+.34*Math.sqrt(1-basse.y**2); c.top = h; c.bottom = -h; c.updateProjectionMatrix(); return true; }          // adjusted shadow map: low sun, so a narrow field and edges twice as fine
    return false;
  }
}
