// echelle.js : la seule source de l'échelle des textures (château, sols, herbe ; le terrain s'y cale).
// MOTIF : agrandissement des motifs (pierres, ardoises, pavés) par rapport à leur taille réelle, l'effet miniature. Valeurs permises : 16/n,
//   car les tuiles décalent les UV par blocs entiers de 16 répétitions (tuiles.py). En ligne : 16/9 = 1,78.
// MUR : mètres réels couverts par une image de la pierre des murs (matière « pierre », socle.py) ; l'image couvre MUR*MOTIF mètres de monde.
// pxParMetre(taille de l'image) : densité de référence en texels par mètre de monde, celle des murs (1024 -> 96, 512 -> 48).
const Q = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);
export const MOTIF = 16/Math.round(16/(+Q.get('maille') || 1.78)), MUR = 6;
export const metresParImage = () => MUR*MOTIF;
export const pxParMetre = taille => taille/(MUR*MOTIF);
