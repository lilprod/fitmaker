/** Flexions de jambes : avec la chaise, libre, contre le mur, avec saut. */
import type { Exercice, Point, Pose } from '../../contrats';
import { debout, image } from '../bases';
import type { Membre } from '../squelette';

const jambe = (x: number): Membre => ({ vers: [x, 90], pli: [1, -0.3] });
const BRAS_DEVANT: Membre = { angles: [4, -4] };

/** Debout ou fléchi, pieds à 52 et 54, bras tendus devant. */
const flexion = (bassin: Point, tronc: number, bras: Membre = BRAS_DEVANT): Pose =>
  debout({ bassin, tronc, brasG: bras, brasD: bras, jambeG: jambe(52), jambeD: jambe(54) });

// ───────────── Se lever d'une chaise ─────────────

const ASSIS = flexion([37, 65], -72);
const LEVE = flexion([52, 50.4], -90, { angles: [86, 78] });

// ───────────── Squat ─────────────

const SQUAT_HAUT = flexion([52, 50.4], -90, { angles: [86, 78] });
const SQUAT_BAS = flexion([37, 70], -55);

// ───────────── Squat sauté ─────────────

const SAUT_ELAN = flexion([39, 66], -55, { angles: [130, 115] });
const SAUT_EN_L_AIR = debout({
  bassin: [52, 44],
  brasG: { angles: [-40, -52] },
  brasD: { angles: [-38, -50] },
  jambeG: { angles: [92, 96] },
  jambeD: { angles: [90, 94] },
});

// ───────────── Chaise contre le mur ─────────────

const ADOSSE = (bassin: Point): Pose =>
  debout({
    bassin,
    brasG: { angles: [88, 80] },
    brasD: { angles: [86, 78] },
    jambeG: { vers: [55, 90], pli: [1, -0.5] },
    jambeD: { vers: [57, 90], pli: [1, -0.5] },
  });

export const SQUATS: readonly Exercice[] = [
  {
    id: 'se-lever-de-la-chaise',
    nom: 'Se lever de la chaise',
    mouvement: 'squat',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['chaise'],
    zonesSollicitees: ['genou', 'hanche', 'cheville', 'dos'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Prends une chaise stable et assieds-toi au bord.',
      'Penche le buste, pousse dans les pieds, lève-toi.',
      'Rassieds-toi doucement, sans te laisser tomber.',
    ],
    erreursFrequentes: ['Se jeter en arrière sur la chaise.', 'Laisser les genoux rentrer.'],
    respiration: 'Souffle en te levant.',
    plusFacileId: null,
    plusDifficileId: 'demi-squat',
    animation: {
      vue: 'profil',
      decor: { type: 'chaise', x: 33, hauteur: 71, dossier: 'gauche' },
      images: [image(ASSIS, 2000), image(LEVE, 2000)],
    },
  },
  {
    id: 'squat',
    nom: 'Squat',
    mouvement: 'squat',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville', 'dos'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 12, secondesParRepetition: 3 },
    consignes: [
      'Écarte les pieds à la largeur des épaules.',
      'Descends les fesses, cuisses presque à l’horizontale.',
      'Remonte en poussant dans les talons.',
    ],
    erreursFrequentes: ['Décoller les talons.', 'Arrondir le bas du dos.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'demi-squat',
    plusDifficileId: 'squat-saute',
    animation: {
      vue: 'profil',
      images: [image(SQUAT_HAUT, 1500), image(SQUAT_BAS, 1500)],
    },
  },
  {
    id: 'squat-saute',
    nom: 'Squat sauté',
    mouvement: 'squat',
    phases: ['principal'],
    niveau: 3,
    impact: 'saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville', 'dos'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Descends en squat, les bras en arrière.',
      'Saute vers le haut en lançant les bras.',
      'Retombe en douceur et redescends aussitôt.',
    ],
    erreursFrequentes: ['Retomber jambes raides.', 'Laisser les genoux rentrer.'],
    respiration: 'Souffle en sautant.',
    plusFacileId: 'squat',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(SAUT_ELAN, 600), image(SAUT_EN_L_AIR, 500), image(SAUT_ELAN, 600)],
    },
  },
  {
    id: 'chaise-contre-le-mur',
    nom: 'Assis contre le mur',
    mouvement: 'squat',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: ['mur'],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Colle le dos au mur, pieds en avant.',
      'Glisse vers le bas, comme assis sur rien.',
      'Tiens, puis remonte en glissant.',
    ],
    erreursFrequentes: ['Descendre sous les genoux.', 'Appuyer les mains sur les cuisses.'],
    respiration: 'Respire calmement, sans bloquer.',
    plusFacileId: 'demi-squat',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      decor: { type: 'mur', x: 29, cote: 'gauche' },
      images: [image(ADOSSE([36, 70]), 4000)],
    },
  },
];
