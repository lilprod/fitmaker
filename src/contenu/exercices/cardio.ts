/** Faire monter le rythme : pas, pantins, enchaînement au sol. */
import type { Exercice, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import type { Membre } from '../squelette';
import { enPlanche, MAIN_AU_SOL } from './pompes';

// ───────────── Pas sur le côté ─────────────

/** `centre` : abscisse du bassin ; les pieds sont donnés un par un. */
const pas = (centre: number, piedG: number, piedD: number): Pose =>
  deboutDeFace({
    bassin: [centre, centre === 50 ? 50.4 : 54],
    brasG: { vers: [centre - 10, 45], pli: [-1, 0] },
    brasD: { vers: [centre + 10, 45], pli: [1, 0] },
    jambeG: { vers: [piedG, 90], pli: [-1, 0] },
    jambeD: { vers: [piedD, 90], pli: [1, 0] },
  });
const PIEDS_JOINTS = pas(50, 46, 54);
const PAS_DROITE = pas(54, 46, 74);
const PAS_GAUCHE = pas(46, 26, 54);

// ───────────── Pantins ─────────────

const pantin = (centre: number, piedG: number, piedD: number, angleBras: number): Pose =>
  deboutDeFace({
    bassin: [centre, piedD - piedG > 20 ? 54 : 50.4],
    brasG: { angles: [angleBras, angleBras] },
    brasD: { angles: [180 - angleBras, 180 - angleBras] },
    jambeG: { vers: [piedG, 90], pli: [-1, 0] },
    jambeD: { vers: [piedD, 90], pli: [1, 0] },
  });
const BRAS_EN_BAS = 100;
const BRAS_EN_HAUT = -112;
const PANTIN_FERME = pantin(50, 46, 54, BRAS_EN_BAS);
const PANTIN_DROITE = pantin(54, 46, 74, BRAS_EN_HAUT);
const PANTIN_GAUCHE = pantin(46, 26, 54, BRAS_EN_HAUT);
const PANTIN_OUVERT = pantin(50, 33, 67, BRAS_EN_HAUT);
const PANTIN_EN_L_AIR = deboutDeFace({
  bassin: [50, 44],
  brasG: { angles: [180, 180] },
  brasD: { angles: [0, 0] },
  jambeG: { vers: [39, 83], pli: [-1, 0] },
  jambeD: { vers: [61, 83], pli: [1, 0] },
});

// ───────────── Talons aux fesses ─────────────

const TALON_HAUT: Membre = { angles: [86, 222] };
const BRAS_DEVANT: Membre = { angles: [60, -20] };
const BRAS_DERRIERE: Membre = { angles: [122, 40] };
const TALONS_APPUI = debout({ brasG: { angles: [90, 20] }, brasD: { angles: [90, 20] } });
const TALON_DROIT = debout({ jambeD: TALON_HAUT, brasG: BRAS_DEVANT, brasD: BRAS_DERRIERE });
const TALON_GAUCHE = debout({ jambeG: TALON_HAUT, brasD: BRAS_DEVANT, brasG: BRAS_DERRIERE });

// ───────────── Burpee sans saut ─────────────

const pieds: Membre = { vers: [57, 90], pli: [1, -1] };
const BURPEE_DEBOUT = debout({ bassin: [56, 50.4], jambeG: pieds, jambeD: pieds });
const BURPEE_ACCROUPI = debout({
  bassin: [49, 72],
  tronc: -14,
  tete: -16,
  brasG: MAIN_AU_SOL,
  brasD: MAIN_AU_SOL,
  jambeG: pieds,
  jambeD: pieds,
});
const BURPEE_PLANCHE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8 });

export const CARDIO: readonly Exercice[] = [
  {
    id: 'pas-sur-le-cote',
    nom: 'Pas sur le côté',
    mouvement: 'cardio',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 45 },
    consignes: [
      'Pose les mains sur les hanches.',
      'Fais un pas sur le côté, puis rassemble les pieds.',
      'Repars de l’autre côté, à ton rythme.',
    ],
    erreursFrequentes: ['Sauter au lieu de marcher.', 'Traîner les pieds.'],
    respiration: 'Respire normalement, sans bloquer.',
    plusFacileId: null,
    plusDifficileId: 'pantins-sans-saut',
    animation: {
      vue: 'face',
      images: [image(PIEDS_JOINTS, 500), image(PAS_DROITE, 500), image(PIEDS_JOINTS, 500), image(PAS_GAUCHE, 500)],
    },
  },
  {
    id: 'talons-aux-fesses',
    nom: 'Talons vers les fesses',
    mouvement: 'cardio',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Marche sur place en montant les talons derrière.',
      'Garde les genoux dirigés vers le sol.',
      'Balance les bras et reste droit.',
    ],
    erreursFrequentes: ['Pencher le buste en avant.', 'Lancer le talon d’un coup sec.'],
    respiration: 'Respire normalement, sans bloquer.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(TALONS_APPUI, 500), image(TALON_DROIT, 500), image(TALONS_APPUI, 500), image(TALON_GAUCHE, 500)],
    },
  },
  {
    id: 'pantins-sans-saut',
    nom: 'Pantins sans saut',
    mouvement: 'cardio',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Pose un pied sur le côté et lève les bras.',
      'Reviens pieds joints, les bras en bas.',
      'Recommence de l’autre côté.',
    ],
    erreursFrequentes: ['Sauter.', 'Hausser les épaules.'],
    respiration: 'Souffle en levant les bras.',
    plusFacileId: 'pas-sur-le-cote',
    plusDifficileId: 'pantins',
    animation: {
      vue: 'face',
      images: [image(PANTIN_FERME, 600), image(PANTIN_DROITE, 600), image(PANTIN_FERME, 600), image(PANTIN_GAUCHE, 600)],
    },
  },
  {
    id: 'pantins',
    nom: 'Pantins',
    mouvement: 'cardio',
    phases: ['principal'],
    niveau: 2,
    impact: 'saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'dos', 'genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Saute en écartant les pieds et en levant les bras.',
      'Saute encore pour revenir pieds joints.',
      'Retombe en douceur, sur l’avant des pieds.',
    ],
    erreursFrequentes: ['Retomber jambes raides.', 'Laisser les genoux rentrer.'],
    respiration: 'Respire en rythme avec les sauts.',
    plusFacileId: 'pantins-sans-saut',
    plusDifficileId: 'burpee-sans-saut',
    animation: {
      vue: 'face',
      images: [
        image(PANTIN_FERME, 250),
        image(PANTIN_EN_L_AIR, 250),
        image(PANTIN_OUVERT, 250),
        image(PANTIN_EN_L_AIR, 250),
      ],
    },
  },
  {
    id: 'burpee-sans-saut',
    nom: 'Debout, planche, debout',
    mouvement: 'cardio',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 6 },
    consignes: [
      'Accroupis-toi et pose les mains au sol.',
      'Recule un pied puis l’autre, en planche.',
      'Ramène les pieds, puis redresse-toi.',
    ],
    erreursFrequentes: ['Creuser le dos en planche.', 'Plier seulement le dos pour descendre.'],
    respiration: 'Souffle en te redressant.',
    plusFacileId: 'pantins',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [
        image(BURPEE_DEBOUT, 1200),
        image(BURPEE_ACCROUPI, 1200),
        image(BURPEE_PLANCHE, 1500),
        image(BURPEE_ACCROUPI, 1200),
      ],
    },
  },
];
