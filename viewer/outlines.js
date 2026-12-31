// « Outlines » of the promo scenes : the edges of the model in fine coloured lines over the film image, hidden parts hidden (same edges and colours as the workshop page, prepared by the build).
// The camera of a film scene does not move : the lines are drawn once, with the scene itself as depth, into a target of their own, then shown as a still picture above the film. No pass of the viewer (temporal smoothing, tones, fog, night) touches them, and nothing is computed per frame, on or off.
// The choice is kept from one scene to the next (voulu) until the button, the O or F key or the slider turns it off : app.js calls quitteContours() when a film view is left, and reprendContours() once the next film image is in place ; everything else is here. ?contours=1 (with ?cam=) opens a scene with its outlines.
import * as THREE from 'three';
import { T as TT } from './texts.js';
const $ = i => document.getElementById(i), D = '../output/outlines/', M = 1/293, B = document.body, calme = matchMedia('(prefers-reduced-motion: reduce)'), pause = ms => new Promise(r => setTimeout(r, ms)), V = () => window.__v;
const opac = $('opac'), bouton = document.createElement('button'), boite = document.createElement('div'), cv = document.createElement('canvas');
bouton.type = 'button'; bouton.id = 'ctB'; bouton.textContent = TT.contours ?? 'Outlines'; bouton.title = TT.contoursAide ?? 'Show or hide the outlines of the model over the series image (O)'; bouton.setAttribute('aria-pressed', 'false');
{ const r = document.createElement('div'); r.id = 'rangF'; opac.replaceWith(r); r.append(opac, bouton); }          // the button cannot live inside the <label> of the slider
boite.id = 'contours'; boite.setAttribute('aria-hidden', 'true'); boite.append(cv); $('film').after(boite);          // in a box : mobile.css gives every canvas of the body the height of the screen
// ---------- data : fetched at the first click, each block again only when its file changed
const blocs = new Map(), groupe = new THREE.Group(); groupe.name = 'contours'; let enCharge = null; const BIAIS = .5;
const mat = (t, loin) => Object.assign(new THREE.ShaderMaterial({ transparent: true, blending: THREE.NoBlending, depthWrite: false, toneMapped: false, uniforms: { t: { value: new THREE.Vector3(...[1, 3, 5].map(i => parseInt(t.slice(i, i+2), 16)/255)) }, o: { value: new THREE.Vector4() }, a: { value: loin ? BIAIS*M : 0 } },          // a : far ground is drawn by a height grid that follows the real net closely, not exactly : its lines come half a metre closer to the eye
  vertexShader: 'uniform vec4 o;uniform float a;void main(){vec4 p=viewMatrix*vec4(o.xyz+position*o.w,1.);p.xyz*=1.-min(.05,a/length(p.xyz));gl_Position=projectionMatrix*p;}', fragmentShader: 'uniform vec3 t;void main(){gl_FragColor=vec4(t,1.);}' }), { name: 'contours' });
function decode(z, b) {
  const L = [], u = new Uint8Array(z); let k = 0; const oct = n => u.subarray(k, k += n);
  for (const [nv, ne, loin, t, x, y, zz, pas] of b.c) {
    const P = new Uint16Array(4*nv), I = nv > 65535 ? new Uint32Array(2*ne) : new Uint16Array(2*ne);
    for (let j = 0; j < 3; j++) { const l = oct(nv), h = oct(nv); let s = 0; for (let i = 0; i < nv; i++) { s = s+(l[i] | h[i] << 8) & 65535; P[4*i+j] = s; } }
    const lis = () => { const l = oct(ne), m = oct(ne), h = oct(ne); return i => l[i] | m[i] << 8 | h[i] << 16; }, da = lis(), db = lis(); let a = 0; for (let i = 0; i < ne; i++) { a += da(i); I[2*i] = a; I[2*i+1] = a+db(i); }
    const g = new THREE.BufferGeometry(), at = new THREE.BufferAttribute(P, 4), ix = new THREE.BufferAttribute(I, 1); for (const q of [at, ix]) q.onUpload(function () { this.array = new this.array.constructor(0); }); g.setAttribute('position', at); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, y, zz).addScalar(32768*pas), 56756*pas);
    const o = new THREE.LineSegments(g, mat(t, loin)); o.material.uniforms.o.value.set(x, y, zz, pas); o.matrixAutoUpdate = false; o.renderOrder = 1e6; o.raycast = () => {}; L.push(o);
  }
  return L;
}
const charge = () => enCharge ??= (async () => {
  const r = await fetch(D+'outlines.json', { cache: 'no-cache' }); if (!r.ok) throw new Error('contours.json '+r.status); const J = await r.json(), noms = new Set(J.blocs.map(b => b.nom)), file = J.blocs.filter(b => blocs.get(b.nom)?.f !== b.f).sort((a, b) => b.z-a.z);
  const ote = n => { for (const o of blocs.get(n)?.L ?? []) { groupe.remove(o); o.geometry.dispose(); o.material.dispose(); } blocs.delete(n); }; for (const n of [...blocs.keys()]) if (!noms.has(n)) ote(n);
  await Promise.all(Array.from({ length: 6 }, async () => { for (let b; b = file.shift();) { const r = await fetch(D+b.f); if (!r.ok) throw new Error(b.f+' '+r.status); const L = decode(await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), b); ote(b.nom); blocs.set(b.nom, { f: b.f, L }); groupe.add(...L); await pause(0); } }));
})().finally(() => { enCharge = null; });
// ---------- one drawing : the scene as it is displayed gives the depth only (its own programs, colours off), then the lines, 1 pixel wide, smoothed by 4 samples
async function dessine(c) {
  const v = V(), k = v.CAMS[c], R = v.R, f = $('film').style, w0 = parseFloat(f.width), h0 = parseFloat(f.height); if (!(w0 > 1 && h0 > 1)) return false;
  const gl = R.getContext(), e = Math.min(Math.max(1, devicePixelRatio || 1), 2, (v.qual === 'basse' ? 2560 : 4096)/w0), w = Math.round(w0*e), h = Math.round(h0*e), n = M, cam = v.cam.clone(false), x = k.cx ?? k.W/2, y = k.cy ?? k.H/2;
  cam.clearViewOffset(); cam.near = n; cam.far = 6000*M; cam.matrixWorld.copy(v.cam.matrixWorld); cam.projectionMatrix.makePerspective(-x/k.f*n, (k.W-x)/k.f*n, y/k.f*n, (y-k.H)/k.f*n, n, cam.far, cam.coordinateSystem); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  const rt = new THREE.WebGLRenderTarget(w, h, { samples: Math.min(4, gl.getParameter(gl.MAX_SAMPLES)), generateMipmaps: false, depthTexture: new THREE.DepthTexture(w, h, THREE.UnsignedIntType) }), px = new Uint8Array(4*w*h), mats = new Map(), caches = [];
  v.scene.traverseVisible(o => {
    if (!o.isMesh && !o.isLine && !o.isPoints && !o.isSprite) return; const L = [].concat(o.material); if (!o.isMesh || L.some(m => m.transparent || !m.depthWrite || !m.depthTest)) { caches.push([o, o.layers.mask]); o.layers.mask = 0; return; }          // sky, clouds, snow, smoke : nothing solid
    for (const m of L) if (!mats.has(m)) { mats.set(m, [m.colorWrite, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits]); Object.assign(m, { colorWrite: false, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 }); }
  });
  const r0 = R.getRenderTarget(), c0 = R.getClearColor(new THREE.Color()), a0 = R.getClearAlpha(), ac = R.autoClear; v.scene.add(groupe);
  try { R.autoClear = true; R.setClearColor(0, 0); R.setRenderTarget(rt); R.render(v.scene, cam); }
  finally { v.scene.remove(groupe); for (const [o, m] of caches) o.layers.mask = m; for (const [m, s] of mats) [m.colorWrite, m.polygonOffset, m.polygonOffsetFactor, m.polygonOffsetUnits] = s; R.setRenderTarget(r0); R.setClearColor(c0, a0); R.autoClear = ac; }
  try { await R.readRenderTargetPixelsAsync(rt, 0, 0, w, h, px); } finally { rt.depthTexture.dispose(); rt.dispose(); }
  const im = new ImageData(w, h), S = new Uint32Array(px.buffer), O = new Uint32Array(im.data.buffer), d = im.data;          // rows from the bottom up, colours already multiplied by the coverage : both put right, on the few pixels that hold a line
  for (let j = 0; j < h; j++) { let s = (h-1-j)*w, o = j*w; for (let i = 0; i < w; i++, s++, o++) { const q = S[s]; if (!q) continue; const a = q >>> 24; if (a === 255) O[o] = q; else if (a) { const g = 255/a; d[4*o] = (q & 255)*g; d[4*o+1] = (q >> 8 & 255)*g; d[4*o+2] = (q >> 16 & 255)*g; d[4*o+3] = a; } } }
  return { im, w, h };
}
// ---------- on, off
let actif = false, voulu = false, tour = 0;
const place = () => { const f = $('film').style; for (const i of ['left', 'top', 'width', 'height']) boite.style[i] = f[i]; };
const etat = (oui, attend = false) => { bouton.classList.toggle('on', oui); bouton.classList.toggle('attend', attend); bouton.setAttribute('aria-pressed', oui); attend ? bouton.setAttribute('aria-busy', 'true') : bouton.removeAttribute('aria-busy'); };
export async function montreContours() {
  const v = V(), c = v?.camF; if (!c || actif) return; const t = ++tour, encore = () => t === tour && V().camF === c, t0 = performance.now(); actif = voulu = true; etat(true, true);
  try {
    await charge(); if (!encore()) return; const t1 = performance.now(); for (let i = 0; i < 80 && encore() && (!v.Ch || !v.Te || v.Ch.enCours || v.Ch.manque || v.moldu?.t < 1); i++) await pause(100);          // tiles of the castle still arriving, or castle turning into its ruin : they are what hides the lines
    if (!encore()) return; const t2 = performance.now(), r = await dessine(c); if (!encore()) return; if (!r) throw new Error('no film frame');
    cv.width = r.w; cv.height = r.h; cv.getContext('2d').putImageData(r.im, 0, 0); place(); etat(true); B.classList.toggle('ctDoux', !calme.matches); void boite.offsetWidth; B.classList.add('contours');
    console.debug(`contours ${c} : ${r.w}x${r.h}, data ${(t1-t0).toFixed(0)} ms, tiles ${(t2-t1).toFixed(0)} ms, drawing ${(performance.now()-t2).toFixed(0)} ms`); montreContours.ms = [t1-t0, t2-t1, performance.now()-t2, r.w, r.h];
  } catch (e) { if (t !== tour) return; console.error('contours : '+(e.message ?? e)); voulu = false; quitteContours(); v.toast?.(TT.contoursNon ?? 'The outlines are not available'); }
}
// net : the scene is being left, everything goes at once with the film image ; otherwise a short fade back to the slider's own setting
export function quitteContours(net = true) { tour++; if (!actif) return; actif = false; etat(false); B.classList.toggle('ctDoux', !net && !calme.matches); B.classList.remove('contours'); const t = tour; setTimeout(() => { if (t !== tour) return; B.classList.remove('ctDoux'); cv.width = cv.height = 1; }, net ? 0 : 350); }
export const reprendContours = () => { if (voulu) montreContours(); };
const eteint = net => { voulu = false; quitteContours(net); }, bascule = () => actif ? eteint(false) : montreContours();
bouton.onclick = bascule; $('opacite').addEventListener('input', () => eteint());          // the slider takes the image back, as in the workshop
addEventListener('keydown', e => { if (e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.type === 'text' || !V()?.camF) return; const k = e.key.toLowerCase(); if (k === 'o') bascule(); else if (k === 'f') eteint(); });
let tT = 0; addEventListener('resize', () => { if (!actif) return; requestAnimationFrame(() => requestAnimationFrame(place)); clearTimeout(tT); tT = setTimeout(() => { if (!actif) return; quitteContours(); montreContours(); }, 400); });          // same picture stretched at once, drawn again at its size when the window settles
