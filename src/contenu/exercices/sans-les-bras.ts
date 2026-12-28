/** Exercices qui ne chargent pas les épaules : les bras restent posés ou au repos. */
import type { Exercice, Pose } from '../../contrats';
import { debout, image } from '../bases';
import { polaire, profil, type Membre } from '../squelette';

// ───────────── Ventre serré, debout ─────────────

const MAIN_SUR_LE_VENTRE: Membre = { vers: [49.5, 44], pli: [-1, 0] };

// ───────────── Petit relevé du buste ─────────────

const releve = (dos: readonly [number, number], cou: readonly [number, number], tete: number, main: readonly [number, number]): Pose =>
  profil({
    bassin: [50, 86],
    tronc: 180,
    tete,
    courbure: { dos, cou },
    brasG: { vers: main, pli: [0, 1] },
    brasD: { vers: main, pli: [0, 1] },
    jambeG: { vers: [69, 90], pli: [0, -1] },
    jambeD: { vers: [71, 90], pli: [0, -1] },
  });
const RELEVE_BAS = releve([36.5, 86], [23, 86], 180, [52, 84]);
const RELEVE_HAUT = releve([37, 84.5], [25.5, 77], 208, [54.5, 76.5]);

// ───────────── Sur le ventre ─────────────

// Bras posés le long du corps, sans appui : ils suivent les épaules.
const BRAS_AU_SOL: Membre = { angles: [176, 177] };
const BRAS_EPAULES_LEVEES: Membre = { angles: [159, 165] };
const JAMBE_AU_SOL: Membre = { angles: [178, 178] };
const JAMBE_LEVEE: Membre = { angles: [196, 196] };

const aPlatVentre = (jambeD: Membre): Pose =>
  profil({ bassin: [45, 86], tronc: 0, tete: 0, brasG: BRAS_AU_SOL, brasD: BRAS_AU_SOL, jambeG: JAMBE_AU_SOL, jambeD });

const POITRINE_AU_SOL = aPlatVentre(JAMBE_AU_SOL);
const POITRINE_LEVEE = profil({
  bassin: [45, 86],
  tete: -10,
  courbure: { dos: [58, 85], cou: [70.5, 78.5] },
  brasG: BRAS_EPAULES_LEVEES,
  brasD: BRAS_EPAULES_LEVEES,
  jambeG: JAMBE_AU_SOL,
  jambeD: JAMBE_AU_SOL,
});

// ───────────── Dos rond, dos droit ─────────────

const mainsSurLesCuisses = (tete: number, dos: readonly [number, number], cou: readonly [number, number]): Pose =>
  debout({
    bassin: [42, 52],
    tete,
    courbure: { dos, cou },
    brasG: { vers: [49, 58], pli: [-1, 0] },
    brasD: { vers: [50, 58], pli: [-1, 0] },
  });
const DOS_DROIT = mainsSurLesCuisses(-60, [48.4, 40.1], polaire([42, 52], -62, 27));
const DOS_ROND = mainsSurLesCuisses(35, [43.5, 38.7], polaire([43.5, 38.7], -28, 13.5));

export const SANS_LES_BRAS: readonly Exercice[] = [
  {
    id: 'ventre-serre-debout',
    nom: 'Ventre serré, debout',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: [],
    unilateral: false,
    cible: { type: 'duree', secondes: 20 },
    consignes: [
      'Tiens-toi droit, les mains sur le ventre.',
      'Rentre le ventre et garde-le ferme.',
      'Continue de parler ou de compter tout haut.',
    ],
    erreursFrequentes: ['Bloquer la respiration.', 'Basculer le bassin en avant.'],
    respiration: 'Respire sans relâcher le ventre.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(debout({ brasG: MAIN_SUR_LE_VENTRE, brasD: MAIN_SUR_LE_VENTRE }), 4000)],
    },
  },
  {
    id: 'petit-releve-du-buste',
    nom: 'Petit relevé du buste',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Sur le dos, genoux pliés, mains sur les cuisses.',
      'Décolle la tête et le haut du dos, un peu.',
      'Redescends lentement, le menton loin de la poitrine.',
    ],
    erreursFrequentes: ['Tirer sur la nuque.', 'Monter trop haut.'],
    respiration: 'Souffle en montant.',
    plusFacileId: 'ventre-serre-debout',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(RELEVE_BAS, 2000), image(RELEVE_HAUT, 2000)],
    },
  },
  {
    id: 'poitrine-levee-sur-le-ventre',
    nom: 'Poitrine levée, sur le ventre',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Allonge-toi sur le ventre, bras le long du corps.',
      'Décolle un peu la poitrine, les yeux au sol.',
      'Repose doucement. Les pieds restent au sol.',
    ],
    erreursFrequentes: ['Lever la tête pour regarder devant.', 'Monter trop haut.'],
    respiration: 'Souffle en montant.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(POITRINE_AU_SOL, 2000), image(POITRINE_LEVEE, 2000)],
    },
  },
  {
    id: 'jambe-levee-sur-le-ventre',
    nom: 'Jambe levée, sur le ventre',
    mouvement: 'charniere_hanche',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['hanche', 'dos'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 3 },
    consignes: [
      'Allonge-toi sur le ventre, le front vers le sol.',
      'Lève une jambe tendue, juste un peu.',
      'Repose-la lentement, sans bouger les hanches.',
    ],
    erreursFrequentes: ['Lever la jambe trop haut.', 'Tourner les hanches.'],
    respiration: 'Souffle en levant la jambe.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(POITRINE_AU_SOL, 1500), image(aPlatVentre(JAMBE_LEVEE), 1500)],
    },
  },
  {
    id: 'dos-rond-dos-droit',
    nom: 'Dos rond, dos droit',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Pose les mains sur les cuisses, genoux souples.',
      'Arrondis le dos et baisse la tête, doucement.',
      'Redresse le dos et regarde devant toi.',
    ],
    erreursFrequentes: ['Aller trop vite.', 'Forcer sur la nuque.'],
    respiration: 'Souffle en arrondissant, inspire en redressant.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(DOS_DROIT, 2000), image(DOS_ROND, 2000)],
    },
  },
];
