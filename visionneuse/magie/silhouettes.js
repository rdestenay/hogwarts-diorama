// Le corps du dragon de feu : une vraie surface (corps, tête, cornes, pattes, ailes à quatre doigts) prolongée de franges de flammes. Mètres avant mise à l'échelle ; z vers l'avant, y vers le haut.
// aK = (partie, bord, chaleur) ; partie 0 corps, 1 aile, 2 os de l'aile, 3 frange du dos ; bord : 0 à l'os, 1 au bord de la membrane, au-delà la frange qui se déchire en flammes
import { Geo, al } from './outils.js';
const mix = (a, b, t) => a.map((x, i) => x+(b[i]-x)*t);
function lisse(P, n) { const L = []; for (let k = 0; k <= n; k++) { const u = k/n*(P.length-1), i = Math.min(P.length-2, Math.floor(u)), f = u-i, a = P[Math.max(0, i-1)], b = P[i], c = P[i+1], d = P[Math.min(P.length-1, i+2)]; L.push(b.map((_, j) => .5*(2*b[j]+(c[j]-a[j])*f+(2*a[j]-5*b[j]+4*c[j]-d[j])*f*f+(3*b[j]-a[j]-3*c[j]+d[j])*f*f*f))); } return L; }
export function corpsDragon() {          // envergure 32, longueur 22
  const g = new Geo(), grille = (n, m, f) => { const q = []; for (let i = 0; i <= n; i++) q.push(Array.from({ length: m+1 }, (_, j) => g.s(...f(i/n, j/m)))); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) g.i.push(q[i][j], q[i+1][j], q[i][j+1], q[i][j+1], q[i+1][j], q[i+1][j+1]); };
  // colonne : queue, reins, poitrail profond, cou arqué, crâne, museau ; [y, z, largeur, hauteur]
  const E = lisse([[.55, -12.6, .03, .03], [.35, -10.4, .10, .12], [.0, -7.8, .22, .25], [-.15, -5.2, .42, .48], [.05, -2.6, .80, .90], [.10, -.4, 1.0, 1.12], [.15, 1.6, 1.05, 1.30], [.65, 3.0, .68, .85], [1.45, 4.1, .44, .55], [2.15, 5.1, .38, .46], [2.55, 5.95, .46, .46], [2.50, 6.7, .40, .36], [2.32, 7.5, .24, .22], [2.22, 8.2, .12, .10]], 52);
  g.tube(E.map(([y, z, a, b]) => [0, y, z, a*1.22, b*1.22]), 10, [0, 0, .3]); g.tube([[0, 2.2, 6.2, .24, .12], [0, 1.85, 7.0, .17, .09], [0, 1.72, 7.75, .05, .04]], 6, [0, 0, .8]);
  // frange du dos : crinière de flammes, du front à la queue
  grille(44, 3, (u, v) => { const [y, z, , b] = E[Math.round(3+u*42)], h = (.5+1.1*Math.sin(Math.PI*Math.min(1, u*1.08)))*(.8+.4*al()); return [[0, y+b*.8+v*h, z-v*1.5], [1, 0, 0], [3, v*1.3, .6]]; });
  // bout de la queue : fer de lance
  for (const s of [-1, 1]) { g.face([[0, .5, -11.6], [s*.95, .55, -12.5], [0, .6, -14.2]], [0, 1, 0], [0, 0, .7]);
    const m = ([x, y, z]) => [x*s, y, z], os = (A, n, k) => { const P = A.map(([p, r]) => [...m(p), r, r]); g.tube(P, n, k); };
    os([[[.22, 2.9, 6.0], .13], [[.45, 3.25, 5.2], .10], [[.62, 3.75, 4.5], .06], [[.66, 4.35, 4.1], .012]], 5, [0, 0, .6]); os([[[.30, 2.5, 5.8], .07], [[.62, 2.55, 5.2], .01]], 4, [0, 0, .6]);
    os([[[.75, -.4, 1.2], .36], [[1.05, -1.25, .2], .22], [[.95, -1.65, 1.0], .13], [[.95, -1.95, 1.5], .03]], 6, [0, 0, .3]); os([[[.7, -.3, -2.1], .48], [[1.05, -1.1, -3.1], .28], [[.95, -1.35, -4.3], .15], [[.9, -1.55, -5.1], .03]], 6, [0, 0, .3]);          // pattes ramenées sous le corps
    const E_ = [.7, .6, 1.5], C = [4.0, .9, 2.9], W = [7.8, .75, 3.6], T = [[16.2, .5, .2], [13.3, .5, -4.2], [9.0, .5, -6.4], [4.6, .5, -5.6]], R = [.75, .4, -2.8], doigt = (i, v) => { const p = mix(W, T[i], v), b = Math.sin(Math.PI*Math.min(1, v))*(i === 0 ? .9 : .45); return [p[0]+b*.25, p[1]+.15*Math.sin(Math.PI*Math.min(1, v)), p[2]+b]; };
    os([[E_, .46], [mix(E_, C, .5), .36], [C, .30], [mix(C, W, .5), .24], [W, .22]], 6, [2, 0, .5]); os([[W, .10], [[8.1, .8, 4.9], .015]], 4, [2, 0, .7]); for (let i = 0; i < 4; i++) os(Array.from({ length: 7 }, (_, k) => [doigt(i, k/6), .14-.11*k/6]), 4, [2, 0, .75]);
    const FR = 1.26; for (let i = 0; i < 3; i++) grille(9, 9, (u, w) => { const v = w*FR, c = v*(1-.20*4*u*(1-u)*Math.min(1, v)); return [m(mix(doigt(i, c), doigt(i+1, c), u)), [0, 1, 0], [1, v, 4*u*(1-u)]]; });
    grille(11, 9, (u, w) => { const v = w*FR, h = u < .5 ? mix(E_, C, 2*u) : mix(C, W, 2*u-1), b = mix(R, T[3], u); b[2] += 1.5*4*u*(1-u)*.8; const p = mix(h, b, v); return [m(p), [0, 1, 0], [1, v, 4*u*(1-u)]]; }); }
  return g.fin();
}
