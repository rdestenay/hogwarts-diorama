// Service worker of the public page (written by publication/accelere.py).
// Only files whose address carries the fingerprint of their content are kept : ?v=<sha-256, 10 characters>, castle tiles t/<hash>.* and terrain_<hash>.bin.
// Such a file never changes, so it is served from the device without asking the network. Everything else (index.html first) goes to the network as usual.
const CACHE = 'hogwarts-files', FIGE = /\/output\/(?:web\/t\/[0-9a-f]{10,}|terrain\/[^/]+\/terrain_[0-9a-f]{8,})\.\w+$/;
const cle = u => { const p = new URL(u); if (p.origin !== location.origin) return null; const v = p.searchParams.get('v'); return v ? p.origin + p.pathname + '?v=' + v : FIGE.test(p.pathname) ? p.origin + p.pathname : null; };
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function range(c, k, r) {          // kept only if the content is the announced one (a server in the middle of an update may still send the previous file)
  try { const v = new URL(k).searchParams.get('v'); if (v) { const h = hex(await crypto.subtle.digest('SHA-256', await r.clone().arrayBuffer())); if (!h.startsWith(v)) return; } await c.put(k, r); } catch {} }
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || e.request.headers.has('range')) return; const k = cle(e.request.url); if (!k) return;
  e.respondWith((async () => { let c = null; try { c = await caches.open(CACHE); const r = await c.match(k); if (r) return r; } catch {} const r = await fetch(e.request); if (c && r.status === 200) e.waitUntil(range(c, k, r.clone())); return r; })()); });
// from the page, once the castle is shown : files loaded before this worker was ready are added (read back from the browser's own cache), files of older versions are removed
self.addEventListener('message', e => { const { vus, liste } = e.data ?? {}; if (!vus) return; e.waitUntil((async () => { const c = await caches.open(CACHE);
  for (const u of vus) { const k = cle(u); if (k && !await c.match(k)) try { const r = await fetch(k); if (r.status === 200) await range(c, k, r); } catch {} }
  try { const r = await fetch(liste); if (!r.ok) return; const base = new URL('../', self.registration.scope).href, bons = new Set((await r.json()).map(x => base + x)); if (bons.size) for (const q of await c.keys()) if (!bons.has(q.url)) await c.delete(q); } catch {} })()); });
