// Ruin of every elementary block (each object « group/piece » of the castle) : ruines.json + ruines.bin, worked out from the blocks by ruines/ruines_blocs.py.
// For each object, a small plan of its own (cells of 0.6 x 0.6 m) gives the height of its broken edge, by courses of 0.55 m. Nothing here depends on the passage.
import * as THREE from 'three';
export const A = .6, B = .55, RANG = 4;          // RANG : first of the two rows of uMoO that belong to the ruin (rows 1 to 3 : the passage)
// needs, before it : uniform highp sampler2D uMoO (RGBA32F, one column per object), uMoB (atlas, r8)
// moRuine : top of the ruin of object ob at p (metres) ; -1e4 nothing stays, 1e4 whole. moLeger : 1 timber stays under the edge, 2 « tissu » is plain coloured stone, 4 its floors stay, 8 its ivy stays where its stone stays (moLierre), 16 it has vaults that stay (moVoute)
export const RUINE_GLSL = `uniform sampler2D uMoB;
float moRuine(vec3 p,float ob){int i=int(ob+.5);vec4 a=texelFetch(uMoO,ivec2(i,${RANG}),0),b=texelFetch(uMoO,ivec2(i,${RANG+1}),0);int s=int(b.w+.5)&3;if(s!=1)return s==2?1e4:-1e4;ivec2 c=ivec2(floor(p.xz/${A.toFixed(1)}))-ivec2(a.zw);if(c.x<0||c.y<0||c.x>=int(b.x)||c.y>=int(b.y))return-1e4;float h=floor(texelFetch(uMoB,ivec2(a.xy)+c,0).r*255.+.5);return h<.5?-1e4:(b.z+h)*${B};}
// ivy (moLeger & 8) : second half of the atlas, same places ; height up to which it stays there
float moLierre(vec3 p,float ob){int i=int(ob+.5);vec4 a=texelFetch(uMoO,ivec2(i,${RANG}),0),b=texelFetch(uMoO,ivec2(i,${RANG+1}),0);ivec2 c=ivec2(floor(p.xz/${A.toFixed(1)}))-ivec2(a.zw);if(c.x<0||c.y<0||c.x>=int(b.x)||c.y>=int(b.y))return-1e4;float h=floor(texelFetch(uMoB,ivec2(a.xy)+c+ivec2(0,textureSize(uMoB,0).y/2),0).r*255.+.5);return h<.5?-1e4:(b.z+h)*${B};}
// vaults (moLeger & 16) : right half of the atlas, same places ; top of the vault whose underside stays there
bool moVoute(vec3 p,float ob){int i=int(ob+.5);vec4 a=texelFetch(uMoO,ivec2(i,${RANG}),0),b=texelFetch(uMoO,ivec2(i,${RANG+1}),0);ivec2 c=ivec2(floor(p.xz/${A.toFixed(1)}))-ivec2(a.zw);if(c.x<0||c.y<0||c.x>=int(b.x)||c.y>=int(b.y))return false;float h=floor(texelFetch(uMoB,ivec2(a.xy)+c+ivec2(textureSize(uMoB,0).x/2,0),0).r*255.+.5),y=(b.z+h)*${B};return h>.5&&p.y<=y&&p.y>y-1.3;}
int moLeger(float ob){return int(texelFetch(uMoO,ivec2(int(ob+.5),${RANG+1}),0).w+.5)>>2;}
`;
export class Ruines {
  // -> null when the files are missing (the castle then stays whole). Made for another state of the castle : the ruins are found again by the name of their block ; a block without one stays whole until the ruins are made again
  static async charge(objets, chateau) {
    const u = f => fetch(new URL(f, import.meta.url), { cache: 'no-store' }), r = await u('./ruin.json'); if (!r.ok) return null; const J = await r.json();
    const b = await u('./ruin.bin'); if (!b.ok) return null; const buf = await new Response(b.body.pipeThrough(new DecompressionStream('deflate'))).arrayBuffer(), n = J.n, rec = new Int32Array(buf, 0, 8*n), leger = new Int32Array(buf, 32*n, n), plan = new Uint8Array(buf, 36*n); if (J.castle === chateau && n === objets.length) return new Ruines(J, rec, leger, plan);
    const I = new Map(J.objets.map((o, i) => [o, i])), r2 = new Int32Array(8*objets.length), l2 = new Int32Array(objets.length); let nu = 0; objets.forEach((o, i) => { const k = I.get(o); if (k === undefined) { r2[8*i+7] = 2; nu++; } else { r2.set(rec.subarray(8*k, 8*k+8), 8*i); l2[i] = leger[k]; } }); globalThis.__dev?.journal?.(`moldu : ruines faites pour un autre état du château, ${nu} blocs sans ruine`); return new Ruines({ ...J, n: objets.length }, r2, l2, plan);
  }
  constructor(J, rec, leger, plan) { Object.assign(this, { J, rec, leger, plan, n: J.n, L: J.atlas[0] }); const t = this.atlas = new THREE.DataTexture(plan, J.atlas[0], J.atlas[1], THREE.RedFormat, THREE.UnsignedByteType); t.unpackAlignment = 1; t.needsUpdate = true; }
  sorte(o) { return this.rec[8*o+7]; }          // 0 nothing stays, 1 cut, 2 whole
  genre(nom) { return this.J.blocs[nom]?.genre; }
  // top of the ruin of object o above the place (x, z), metres
  haut(o, x, z) { const r = this.rec, k = 8*o, s = r[k+7]; if (s !== 1) return s === 2 ? 1e4 : -1e4; const i = Math.floor(x/A)-r[k+2], j = Math.floor(z/A)-r[k+3]; if (i < 0 || j < 0 || i >= r[k+4] || j >= r[k+5]) return -1e4; const h = this.plan[(r[k+1]+j)*this.L+r[k]+i]; return h ? (r[k+6]+h)*B : -1e4; }
  // rows RANG and RANG+1 of uMoO : D, Float32Array of 4*n*rows
  lignes(D) { const n = this.n, r = this.rec; for (let o = 0; o < n; o++) { const k = 8*o, a = 4*(RANG*n+o), b = 4*((RANG+1)*n+o); D.set([r[k], r[k+1], r[k+2], r[k+3]], a); D.set([r[k+4], r[k+5], r[k+6], r[k+7]+4*this.leger[o]], b); } }
  // highest stone over each cell of a map (C : corner x, z and size in viewer units ; w, h cells), metres
  carte(C, w, h) { const M = new Float32Array(w*h).fill(-1e4), r = this.rec; for (let o = 0; o < this.n; o++) { const k = 8*o; if (r[k+7] !== 1) continue; for (let j = 0; j < r[k+5]; j++) for (let i = 0; i < r[k+4]; i++) { const c = this.plan[(r[k+1]+j)*this.L+r[k]+i]; if (!c) continue; const x = Math.floor(((r[k+2]+i+.5)*A/293-C.x)/C.z*w), z = Math.floor(((r[k+3]+j+.5)*A/293-C.y)/C.w*h); if (x < 0 || z < 0 || x >= w || z >= h) continue; const q = z*w+x, y = (r[k+6]+c)*B; if (y > M[q]) M[q] = y; } } return M; }
}
