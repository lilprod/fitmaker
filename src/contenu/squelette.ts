/**
 * Construit des poses à longueurs de membres constantes, dans le repère du contrat `Pose` :
 * 100 × 100, sol à y = 92, de profil la personne regarde à droite et son côté droit est devant.
 * De face, le côté « G » est à gauche de l'écran.
 *
 * Les angles sont en degrés : 0 vers la droite, 90 vers le bas, -90 vers le haut.
 */
import type { Articulation, Point, Pose } from '../contrats';

/** Longueurs de référence. Un membre peut paraître plus court (raccourci), jamais plus long. */
export const LONGUEURS = {
  cou: 12,
  tronc: 27,
  epaule: 8.5,
  hanche: 4.5,
  bras: 14,
  avantBras: 13,
  cuisse: 20,
  tibia: 20,
} as const;

/** Segments du corps et leur longueur de référence, hors tronc (qui peut passer par `dos`). */
export const SEGMENTS: readonly (readonly [Articulation, Articulation, number])[] = [
  ['cou', 'tete', LONGUEURS.cou],
  ['cou', 'epauleG', LONGUEURS.epaule],
  ['cou', 'epauleD', LONGUEURS.epaule],
  ['bassin', 'hancheG', LONGUEURS.hanche],
  ['bassin', 'hancheD', LONGUEURS.hanche],
  ['epauleG', 'coudeG', LONGUEURS.bras],
  ['epauleD', 'coudeD', LONGUEURS.bras],
  ['coudeG', 'mainG', LONGUEURS.avantBras],
  ['coudeD', 'mainD', LONGUEURS.avantBras],
  ['hancheG', 'genouG', LONGUEURS.cuisse],
  ['hancheD', 'genouD', LONGUEURS.cuisse],
  ['genouG', 'piedG', LONGUEURS.tibia],
  ['genouD', 'piedD', LONGUEURS.tibia],
];

/**
 * Position d'un bras ou d'une jambe, de trois façons :
 * - `angles` : direction du premier puis du second segment ;
 * - `vers` : extrémité voulue (appui), `pli` indique de quel côté part le coude ou le genou ;
 * - `points` : coude et main (ou genou et cheville) posés à la main, pour un membre vu en raccourci.
 */
export type Membre =
  | { angles: readonly [number, number] }
  | { vers: Point; pli: Point }
  | { points: readonly [Point, Point] };

export interface Corps {
  bassin: Point;
  /** Direction du bassin vers le cou. Debout : -90. */
  tronc?: number;
  /** Direction du cou vers la tête. Par défaut, dans l'axe du tronc. */
  tete?: number;
  brasG: Membre;
  brasD: Membre;
  jambeG: Membre;
  jambeD: Membre;
  /** Dos courbé : milieu du dos, avec le cou posé à la main pour garder la longueur du tronc. */
  courbure?: { dos: Point; cou: Point };
}

const arrondir = ([x, y]: Point): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];

export function polaire([x, y]: Point, degres: number, longueur: number): Point {
  const a = (degres * Math.PI) / 180;
  return [x + longueur * Math.cos(a), y + longueur * Math.sin(a)];
}

function membre(racine: Point, spec: Membre, l1: number, l2: number): readonly [Point, Point] {
  if ('points' in spec) return spec.points;
  if ('angles' in spec) {
    const milieu = polaire(racine, spec.angles[0], l1);
    return [milieu, polaire(milieu, spec.angles[1], l2)];
  }
  const dx = spec.vers[0] - racine[0];
  const dy = spec.vers[1] - racine[1];
  const distance = Math.hypot(dx, dy);
  if (distance > l1 + l2 + 0.1 || distance < Math.abs(l1 - l2) + 0.5) {
    throw new Error(`Appui hors de portée : ${spec.vers.join(', ')} depuis ${arrondir(racine).join(', ')}`);
  }
  const portee = Math.min(distance, l1 + l2);
  const axe = (Math.atan2(dy, dx) * 180) / Math.PI;
  const ouverture = (Math.acos((l1 * l1 + portee * portee - l2 * l2) / (2 * l1 * portee)) * 180) / Math.PI;
  const choix = [polaire(racine, axe + ouverture, l1), polaire(racine, axe - ouverture, l1)] as const;
  const score = (p: Point) => (p[0] - racine[0]) * spec.pli[0] + (p[1] - racine[1]) * spec.pli[1];
  const milieu = score(choix[0]) >= score(choix[1]) ? choix[0] : choix[1];
  return [milieu, polaire(racine, axe, portee)];
}

function assembler(
  corps: Corps,
  cou: Point,
  epaules: readonly [Point, Point],
  hanches: readonly [Point, Point],
): Pose {
  const [epauleG, epauleD] = epaules;
  const [hancheG, hancheD] = hanches;
  const [coudeG, mainG] = membre(epauleG, corps.brasG, LONGUEURS.bras, LONGUEURS.avantBras);
  const [coudeD, mainD] = membre(epauleD, corps.brasD, LONGUEURS.bras, LONGUEURS.avantBras);
  const [genouG, piedG] = membre(hancheG, corps.jambeG, LONGUEURS.cuisse, LONGUEURS.tibia);
  const [genouD, piedD] = membre(hancheD, corps.jambeD, LONGUEURS.cuisse, LONGUEURS.tibia);
  const points: Record<Articulation, Point> = {
    tete: polaire(cou, corps.tete ?? corps.tronc ?? -90, LONGUEURS.cou),
    cou,
    bassin: corps.bassin,
    epauleG,
    coudeG,
    mainG,
    epauleD,
    coudeD,
    mainD,
    hancheG,
    genouG,
    piedG,
    hancheD,
    genouD,
    piedD,
  };
  if (corps.courbure) Object.assign(points, { dos: corps.courbure.dos });
  return Object.fromEntries(
    Object.entries(points).map(([nom, point]) => [nom, arrondir(point)]),
  ) as Pose;
}

/** Vue de profil : les deux côtés sont presque superposés. */
export function profil(corps: Corps): Pose {
  const tronc = corps.tronc ?? -90;
  const cou = corps.courbure?.cou ?? polaire(corps.bassin, tronc, LONGUEURS.tronc);
  const [ax, ay] = corps.courbure?.dos ?? corps.bassin;
  const [x, y] = polaire(cou, (Math.atan2(ay - cou[1], ax - cou[0]) * 180) / Math.PI, 4);
  const [bx, by] = corps.bassin;
  return assembler(
    corps,
    cou,
    [
      [x - 0.6, y],
      [x + 0.6, y],
    ],
    [
      [bx - 0.6, by],
      [bx + 0.6, by],
    ],
  );
}

/** Vue de face : les épaules suivent le tronc, les hanches restent à l'horizontale. */
export function face(corps: Corps): Pose {
  const tronc = corps.tronc ?? -90;
  const cou = polaire(corps.bassin, tronc, LONGUEURS.tronc);
  const poitrine = polaire(cou, tronc + 180, 3);
  return assembler(
    corps,
    cou,
    [polaire(poitrine, tronc - 90, 8), polaire(poitrine, tronc + 90, 8)],
    [polaire(corps.bassin, 180, 4.5), polaire(corps.bassin, 0, 4.5)],
  );
}
