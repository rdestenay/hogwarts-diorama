// Choreography of the flying lesson (camera 5), pure computation without three.js: positions and poses sampled over a loop. Check: cours_de_vol/controle_lecon.js
// Local frame of the garden, in metres: x east, y up, z south; origin = north-west corner of the lawn (OR in zones/cours_de_vol.py).
export const DUREE = 168, N = 1008, OR = [0.444591, -0.450268, 0.469345], SOL = .085, PENTE = [0.0328, -0.00384];          // vie/lecon_neuf.py : PENTE = tilt of the lawn (x, z)
export const PLACES = [[27.87, 38.95], [30.18, 37.58], [31.97, 36.04], [33.41, 33.73], [34.45, 31.55], [34.86, 28.81], [34.55, 25.93], [33.79, 23.88], [32.74, 21.85], [31.27, 19.55], [29.48, 18.28], [27.1, 17.25], [22.36, 16.99], [20.01, 17.66], [17.99, 18.81], [16.27, 20.04], [14.53, 22.37], [13.89, 24.53], [13.47, 26.96], [13.55, 29.46], [14.03, 31.93], [15.23, 34.65], [16.65, 36.26], [18.96, 37.69], [20.96, 38.95], [23.37, 39.07], [25.47, 39.02]];
export const E = PLACES.length, PROF = E, TOUS = E+1;
const CX = PLACES.reduce((s, p) => s+p[0], 0)/E, CZ = PLACES.reduce((s, p) => s+p[1], 0)/E, PI = Math.PI; export const CENTRE = [CX, CZ];
const li = (a, b, x) => { x = Math.min(1, Math.max(0, (x-a)/(b-a))); return x*x*(3-2*x); }, mx = (a, b, t) => a+(b-a)*t, m3 = (a, b, t) => a.map((v, i) => mx(v, b[i], t)), al = (i, k) => { const s = Math.sin(i*127.1+k*311.7)*43758.5453; return s-Math.floor(s); };
const uni = v => { const l = Math.hypot(...v); return v.map(x => x/l); };
// two laps of the lawn: smoothed trapezoidal speed, the same for everyone, so the gaps are kept
const V0 = 61, V1 = 135, R = .16; const tours = t => { const u = Math.min(1, Math.max(0, (t-V0)/(V1-V0))), q = x => { x /= R; return R*(x*x*x-x*x*x*x/2); }, s = u < R ? q(u) : u > 1-R ? 1-R-q(1-u) : u-R/2; return 4*PI*s/(1-R); };
export const ECART = 14;          // the student who sets off crooked: he drifts towards the centre, the teacher catches up and escorts him back
export const ASSISE = 1.18, taille = i => i === PROF ? 1.72/1.55 : (1.50+.2*al(i, 20))/1.55;
const MAIN = [-.413, .936, .268], SELLE = .765, PRISE = 1.45, POSE = 1.2;          // right hand extended; height of the broom between the legs; distances from the tip of the brush: seat (ASSISE), hand (PRISE), student when the broom is on the ground (POSE)
export function essais(i) { const h = al(i, 1), n = h < .35 ? 0 : h < .72 ? 1 : h < .9 ? 2 : 3; return { n, reussi: 20.8+al(i, 2)*1.2+n*2.9 }; }
export function eleve(i, t) {          // -> { p, monte, dir (gaze angle), roulis, bras, marche, b (broom tail), bd (broom direction) }
  const [x0, z0] = PLACES[i], a0 = Math.atan2(x0-CX, z0-CZ), r0 = Math.hypot(x0-CX, z0-CZ), g = al(i, 3), h = al(i, 4), tv = 52+3.5*g, tl = 141.5+3*h, tm = 38+2.5*g, td = tl+1.6+1.5*g, vol = li(tv, tv+1, t)*(1-li(tl-.6, tl, t));
  const pl = li(56.5, 63, t)*(1-li(133, 140, t)), tw = li(56.5, 61.5, t)*(1-li(135, 140.5, t)), mal = .5+.8*al(i, 5), w = (k, p) => Math.sin(2*PI*k*t/DUREE+p*6.283);
  let r = r0+pl*((i === E-1 ? .35 : i%2 ? 2.3 : -1.7)+(11-r0)*.8+.22*w(17+i%5, h)), a = a0+tours(t)+vol*.022*w(13+i%4, g), y = (.75+.5*h+(i === E-1 ? .9 : i%2 ? .45 : 0))*(li(tv+1.8, tv+6.5, t)*(1-li(tl-5.5, tl, t)))+.30*li(tv, tv+.8, t)*(1-li(tv+1, tv+1.9, t))+vol*(.07*w(31+i%7, g)*mal+.05*w(47+i%9, h))+vol*.1;
  let roul = vol*mal*(.07*w(41+i%6, h)+.05*w(67+i%5, g))-.06*pl, lacet = vol*mal*.07*w(23+i%7, g);
  if (i === ECART) { const k = li(69, 78, t)*(1-li(91, 101, t)), k2 = li(67, 70, t)*(1-li(84, 88, t)); r = mx(r, 4.3, k)+k2*.35*w(61, .2); y += 1.0*k2*li(68, 73, t)*(1-li(79, 86, t))+k2*.14*w(89, .4); roul += k2*.28*w(73, .1); lacet += k2*.34*w(53, .6); }
  const d = [Math.sin(a), 0, Math.cos(a)], p = [CX+d[0]*r, SOL+Math.max(0, y), CZ+d[2]*r], dir = a+PI-PI/2*tw+lacet, { n, reussi } = essais(i), ta = taille(i), monte = .28*li(tm+.4, tm+1.7, t)*(1-li(td, td+1.1, t))+.72*li(tv-.5, tv+1, t)*(1-li(tl-.3, tl+.9, t));
  const lache = td+3.1, bras = Math.max(li(17.4+1.3*h, 18.3+1.3*h, t)*(1-li(tm, tm+1.2, t)), li(td+.2, td+1.3, t)*(1-li(lache, lache+1, t)));
  // broom: on the ground, in the hand, between the legs
  const f = [Math.sin(dir), 0, Math.cos(dir)], x = [f[2], 0, -f[0]], d0 = [Math.sin(a0), 0, Math.cos(a0)], t0 = [d0[2], 0, -d0[0]], jit = (al(i, 6)-.5)*.3, sol = { b: [x0+t0[0]*.55+d0[0]*POSE, SOL+.085, z0+t0[2]*.55+d0[2]*POSE], d: uni([-d0[0]+t0[0]*jit, 0, -d0[2]+t0[2]*jit]) };
  const mn = { d: uni([f[0], .03, f[2]]) }; mn.b = [0, 1, 2].map(c => p[c]+(x[c]*MAIN[0]+(c === 1 ? MAIN[1] : 0)+f[c]*MAIN[2])*ta-mn.d[c]*PRISE);
  const tang = vol*(.05*w(37+i%5, h)*mal+.10*(li(tv, tv+1, t)-li(tv+2, tv+5, t))), se = { d: uni([f[0], tang, f[2]]) }; se.b = [0, 1, 2].map(c => p[c]+(c === 1 ? SELLE*ta : 0)-se.d[c]*ASSISE);
  const haut = li(reussi, reussi+.55, t)*(1-li(lache-.1, lache+.9, t)), entre = li(tm, tm+1.5, t)*(1-li(td, td+1.5, t)); let b = m3(m3(sol.b, mn.b, haut), se.b, entre), bd = uni(m3(m3(sol.d, mn.d, haut), se.d, entre));
  if (haut < .001) for (let k = 0; k < n; k++) { const u = (t-(reussi-(n-k)*2.9))/(.8+.3*al(i, 9+k)); if (u > 0 && u < 1) { const q = 4*u*(1-u), hh = (.14+.30*al(i, 12+k)); b = [b[0], b[1]+q*hh, b[2]]; bd = uni([bd[0], q*(al(i, 15+k)-.5)*.5, bd[2]]); b[1] += Math.max(0, -bd[1])*1.75; } }          // it jumps, then falls back
  return { p, monte, dir, roulis: roul, bras, marche: 0, b, bd };
}
export function prof(t) {
  const q = eleve(ECART, t), k = li(72, 80, t)*(1-li(94, 104, t)), aq = Math.atan2(q.p[0]-CX, q.p[2]-CZ)-.12, c0 = [CX-.3, SOL, CZ-.2], c = m3(c0, [CX+Math.sin(aq)*2.75, SOL, CZ+Math.cos(aq)*2.75], k), regard = t => .3+.9*Math.sin(2*PI*t/DUREE*3)+.35*Math.sin(2*PI*t/DUREE*7);
  const s = li(68, 72, t)*(1-li(100, 106, t)); let v = uni(m3([Math.sin(regard(t)), 0, Math.cos(regard(t))], uni([q.p[0]-c[0], 0, q.p[2]-c[2]]), s)); const e = .25, vit = t === undefined ? 0 : k > 0 && k < 1 ? .9 : k*.6;
  const bras = Math.max(li(12.5, 13.6, t)*(1-li(19, 20.5, t)), li(49.5, 50.5, t)*(1-li(53.5, 55, t)), li(78, 80, t)*(1-li(92, 94, t)), li(137, 138, t)*(1-li(142, 143.5, t)));
  return { p: c, monte: 0, dir: Math.atan2(v[0], v[2]), roulis: 0, bras, marche: vit, b: [0, -50, 0], bd: [0, 0, 1] };
}
// Texture N x 4*TOUS, RGBA: (x, y, z, monte) (sin, cos, roll, arm) (broom x, y, z, walk) (broom direction, 0)
export function tableau() {
  const T = new Float32Array(N*4*TOUS*4); for (let i = 0; i < TOUS; i++) for (let k = 0; k < N; k++) { const t = k/N*DUREE, s = i === PROF ? prof(t) : eleve(i, t), L = [[...s.p, s.monte], [Math.sin(s.dir), Math.cos(s.dir), s.roulis, s.bras], [...s.b, s.marche], [...s.bd, 0]]; for (let l = 0; l < 4; l++) T.set(L[l], ((i*4+l)*N+k)*4); } return T;
}
