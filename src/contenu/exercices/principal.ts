import type { Exercice, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import { polaire, profil, type Membre } from '../squelette';

// ───────────── Demi-squat ─────────────

const DEMI_SQUAT_HAUT = debout();
const DEMI_SQUAT_BAS = debout({
  bassin: [35, 62],
  tronc: -58,
  tete: -68,
  brasG: { angles: [6, -2] },
  brasD: { angles: [4, -4] },
});

// ───────────── Petite fente arrière ─────────────

const MAIN_A_LA_HANCHE = (bassin: readonly [number, number]): Membre => ({
  vers: [bassin[0] + 1, bassin[1] - 4],
  pli: [-1, 0],
});
const fente = (bassin: readonly [number, number], jambeD: Membre): Pose =>
  debout({
    bassin,
    brasG: MAIN_A_LA_HANCHE(bassin),
    brasD: MAIN_A_LA_HANCHE(bassin),
    jambeG: { vers: [51, 90], pli: [1, 0] },
    jambeD,
  });

// ───────────── Buste penché ─────────────

const BUSTE_DROIT = debout({ brasG: { angles: [80, 78] }, brasD: { angles: [78, 76] } });
const BUSTE_PENCHE = debout({
  bassin: [37, 52.5],
  tronc: -28,
  tete: -30,
  brasG: { vers: [53, 66], pli: [-1, 0] },
  brasD: { vers: [55, 66], pli: [-1, 0] },
});

// ───────────── Pont fessier ─────────────

const COU_AU_SOL = [23, 86] as const;
/** Sur le dos, épaules au sol ; `pente` incline le tronc vers le haut. */
const pont = (pente: number): Pose =>
  profil({
    bassin: polaire(COU_AU_SOL, pente, 27),
    tronc: 180 + pente,
    tete: 180,
    brasG: { vers: [52.4, 89.5], pli: [0, 1] },
    brasD: { vers: [53.6, 89.5], pli: [0, 1] },
    jambeG: { vers: [69, 90], pli: [0, -1] },
    jambeD: { vers: [71, 90], pli: [0, -1] },
  });

// ───────────── Poussée vers le ciel ─────────────

const POUSSEE_EPAULES = deboutDeFace({
  brasG: { angles: [126, -94] },
  brasD: { angles: [54, -86] },
});
const POUSSEE_CIEL = deboutDeFace({
  brasG: { angles: [-112, -100] },
  brasD: { angles: [-68, -80] },
});

// ───────────── Pompes sur les genoux ─────────────

const GENOU_AU_SOL = [31, 89] as const;
/** `pente` : montée de la ligne genoux-bassin-épaules. */
const appuiGenoux = (pente: number, bras: Membre, tete = pente + 8): Pose =>
  profil({
    bassin: polaire(GENOU_AU_SOL, pente, 20),
    tronc: pente,
    tete,
    brasG: bras,
    brasD: bras,
    jambeG: { points: [GENOU_AU_SOL, polaire(GENOU_AU_SOL, -152, 20)] },
    jambeD: { points: [GENOU_AU_SOL, polaire(GENOU_AU_SOL, -156, 20)] },
  });
const APPUI_MAIN: Membre = { vers: [68, 90], pli: [-1, -0.4] };

// ───────────── Tirage des coudes ─────────────

const TIRAGE_DEVANT = debout({ brasG: { angles: [4, -4] }, brasD: { angles: [2, -2] } });
const TIRAGE_ARRIERE = debout({ brasG: { angles: [146, -2] }, brasD: { angles: [136, -4] } });

// ───────────── Bras et jambe opposés ─────────────

const BRAS_EN_L_AIR: Membre = { angles: [-90, -90] };
// Côtés légèrement décalés, pour voir les deux bras et les deux genoux.
const BRAS_EN_L_AIR_G: Membre = { angles: [-76, -76] };
const JAMBE_PLIEE_G: Membre = { angles: [-104, -10] };
const BRAS_DERRIERE_LA_TETE: Membre = { angles: [-163, -168] };
const JAMBE_PLIEE: Membre = { angles: [-80, 4] };
const JAMBE_ALLONGEE: Membre = { angles: [-10, -8] };
const surLeDos = (brasG: Membre, brasD: Membre, jambeG: Membre, jambeD: Membre): Pose =>
  profil({ bassin: [52, 87], tronc: 180, brasG, brasD, jambeG, jambeD });
const DOS_DEPART = surLeDos(BRAS_EN_L_AIR_G, BRAS_EN_L_AIR, JAMBE_PLIEE_G, JAMBE_PLIEE);

export const PRINCIPAL: readonly Exercice[] = [
  {
    id: 'demi-squat',
    nom: 'Demi-squat',
    mouvement: 'squat',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Écarte les pieds à la largeur des hanches.',
      'Recule les fesses, comme pour t’asseoir, à mi-hauteur.',
      'Remonte en poussant dans les talons.',
    ],
    erreursFrequentes: ['Décoller les talons.', 'Laisser les genoux rentrer vers l’intérieur.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'se-lever-de-la-chaise',
    plusDifficileId: 'squat',
    animation: {
      vue: 'profil',
      images: [image(DEMI_SQUAT_HAUT, 2000), image(DEMI_SQUAT_BAS, 2000)],
    },
  },
  {
    id: 'petite-fente-arriere',
    nom: 'Petite fente arrière',
    mouvement: 'fente',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 6, secondesParRepetition: 4 },
    consignes: [
      'Fais un petit pas en arrière.',
      'Plie les deux genoux, le dos bien droit.',
      'Pousse sur le pied de devant pour revenir.',
      'Tiens-toi à un meuble si tu vacilles.',
    ],
    erreursFrequentes: ['Pencher le buste en avant.', 'Poser le genou arrière d’un coup.'],
    respiration: 'Inspire en descendant, souffle en revenant.',
    plusFacileId: null,
    plusDifficileId: 'fente-arriere',
    animation: {
      vue: 'profil',
      images: [
        image(fente([46, 50.4], { vers: [47, 90], pli: [1, 0] }), 2000),
        image(fente([37, 60], { vers: [19, 85], pli: [1, 1] }), 2000),
      ],
    },
  },
  {
    id: 'buste-penche-dos-droit',
    nom: 'Buste penché, dos droit',
    mouvement: 'charniere_hanche',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Plie légèrement les genoux, mains sur les cuisses.',
      'Recule les fesses et penche le buste, dos droit.',
      'Redresse-toi en serrant les fesses.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Plier les genoux comme pour s’asseoir.'],
    respiration: 'Inspire en te penchant, souffle en remontant.',
    plusFacileId: null,
    plusDifficileId: 'souleve-avec-halteres',
    animation: {
      vue: 'profil',
      images: [image(BUSTE_DROIT, 2000), image(BUSTE_PENCHE, 2000)],
    },
  },
  {
    id: 'pont-fessier',
    nom: 'Pont fessier',
    mouvement: 'charniere_hanche',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche', 'genou', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Allonge-toi sur le dos, genoux pliés, pieds au sol.',
      'Pousse dans les talons et monte les fesses.',
      'Redescends lentement, sans te laisser tomber.',
    ],
    erreursFrequentes: ['Monter trop haut en creusant le dos.', 'Tourner la tête pendant l’effort.'],
    respiration: 'Souffle en montant, inspire en descendant.',
    plusFacileId: null,
    plusDifficileId: 'pont-sur-une-jambe',
    animation: {
      vue: 'profil',
      images: [image(pont(0), 2000), image(pont(-30), 2000)],
    },
  },
  {
    id: 'poussee-vers-le-ciel',
    nom: 'Poussée vers le ciel',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Place les mains à hauteur des épaules, coudes pliés.',
      'Pousse vers le plafond, comme si c’était lourd.',
      'Redescends lentement, coudes vers les côtes.',
    ],
    erreursFrequentes: ['Creuser le bas du dos.', 'Hausser les épaules.'],
    respiration: 'Souffle en poussant.',
    plusFacileId: null,
    plusDifficileId: 'pompes-au-mur',
    animation: {
      vue: 'face',
      images: [image(POUSSEE_EPAULES, 1500), image(POUSSEE_CIEL, 1500)],
    },
  },
  {
    id: 'pompes-sur-les-genoux',
    nom: 'Pompes sur les genoux',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'genou', 'dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 5, secondesParRepetition: 4 },
    consignes: [
      'Pose les genoux au sol, mains sous les épaules.',
      'Plie les coudes et descends la poitrine, corps droit.',
      'Repousse le sol. Descends moins si besoin.',
    ],
    erreursFrequentes: ['Laisser le ventre tomber.', 'Garder les fesses en l’air.'],
    respiration: 'Inspire en descendant, souffle en repoussant.',
    plusFacileId: 'pompes-au-mur',
    plusDifficileId: 'pompes',
    animation: {
      vue: 'profil',
      images: [image(appuiGenoux(-37, APPUI_MAIN), 2000), image(appuiGenoux(-18, APPUI_MAIN, -14), 2000)],
    },
  },
  {
    id: 'tirage-des-coudes',
    nom: 'Tirage des coudes',
    mouvement: 'tirer',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Tends les bras devant toi, à hauteur d’épaules.',
      'Tire les coudes en arrière, poitrine ouverte.',
      'Tiens une seconde, puis tends les bras.',
    ],
    erreursFrequentes: ['Hausser les épaules.', 'Pencher le buste en arrière.'],
    respiration: 'Souffle en tirant.',
    plusFacileId: null,
    plusDifficileId: 'tirage-sur-le-ventre',
    animation: {
      vue: 'profil',
      images: [image(TIRAGE_DEVANT, 1500), image(TIRAGE_ARRIERE, 1500)],
    },
  },
  {
    id: 'bras-jambe-opposes',
    nom: 'Bras et jambe opposés',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche', 'epaule'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Sur le dos, lève les bras et les genoux pliés.',
      'Allonge un bras derrière et la jambe opposée devant.',
      'Reviens, puis change. Garde le dos au sol.',
    ],
    erreursFrequentes: ['Décoller le bas du dos.', 'Aller trop vite.'],
    respiration: 'Souffle en allongeant, inspire en revenant.',
    plusFacileId: null,
    plusDifficileId: 'planche-sur-les-genoux',
    animation: {
      vue: 'profil',
      images: [
        image(DOS_DEPART, 1500),
        image(surLeDos(BRAS_EN_L_AIR_G, BRAS_DERRIERE_LA_TETE, JAMBE_ALLONGEE, JAMBE_PLIEE), 1500),
        image(DOS_DEPART, 1500),
        image(surLeDos(BRAS_DERRIERE_LA_TETE, BRAS_EN_L_AIR, JAMBE_PLIEE_G, JAMBE_ALLONGEE), 1500),
      ],
    },
  },
  {
    id: 'planche-sur-les-genoux',
    nom: 'Planche sur les genoux',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'dos', 'genou', 'nuque'],
    unilateral: false,
    cible: { type: 'duree', secondes: 15 },
    consignes: [
      'Appuie-toi sur les avant-bras et les genoux.',
      'Aligne les épaules, les hanches et les genoux.',
      'Serre le ventre et tiens, sans bloquer l’air.',
    ],
    erreursFrequentes: ['Creuser le dos.', 'Lever les fesses.'],
    respiration: 'Respire lentement pendant toute la posture.',
    plusFacileId: 'bras-jambe-opposes',
    plusDifficileId: 'planche',
    animation: {
      vue: 'profil',
      images: [image(appuiGenoux(-19, { points: [[70, 89], [83, 89.5]] }, -10), 4000)],
    },
  },
];
