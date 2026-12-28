/** Matériel tenu : il suit les mains, donc l'animation, sans rien demander de plus que la pose. */
import type { Objet, Point, Pose } from '../../contrats';
import { fuseau, orienter, placer, poser, SOL, souple, unite, xy } from './formes';
import { distance, type Vue } from './geometrie';

export type PieceObjet = 'metal' | 'metalLoin' | 'bande' | 'bandeLoin';
interface Piece {
  matiere: PieceObjet;
  d: string;
}

/** D'un bout à l'autre d'un haltère. */
export const ENVERGURE = 15;
const TETE = { epaisseur: 4.4, rayon: 3.7 };

/** Un haltère, en travers de l'avant-bras. Près du sol, il se couche au lieu de le traverser. */
export function haltere(p: Pose, c: 'G' | 'D', loin: boolean): Piece {
  const avantBras = unite(p[`coude${c}`], p[`main${c}`]);
  const m = placer(poser(p[`main${c}`], TETE.rayon), 0.6, avantBras, 0, avantBras);
  const o = poser(m, TETE.rayon);
  const demi = ENVERGURE / 2;
  // Même sens quel que soit le côté où pointe le bras : la barre ne se retourne jamais.
  let v: Point = [avantBras[1], -avantBras[0]];
  const place = Math.max(0, SOL - TETE.rayon - o[1]) / demi;
  if (Math.abs(v[1]) > place) {
    const y = Math.sign(v[1]) * place;
    v = [(Math.sign(v[0]) || 1) * Math.sqrt(1 - y * y), y];
  }
  const h: Point = [v[1], -v[0]];
  const q = (x: number, y: number) => placer(o, x, v, y, h);
  const tete = (s: number) => {
    const [a, b, r] = [s * (demi - TETE.epaisseur), s * demi, TETE.rayon];
    return souple([q(a, r), q(b, r - 0.7), q(b, 0.7 - r), q(a, -r)], 14);
  };
  const barre = `M${orienter([q(-demi + 1, 1.2), q(demi - 1, 1.2), q(demi - 1, -1.2), q(1 - demi, -1.2)]).map(xy).join('L')}Z`;
  return { matiere: loin ? 'metalLoin' : 'metal', d: tete(-1) + barre + tete(1) };
}

/** Une bande s'amincit quand on l'étire. */
function bande(a: Point, b: Point): string {
  const r = Math.max(0.8, Math.min(1.4, 1.5 - distance(a, b) / 110));
  return fuseau(poser(a, r), poser(b, r), r, r);
}

/**
 * Élastique, en deux groupes : derrière le personnage, puis devant.
 * `dessous` : là où il ressort de sous chaque semelle.
 */
export function elastique(
  p: Pose, vue: Vue, tendu: Extract<Objet, { type: 'elastique' }>['tendu'], dessous: { G: Point; D: Point },
): { loin: Piece[]; pres: Piece[] } {
  if (tendu === 'entre_les_mains') return { loin: [], pres: [{ matiere: 'bande', d: bande(p.mainG, p.mainD) }] };
  const auSol: Piece = { matiere: 'bandeLoin', d: bande(dessous.G, dessous.D) };
  const brin = (c: 'G' | 'D') => bande(p[`main${c}`], dessous[c]);
  return vue === 'face'
    ? { loin: [auSol], pres: [{ matiere: 'bande', d: brin('G') + brin('D') }] }
    : { loin: [auSol, { matiere: 'bandeLoin', d: brin('G') }], pres: [{ matiere: 'bande', d: brin('D') }] };
}
