/** Tirer sans matériel. */
import type { Exercice, Pose } from '../../contrats';
import { image } from '../bases';
import { profil, type Membre } from '../squelette';

const JAMBE: Membre = { angles: [178, 178] };
/** Sur le ventre, la poitrine à peine décollée. */
const surLeVentre = (bras: Membre): Pose =>
  profil({
    bassin: [42, 86],
    tete: -14,
    courbure: { dos: [55, 84], cou: [66, 75] },
    brasG: bras,
    brasD: bras,
    jambeG: JAMBE,
    jambeD: JAMBE,
  });

export const TIRAGE: readonly Exercice[] = [
  {
    id: 'tirage-sur-le-ventre',
    nom: 'Tirage allongé sur le ventre',
    mouvement: 'tirer',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Sur le ventre, tends les bras devant toi.',
      'Décolle un peu la poitrine et les bras.',
      'Tire les coudes vers les hanches, puis retends.',
    ],
    erreursFrequentes: ['Lever la tête pour regarder devant.', 'Monter trop haut.'],
    respiration: 'Souffle en tirant.',
    plusFacileId: 'tirage-des-coudes',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [
        image(surLeVentre({ angles: [16, 10] }), 2000),
        image(surLeVentre({ points: [[50, 72], [62, 76]] }), 2000),
      ],
    },
  },
];
