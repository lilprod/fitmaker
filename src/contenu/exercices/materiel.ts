/** Avec haltères ou élastique : le matériel tenu est dessiné d'après `animation.objet`. */
import type { Exercice, Objet, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import type { Membre } from '../squelette';

const HALTERES: Objet = { type: 'halteres' };
const SOUS_LES_PIEDS: Objet = { type: 'elastique', tendu: 'sous_les_pieds' };

// ───────────── Pousser au-dessus de la tête ─────────────

const AUX_EPAULES = deboutDeFace({
  brasG: { angles: [128, -96] },
  brasD: { angles: [52, -84] },
});
const AU_PLAFOND = deboutDeFace({
  brasG: { angles: [-124, -96] },
  brasD: { angles: [-56, -84] },
});

// ───────────── Flexion des bras ─────────────

const flexion = (bras: Membre): Pose => debout({ brasG: bras, brasD: bras });
const BRAS_TENDUS = flexion({ angles: [92, 80] });
const BRAS_PLIES = flexion({ angles: [94, -54] });

// ───────────── Tirer, buste penché ─────────────

const penche = (bras: Membre): Pose =>
  debout({ bassin: [38, 54], tronc: -26, tete: -28, brasG: bras, brasD: bras });
const PENCHE_BRAS_TENDUS = penche({ angles: [92, 90] });
const PENCHE_COUDES_TIRES = penche({ angles: [172, 84] });

// ───────────── Soulever du bas ─────────────

const BRAS_PENDANTS: Membre = { angles: [90, 88] };
const DROIT = debout({ brasG: BRAS_PENDANTS, brasD: BRAS_PENDANTS });
const INCLINE = debout({ bassin: [36, 54], tronc: -22, tete: -24, brasG: BRAS_PENDANTS, brasD: BRAS_PENDANTS });

// ───────────── Squat lesté ─────────────

const SQUAT_BAS = debout({
  bassin: [34, 70],
  tronc: -54,
  brasG: BRAS_PENDANTS,
  brasD: BRAS_PENDANTS,
});

// ───────────── Écarter l'élastique ─────────────

const BANDE_DEVANT = deboutDeFace({
  brasG: { points: [[34, 36], [43.5, 33]] },
  brasD: { points: [[66, 36], [56.5, 33]] },
});
const BANDE_ECARTEE = deboutDeFace({
  brasG: { angles: [174, 184] },
  brasD: { angles: [6, -4] },
});

export const MATERIEL: readonly Exercice[] = [
  {
    id: 'developpe-avec-halteres',
    nom: 'Développé avec haltères',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['halteres'],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Tiens les haltères à hauteur des épaules.',
      'Pousse-les vers le plafond sans creuser le dos.',
      'Redescends lentement, coudes vers les côtes.',
    ],
    erreursFrequentes: ['Creuser le bas du dos.', 'Cogner les haltères en haut.'],
    respiration: 'Souffle en poussant.',
    plusFacileId: 'poussee-vers-le-ciel',
    plusDifficileId: null,
    animation: {
      vue: 'face',
      objet: HALTERES,
      images: [image(AUX_EPAULES, 1500), image(AU_PLAFOND, 1500)],
    },
  },
  {
    id: 'developpe-avec-elastique',
    nom: 'Développé avec élastique',
    mouvement: 'pousser',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['elastique'],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Passe l’élastique sous les pieds, mains aux épaules.',
      'Pousse vers le plafond sans creuser le dos.',
      'Retiens l’élastique en redescendant.',
    ],
    erreursFrequentes: ['Creuser le bas du dos.', 'Lâcher l’élastique d’un coup.'],
    respiration: 'Souffle en poussant.',
    plusFacileId: 'poussee-vers-le-ciel',
    plusDifficileId: null,
    animation: {
      vue: 'face',
      objet: SOUS_LES_PIEDS,
      images: [image(AUX_EPAULES, 1500), image(AU_PLAFOND, 1500)],
    },
  },
  {
    id: 'flexion-des-bras-avec-halteres',
    nom: 'Flexion des bras avec haltères',
    mouvement: 'tirer',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['halteres'],
    zonesSollicitees: ['epaule', 'poignet', 'dos'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Tiens un haltère dans chaque main, bras tendus.',
      'Plie les coudes et monte les mains.',
      'Redescends lentement, coudes contre les côtes.',
    ],
    erreursFrequentes: ['Balancer le buste.', 'Avancer les coudes.'],
    respiration: 'Souffle en montant.',
    plusFacileId: 'plier-les-coudes',
    plusDifficileId: 'tirage-penche-avec-halteres',
    animation: {
      vue: 'profil',
      objet: HALTERES,
      images: [image(BRAS_TENDUS, 1500), image(BRAS_PLIES, 1500)],
    },
  },
  {
    id: 'ecarter-l-elastique',
    nom: 'Écarter l’élastique',
    mouvement: 'tirer',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['elastique'],
    zonesSollicitees: ['epaule', 'poignet'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Tiens l’élastique devant la poitrine, coudes souples.',
      'Écarte les mains en serrant le haut du dos.',
      'Reviens lentement, sans lâcher la tension.',
    ],
    erreursFrequentes: ['Hausser les épaules.', 'Plier les poignets.'],
    respiration: 'Souffle en écartant.',
    plusFacileId: 'tirage-des-coudes',
    plusDifficileId: 'tirage-penche-avec-elastique',
    animation: {
      vue: 'face',
      objet: { type: 'elastique', tendu: 'entre_les_mains' },
      images: [image(BANDE_DEVANT, 1500), image(BANDE_ECARTEE, 1500)],
    },
  },
  {
    id: 'tirage-penche-avec-halteres',
    nom: 'Tirage penché avec haltères',
    mouvement: 'tirer',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['halteres'],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'genou'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Penche le buste, dos droit, genoux souples.',
      'Tire les coudes en arrière, près du corps.',
      'Redescends lentement, bras tendus.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Redresser le buste pour tirer.'],
    respiration: 'Souffle en tirant.',
    plusFacileId: 'flexion-des-bras-avec-halteres',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      objet: HALTERES,
      images: [image(PENCHE_BRAS_TENDUS, 1500), image(PENCHE_COUDES_TIRES, 1500)],
    },
  },
  {
    id: 'tirage-penche-avec-elastique',
    nom: 'Tirage penché avec élastique',
    mouvement: 'tirer',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['elastique'],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'genou'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 12, secondesParRepetition: 3 },
    consignes: [
      'Passe l’élastique sous les pieds et penche-toi.',
      'Tire les coudes en arrière, près du corps.',
      'Retiens l’élastique en tendant les bras.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Redresser le buste pour tirer.'],
    respiration: 'Souffle en tirant.',
    plusFacileId: 'ecarter-l-elastique',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      objet: SOUS_LES_PIEDS,
      images: [image(PENCHE_BRAS_TENDUS, 1500), image(PENCHE_COUDES_TIRES, 1500)],
    },
  },
  {
    id: 'souleve-avec-halteres',
    nom: 'Buste penché avec haltères',
    mouvement: 'charniere_hanche',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['halteres'],
    zonesSollicitees: ['dos', 'hanche', 'epaule', 'poignet'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 4 },
    consignes: [
      'Tiens les haltères devant les cuisses.',
      'Recule les fesses et descends, dos droit.',
      'Remonte en serrant les fesses.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Éloigner les haltères des jambes.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'buste-penche-dos-droit',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      objet: HALTERES,
      images: [image(DROIT, 2000), image(INCLINE, 2000)],
    },
  },
  {
    id: 'squat-avec-halteres',
    nom: 'Squat avec haltères',
    mouvement: 'squat',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: ['halteres'],
    zonesSollicitees: ['genou', 'hanche', 'cheville', 'dos', 'epaule', 'poignet'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 12, secondesParRepetition: 4 },
    consignes: [
      'Tiens un haltère dans chaque main, bras pendants.',
      'Descends les fesses, le dos bien droit.',
      'Remonte en poussant dans les talons.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Décoller les talons.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'squat',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      objet: HALTERES,
      images: [image(DROIT, 2000), image(SQUAT_BAS, 2000)],
    },
  },
];
