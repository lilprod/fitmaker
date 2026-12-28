/** Pousser en appui : au mur, au sol, sur une chaise. */
import type { Exercice, Point, Pose } from '../../contrats';
import { image } from '../bases';
import { polaire, profil, type Membre } from '../squelette';

/**
 * Corps droit des chevilles à la tête, incliné de `pente` degrés (vers le haut à droite).
 * Les chevilles sont l'appui ; les deux bras sont identiques.
 */
export function enPlanche(
  cheville: Point,
  pente: number,
  bras: Membre,
  { tete = pente, brasG = bras, jambeG, jambeD }: { tete?: number; brasG?: Membre; jambeG?: Membre; jambeD?: Membre } = {},
): Pose {
  const jambe: Membre = { angles: [180 - pente, 180 - pente] };
  return profil({
    bassin: polaire(cheville, -pente, 40),
    tronc: -pente,
    tete: -tete,
    brasG,
    brasD: bras,
    jambeG: jambeG ?? jambe,
    jambeD: jambeD ?? jambe,
  });
}

// ───────────── Au mur ─────────────

const MAIN_AU_MUR: Membre = { vers: [85.5, 32], pli: [-0.3, 1] };
const MUR_BRAS_TENDUS = enPlanche([37, 90], 68, MAIN_AU_MUR, { tete: 75 });
const MUR_BRAS_PLIES = enPlanche([37, 90], 57, MAIN_AU_MUR, { tete: 72 });

// ───────────── Au sol, sur les pieds ─────────────

export const MAIN_AU_SOL: Membre = { vers: [76, 90], pli: [-1, -0.5] };
const POMPE_HAUTE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 10 });
const POMPE_BASSE = enPlanche([17, 85], 6, MAIN_AU_SOL, { tete: 8 });

// ───────────── Pieds sur une chaise ─────────────

const MAIN_DECLINEE: Membre = { vers: [75, 90], pli: [-1, -0.5] };
const DECLINE_HAUTE = enPlanche([14, 64], 0, MAIN_DECLINEE, { tete: -8 });
const DECLINE_BASSE = enPlanche([14, 64], -15, MAIN_DECLINEE, { tete: -2 });

// ───────────── Flexions des bras sur chaise ─────────────

const assiseDevant = (bassin: Point): Pose =>
  profil({
    bassin,
    tronc: -97,
    tete: -90,
    brasG: { vers: [39.5, 66.5], pli: [-1, 0] },
    brasD: { vers: [39.5, 66.5], pli: [-1, 0] },
    jambeG: { vers: [64, 90], pli: [1, -1] },
    jambeD: { vers: [66, 90], pli: [1, -1] },
  });

export const POMPES: readonly Exercice[] = [
  {
    id: 'pompes-au-mur',
    nom: 'Pompes au mur',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['mur'],
    zonesSollicitees: ['epaule', 'poignet'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Pose les mains au mur, à hauteur des épaules.',
      'Plie les coudes et approche la poitrine du mur.',
      'Repousse le mur, le corps bien droit.',
    ],
    erreursFrequentes: ['Avancer seulement la tête.', 'Plier au niveau des hanches.'],
    respiration: 'Inspire en approchant, souffle en repoussant.',
    plusFacileId: 'poussee-vers-le-ciel',
    plusDifficileId: 'pompes-sur-les-genoux',
    animation: {
      vue: 'profil',
      decor: { type: 'mur', x: 89, cote: 'droite' },
      images: [image(MUR_BRAS_TENDUS, 2000), image(MUR_BRAS_PLIES, 2000)],
    },
  },
  {
    id: 'pompes',
    nom: 'Pompes',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'nuque', 'cheville'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 3 },
    consignes: [
      'Pose les mains sous les épaules, sur les pointes.',
      'Descends la poitrine, le corps droit comme une planche.',
      'Repousse le sol jusqu’à tendre les bras.',
    ],
    erreursFrequentes: ['Laisser le bassin tomber.', 'Écarter les coudes à l’horizontale.'],
    respiration: 'Inspire en descendant, souffle en repoussant.',
    plusFacileId: 'pompes-sur-les-genoux',
    plusDifficileId: 'pompes-pieds-sur-chaise',
    animation: {
      vue: 'profil',
      images: [image(POMPE_HAUTE, 1500), image(POMPE_BASSE, 1500)],
    },
  },
  {
    id: 'pompes-pieds-sur-chaise',
    nom: 'Pompes, pieds sur la chaise',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: ['chaise'],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'nuque', 'cheville'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 3 },
    consignes: [
      'Choisis une chaise stable, qui ne glisse pas.',
      'Pose les pieds dessus, les mains au sol.',
      'Descends la poitrine, puis repousse, corps droit.',
    ],
    erreursFrequentes: ['Creuser le dos.', 'Poser le front au sol.'],
    respiration: 'Inspire en descendant, souffle en repoussant.',
    plusFacileId: 'pompes',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      decor: { type: 'chaise', x: 14, hauteur: 68, dossier: 'gauche' },
      images: [image(DECLINE_HAUTE, 1500), image(DECLINE_BASSE, 1500)],
    },
  },
  {
    id: 'flexions-des-bras-sur-chaise',
    nom: 'Flexions des bras sur chaise',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['chaise'],
    zonesSollicitees: ['epaule', 'poignet'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 3 },
    consignes: [
      'Choisis une chaise stable, qui ne glisse pas.',
      'Pose les mains au bord, fesses dans le vide.',
      'Plie les coudes vers l’arrière, puis remonte.',
      'Descends peu : arrête avant que l’épaule tire.',
    ],
    erreursFrequentes: ['Descendre trop bas.', 'Hausser les épaules.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'pompes-au-mur',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      decor: { type: 'chaise', x: 30, hauteur: 70, dossier: 'gauche' },
      images: [image(assiseDevant([47.5, 64]), 1500), image(assiseDevant([47.5, 74]), 1500)],
    },
  },
];
