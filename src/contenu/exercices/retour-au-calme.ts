import type { Exercice, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';

// ───────────── Ouverture de la poitrine ─────────────

const MAINS_DANS_LE_DOS = debout({ brasG: { angles: [112, 102] }, brasD: { angles: [110, 100] } });
const POITRINE_OUVERTE = debout({
  tronc: -94,
  tete: -90,
  brasG: { angles: [140, 140] },
  brasD: { angles: [137, 137] },
});

// ───────────── Arrière de la cuisse ─────────────

const talonDevant = (
  bassin: readonly [number, number],
  tronc: number,
  mains: readonly [number, number],
): Pose =>
  debout({
    bassin,
    tronc,
    brasG: { vers: mains, pli: [-1, 0] },
    brasD: { vers: mains, pli: [-1, 0] },
    jambeG: { vers: [42, 90], pli: [1, 0] },
    jambeD: { vers: [68, 90], pli: [1, -1] },
  });

// ───────────── Respiration calme ─────────────

const mainsSurLeVentre = (hauteur: number, ecart: number): Pose =>
  deboutDeFace({
    bassin: [50, hauteur],
    brasG: { points: [[36 - ecart, hauteur - 14], [48.5 - ecart, hauteur - 8]] },
    brasD: { points: [[64 + ecart, hauteur - 14], [51.5 + ecart, hauteur - 8]] },
  });

export const RETOUR_AU_CALME: readonly Exercice[] = [
  {
    id: 'ouverture-de-poitrine',
    nom: 'Ouverture de poitrine',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Réunis les mains derrière ton dos.',
      'Éloigne-les doucement et ouvre la poitrine.',
      'Relâche un peu si ça tire trop.',
    ],
    erreursFrequentes: ['Pousser la tête en avant.', 'Creuser le bas du dos.'],
    respiration: 'Respire lentement par le nez.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(MAINS_DANS_LE_DOS, 3000), image(POITRINE_OUVERTE, 3000)],
    },
  },
  {
    id: 'etirement-arriere-de-cuisse',
    nom: 'Étirement arrière de la cuisse',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche', 'genou'],
    unilateral: true,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Avance un talon, la jambe presque tendue.',
      'Plie l’autre genou et recule les fesses.',
      'Garde le dos droit, mains sur les cuisses.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Donner des à-coups.'],
    respiration: 'Souffle longuement.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [
        image(talonDevant([44, 58], -76, [53, 61]), 3000),
        image(talonDevant([40, 60.8], -40, [52, 69]), 3000),
      ],
    },
  },
  {
    id: 'respiration-calme',
    nom: 'Respiration calme',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: [],
    unilateral: false,
    cible: { type: 'duree', secondes: 60 },
    consignes: [
      'Pose les mains sur ton ventre.',
      'Inspire par le nez, le ventre se gonfle.',
      'Souffle lentement par la bouche.',
    ],
    erreursFrequentes: ['Lever les épaules en inspirant.', 'Forcer la respiration.'],
    respiration: 'Inspire sur quatre temps, souffle sur six.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [image(mainsSurLeVentre(50.2, 0), 4000), image(mainsSurLeVentre(50.2, 1.6), 6000)],
    },
  },
];
