// The aviary: twenty-four owls live in the high tower with open bays. By day they doze on the ledges, the merlons and the belvedere; at night they come and go, one at a time, each through its own bay.
// Flights from trajets.js: places 0 and up = perch, -1-j = bay j, -1001-k = distant (lake, forest, village).
import { V } from './tools.js';
import { VOLIERE as D } from './paths.js';
import { deux, sur, tour } from './owls.js';
export const ESPV = [0, 1, 0, 2, 1, 0, 3, 1, 2, 0, 1, 0, 2, 1, 0, 1, 3, 0, 1, 2, 0, 1, 0, 1];          // 0 effraie, 1 hulotte, 2 moyen-duc, 3 harfang
// at a time: perched owls, seconds between two departures, simultaneous flights
const MO = { dawn: { but: 14, s: [9, 18], n: 4 }, day: { but: 16, s: [16, 30], n: 2 }, dusk: { but: 12, s: [5, 10], n: 6 }, night: { but: 13, s: [8, 16], n: 5 } };
const X = V(), Y = V(), baie = i => i < 0 && i > -1000 ? -1-i : -1, loin = i => i < -1000;
const VIDE = true;
let L_ = null; const vols = () => L_ ??= D.v.flatMap(([a, b, q]) => deux(a, b, q)).map(v => { const i = baie(v.a), j = baie(v.b); v.ba = i; v.bb = j; v.sa = i < 0 ? 0 : D.b[i].e+.9; v.sb = j < 0 ? 0 : D.b[j].e+.9; v.ea = D.t[v.a] === 'a'; v.eb = D.t[v.b] === 'a'; v.der = -1e3; return v; });
export class Voliere {
  constructor(ch, O) { this.ch = ch; this.O = O; O.forEach((o, i) => { o.ta = [.92, 1, 1.12, 1.22][o.e]+.06*((i*7)%11)/11; o.ou = 'dedans'; o.fin = 0; }); this.B = D.b.map(() => -1e3); this.T = 0; this.suiv = 2; this.vol = 0; this.mo = null; }
  vols() { return vols(); }
  h(a = 0, b = 1) { return this.ch.h(a, b); }
  pose(o, i) { const p = D.p[i], d = D.d[i]; o.etat = 'posee'; o.lieu = i; o.P.set(p[0]*.1, p[1]*.1, p[2]*.1); o.dir = Math.atan2(d[0], d[1])+this.h(-.45, .45)*(D.t[i] === 'a' ? .4 : 1); o.t = 0; }
  arrive(o) { const v = o.v; if (v.b >= 0) { const c = o.cap.clone(); this.pose(o, v.b); o.cap.copy(c); o.fin = this.ch.jour ? this.h(60, 260) : this.h(25, 120); return; } o.etat = 'absente'; o.lieu = null; o.P.y = -9e3; o.t = 0; o.ou = loin(v.b) ? 'loin' : 'dedans'; o.fin = o.ou === 'loin' ? this.h(50, 170) : this.h(6, 40); }
  // R104 : the high tower is an empty shell, owls neither live in it nor fly through it ; the other owls of the castle are unchanged
  debut(mo, calme) { if (VIDE) { for (const o of this.O) { o.etat = 'absente'; o.lieu = null; o.P.y = -9e3; } this.mo = mo; return; } const n = MO[mo].but, A = D.p.map((_, i) => i), m = A.slice(0, D.ext).map(i => [this.h(), i]).sort((a, b) => a[0]-b[0]).map(x => x[1]), d = A.slice(D.ext); this.O.forEach((o, i) => { o.etat = 'absente'; o.P.y = -9e3; const q = i < 2 ? d[(i*3+1)%d.length] : i < n ? m[i-2] : undefined; if (q === undefined) { o.t = this.h(0, 40); o.ou = i > n+4 && mo !== 'day' ? 'loin' : 'dedans'; o.fin = this.h(2, 60); return; } this.pose(o, q); o.cap.set(Math.sin(o.dir), 0, Math.cos(o.dir)); o.pli = 1; o.cab = 1.15; o.rou = o.lev = o.bat = 0; o.fin = this.h(4, 150); o.fixe = i < 2; }); this.mo = mo; this.T = 0; if (!calme) for (let k = 0; k < { dawn: 1, day: 0, dusk: 3, night: 1 }[mo]; k++) this.part(.2+.5*this.h()); }
  // a departure: from a bay, a perch or the distance; never within 4 m of another, nor twice in a row from the same bay
  part(av = 0) {
    const O = this.O, T = this.T, per = O.filter(o => o.etat === 'posee'), pris = O.filter(o => o.lieu !== null).map(o => o.lieu), but = MO[this.mo].but, en = this.ch.O.filter(o => !o.nu && (o.etat === 'vol' || o.etat === 'ronde' && o.vis > 0));
    const C = O.filter(o => !o.fixe && o.etat !== 'vol' && (av || o.t > o.fin)).map(o => [this.h()+(o.etat === 'posee' ? (per.length-but)*.25 : (but-per.length)*.12), o]).sort((a, b) => b[0]-a[0]).slice(0, 6);
    for (const [, o] of C) { const abs = o.etat === 'absente'; const veut = per.length < but && this.h() < .6 ? 'p' : this.h() < .28 ? 'l' : 't';
      const F = vols().filter(v => (!abs ? true : o.ou === 'loin' ? loin(v.a) : v.ba >= 0) && (abs || v.a === o.lieu) && (v.b < 0 || !pris.includes(v.b)) && (v.ba < 0 || T-this.B[v.ba] > 15) && T-v.der > 90).map(v => [this.h()+((veut === 'l' && loin(v.b)) || (veut === 't' && v.bb >= 0) || (veut === 'p' && v.b >= 0) ? 1 : 0)+Math.min(.5, (T-v.der)/1200), v]).sort((a, b) => b[0]-a[0]).slice(0, 6);
      for (const [, v] of F) { const vit = this.h(6, 8.4), s0 = av*v.l; let ok = true;
        for (let t = 0; ok && t < (v.l-s0)/vit+3; t += .7) { sur(v, s0+vit*t, X); for (const q of en) { q.etat === 'ronde' ? tour(q.v, q.s+q.sens*q.vit*t, Y) : sur(q.v, q.s+q.vit*t, Y); if (X.distanceTo(Y) < 4) { ok = false; break; } } if (ok && t > 1 && s0+vit*t < v.l-4) for (const q of per) if (q !== o && X.distanceTo(q.P) < 1.6) { ok = false; break; } }
        if (!ok) continue; Object.assign(o, { etat: 'vol', v, s: s0, vit, va: av ? vit : loin(v.a) ? vit : abs ? 3.2 : 1.2, lieu: v.b >= 0 ? v.b : null, t: 0, coups: 0, pause: this.h(1, 4), dir: undefined }); v.der = T; if (v.ba >= 0) this.B[v.ba] = T; if (abs || av) { o.pli = v.sa && !av ? .94 : 0; o.cab = o.rou = o.lev = 0; sur(v, s0+1, X).sub(sur(v, s0, Y)); o.cap.copy(X).normalize(); } return true; } }
    return false;
  }
  maj(dt, mo, net) {
    if (VIDE) return;
    this.T += dt; const r = MO[mo]; if (mo !== this.mo) { this.mo = mo; this.suiv = this.h(2, 5); } this.vol = this.O.reduce((n, o) => n+(o.etat === 'vol'), 0);
    if (net && (this.suiv -= dt) <= 0) this.suiv = this.vol < r.n && this.part() ? this.h(...r.s) : 1;
  }
  // [magnification at most, visibility]: appears and disappears in the tower's shadow, or is lost in the distance
  taille(o) { const f = i => D.t[i] === 'a' ? 1.5 : 2.4; if (o.etat === 'posee') return [f(o.lieu), 1]; if (o.etat !== 'vol') return [1, 1]; const v = o.v, s = o.s, r = v.l-s, q = (i, sm, s) => sm ? 1.2+.2*Math.max(0, s-sm) : i >= 0 ? f(i)+.2*s : 9, e = (i, sm, s) => sm ? Math.min(1, s/.3+.01) : loin(i) ? Math.min(1, s/25) : 1; return [Math.min(q(v.a, v.sa, s), q(v.b, v.sb, r)), Math.min(e(v.a, v.sa, s), e(v.b, v.sb, r))]; }
}
