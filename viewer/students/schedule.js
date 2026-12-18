// Group schedule: same formula as avance() in places.py (crossings are checked there for all groups of all moments at once: any mix of present groups therefore stays free of crossings).
// g = { T, ph, v, L, sp, tp }; returns [distance travelled, mode]; mode 0 absent, 1 walking, 2 stopped; ra: 0 walking, 1 stopped (pose fade), as: 0 standing, 1 seated
export function avance(g, t, F, o = [0, 0, 0, 0]) {
  const u = ((t+g.ph)%g.T+g.T)%g.T, v = g.v, sp = g.sp, tp = g.tp; let s;
  if (sp < 0) { s = u*v; o[0] = s; o[1] = s < g.L ? 1 : 0; o[2] = 0; o[3] = 0; return o; }
  const a = sp/v, b = a+tp;
  s = u < a-F ? u*v : u < a+F ? sp-v*(a+F-u)**2/(4*F) : u < b-F ? sp : u < b+F ? sp+v*(u-b+F)**2/(4*F) : sp+(u-b)*v;
  o[0] = s; o[1] = s >= g.L ? 0 : u > a+F && u < b-F ? 2 : 1;
  const l = (x, y, z) => { z = Math.min(1, Math.max(0, (z-x)/(y-x))); return z*z*(3-2*z); };
  o[2] = Math.min(l(-.5, 1.1, u-a), l(-.5, 1.1, b-u)); o[3] = Math.min(l(1.0, 2.6, u-a), l(1.0, 2.6, b-u)); return o;
}
// desired moment: 0 dawn, 1 day, 2 evening, 3 night; from A.moment, otherwise the sun height (film cameras)
export function moment(A, soleilY, nuit) { const m = ['dawn', 'day', 'dusk', 'night'].indexOf(A?.moment); if (m >= 0) return m; if (nuit > .7) return 3; if (soleilY > .22) return 1; return (A?.heure ?? 12) < 12 ? 0 : 2; }
