/** Positions de départ réutilisées par plusieurs exercices. */
import type { Animation, Pose } from '../contrats';
import { face, profil, type Corps, type Membre } from './squelette';

/** Image d'une animation : la pose, puis le temps mis pour rejoindre la suivante. */
export const image = (pose: Pose, dureeMs: number): Animation['images'][number] => ({ pose, dureeMs });

/** Bras relâché le long du corps, vu de profil. */
export const BRAS_LE_LONG: Membre = { angles: [88, 78] };

const jambeDebout = (x: number): Membre => ({ vers: [x, 90], pli: [1, 0] });

/** Debout, de profil. */
export const DEBOUT_PROFIL: Corps = {
  bassin: [46, 50.4],
  brasG: BRAS_LE_LONG,
  brasD: BRAS_LE_LONG,
  jambeG: jambeDebout(45),
  jambeD: jambeDebout(47),
};

/** Debout, de face, pieds un peu écartés. */
export const DEBOUT_FACE: Corps = {
  bassin: [50, 50.2],
  brasG: { angles: [103, 96] },
  brasD: { angles: [77, 84] },
  jambeG: { vers: [42, 90], pli: [-1, 0] },
  jambeD: { vers: [58, 90], pli: [1, 0] },
};

export const debout = (changements: Partial<Corps> = {}): Pose =>
  profil({ ...DEBOUT_PROFIL, ...changements });

export const deboutDeFace = (changements: Partial<Corps> = {}): Pose =>
  face({ ...DEBOUT_FACE, ...changements });
