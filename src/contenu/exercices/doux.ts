/** Gestes doux et très ciblés : ils servent aussi quand plusieurs zones sont sensibles. */
import type { Exercice, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import type { Membre } from '../squelette';

// ───────────── Plier les coudes ─────────────

const coudes = (bras: Membre): Pose => debout({ brasG: bras, brasD: bras });
const COUDES_TENDUS = coudes({ angles: [94, 82] });
const COUDES_PLIES = coudes({ angles: [94, -62] });

// ───────────── Nuque ─────────────

const tetePenchee = (tete: number): Pose => deboutDeFace({ tete });

export const DOUX: readonly Exercice[] = [
  {
    id: 'plier-les-coudes',
    nom: 'Plier les coudes',
    mouvement: 'tirer',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: [],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Laisse les coudes contre les côtes.',
      'Monte les mains vers les épaules, sans forcer.',
      'Redescends lentement jusqu’aux cuisses.',
    ],
    erreursFrequentes: ['Lever les coudes devant toi.', 'Balancer le buste.'],
    respiration: 'Souffle en montant, inspire en descendant.',
    plusFacileId: null,
    plusDifficileId: 'flexion-des-bras-avec-halteres',
    animation: {
      vue: 'profil',
      images: [image(COUDES_TENDUS, 2000), image(COUDES_PLIES, 2000)],
    },
  },
  {
    id: 'relachement-debout',
    nom: 'Relâchement debout',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: [],
    unilateral: false,
    cible: { type: 'duree', secondes: 45 },
    consignes: [
      'Laisse pendre les bras, sans rien tenir.',
      'Regarde un point calme, loin devant toi.',
      'Desserre la mâchoire et laisse tomber les épaules.',
      'Souffle longuement, comme dans une paille.',
    ],
    erreursFrequentes: ['Retenir son souffle.', 'Raidir les jambes.'],
    respiration: 'Inspire doucement, souffle deux fois plus longtemps.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [
        image(
          deboutDeFace({ brasG: { angles: [112, 104] }, brasD: { angles: [68, 76] } }),
          6000,
        ),
      ],
    },
  },
  {
    id: 'etirement-de-la-nuque',
    nom: 'Étirement doux de la nuque',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['nuque'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Penche la tête vers une épaule, très doucement.',
      'Reviens au milieu, puis penche de l’autre côté.',
      'Garde les deux épaules basses.',
    ],
    erreursFrequentes: ['Tirer sur la tête avec la main.', 'Monter l’épaule vers l’oreille.'],
    respiration: 'Souffle en penchant la tête.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [
        image(tetePenchee(-90), 2500),
        image(tetePenchee(-52), 2500),
        image(tetePenchee(-90), 2500),
        image(tetePenchee(-128), 2500),
      ],
    },
  },
];
