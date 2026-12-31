// Trees of the new castle : the list written by the build (sorties/web/arbres.json + .bin : trees read on the film, woods across the lake, Forbidden Forest), drawn by arbres.js exactly as the old forest was.
export { plante } from './trees.js';
export async function chargePlaces(t) {
  const essai = new URLSearchParams(location.search).get('arbres'), u = new URL(/^\w+$/.test(essai ?? '') ? `../output/web/essai_${essai}/trees.json` : '../output/web/trees.json', location.href), h = await (await fetch(u, { cache: 'no-store' })).json(), r = await fetch(new URL(h.f, u)); if (!r.ok) throw new Error('arbres : ' + r.status);
  const b = await new Response(r.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), T = new Float32Array(b, 0, 12*h.n), fl = new Uint8Array(b, 48*h.n, h.n);
  t.solArbres?.(T, 12); return { T, fl, n: h.n, jeune: null, applique() {} };          // solArbres : litter and dark floor painted from these very trees
}
