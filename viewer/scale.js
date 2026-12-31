// echelle.js: the single source of the texture scale (castle, floors, grass; the terrain aligns to it).
// MOTIF: enlargement of patterns (stones, slates, cobbles) relative to their real size, the miniature effect. Allowed values: 16/n,
//   because the tiles shift the UVs by whole blocks of 16 repeats (tuiles.py). Online: 16/9 = 1.78.
// MUR: real meters covered by one image of the wall stone (material "pierre", socle.py); the image covers MUR*MOTIF meters of world.
// pxParMetre(image size): reference density in texels per world meter, that of the walls (1024 -> 96, 512 -> 48).
const MF = +(new URLSearchParams(location.search).get('motif') ?? 9);          // trial : ?motif=8 or 7 shows larger stones (16/8 = 2, 16/7 = 2.29) ; 9 = 1.78, as online
export const MOTIF = 16/(MF >= 6 && MF <= 10 ? Math.round(MF) : 9), MUR = 6;
export const metresParImage = () => MUR*MOTIF;
export const pxParMetre = taille => taille/(MUR*MOTIF);
