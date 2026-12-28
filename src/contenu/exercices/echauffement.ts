import type { Exercice, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import type { Membre } from '../squelette';

// ───────────── Marche sur place ─────────────

const GENOU_HAUT: Membre = { angles: [8, 96] };
const BRAS_DEVANT: Membre = { angles: [50, -15] };
const BRAS_DERRIERE: Membre = { angles: [128, 78] };

const MARCHE_APPUI = debout();
const MARCHE_DROITE = debout({ jambeD: GENOU_HAUT, brasG: BRAS_DEVANT, brasD: BRAS_DERRIERE });
const MARCHE_GAUCHE = debout({ jambeG: GENOU_HAUT, brasD: BRAS_DEVANT, brasG: BRAS_DERRIERE });

// ───────────── Montées de bras ─────────────

const brasOuverts = (angleGauche: number, avantBras = angleGauche): Pose =>
  deboutDeFace({
    brasG: { angles: [angleGauche, avantBras] },
    brasD: { angles: [180 - angleGauche, 180 - avantBras] },
  });

// ───────────── Inclinaisons sur les côtés ─────────────

const mainsAuxHanches = (tronc: number): Pose =>
  deboutDeFace({
    tronc,
    brasG: { vers: [39.8, 45], pli: [-1, 0] },
    brasD: { vers: [60.2, 45], pli: [1, 0] },
  });

// ───────────── Boxe dans le vide ─────────────

const GARDE: Membre = { angles: [32, -78] };
const GARDE_PROCHE: Membre = { angles: [52, -70] };
const COUP: Membre = { angles: [2, -2] };
const boxe = (brasG: Membre, brasD: Membre): Pose =>
  debout({
    bassin: [46, 51.6],
    brasG,
    brasD,
    jambeG: { vers: [56, 90], pli: [1, 0] },
    jambeD: { vers: [37, 90], pli: [1, 0] },
  });
const BOXE_GARDE = boxe(GARDE, GARDE_PROCHE);

export const ECHAUFFEMENT: readonly Exercice[] = [
  {
    id: 'marche-sur-place',
    nom: 'Marche sur place',
    mouvement: 'cardio',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 60 },
    consignes: [
      'Marche sur place, à ton rythme.',
      'Monte les genoux aussi haut que tu veux.',
      'Balance les bras et regarde devant toi.',
    ],
    erreursFrequentes: ['Taper les pieds au sol.', 'Se pencher en arrière.'],
    respiration: 'Respire normalement, sans bloquer.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [
        image(MARCHE_DROITE, 500),
        image(MARCHE_APPUI, 500),
        image(MARCHE_GAUCHE, 500),
        image(MARCHE_APPUI, 500),
      ],
    },
  },
  {
    id: 'montees-de-bras',
    nom: 'Montées de bras',
    mouvement: 'mobilite',
    phases: ['echauffement'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule'],
    unilateral: false,
    cible: { type: 'duree', secondes: 45 },
    consignes: [
      'Monte les bras par les côtés, au-dessus de la tête.',
      'Redescends-les lentement jusqu’aux cuisses.',
      'Garde les épaules loin des oreilles.',
    ],
    erreursFrequentes: ['Hausser les épaules.', 'Creuser le bas du dos.'],
    respiration: 'Inspire en montant, souffle en descendant.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [
        image(deboutDeFace(), 1000),
        image(brasOuverts(180), 1000),
        image(brasOuverts(-110), 1000),
        image(brasOuverts(180), 1000),
      ],
    },
  },
  {
    id: 'inclinaisons-sur-les-cotes',
    nom: 'Inclinaisons sur les côtés',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos'],
    unilateral: false,
    cible: { type: 'duree', secondes: 60 },
    consignes: [
      'Pose les mains sur les hanches, pieds écartés.',
      'Penche le haut du corps d’un côté, doucement.',
      'Reviens au milieu, puis change de côté.',
    ],
    erreursFrequentes: ['Se pencher en avant.', 'Forcer pour descendre plus bas.'],
    respiration: 'Souffle en te penchant.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [
        image(mainsAuxHanches(-90), 1500),
        image(mainsAuxHanches(-112), 1500),
        image(mainsAuxHanches(-90), 1500),
        image(mainsAuxHanches(-68), 1500),
      ],
    },
  },
  {
    id: 'boxe-dans-le-vide',
    nom: 'Boxe dans le vide',
    mouvement: 'cardio',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule'],
    unilateral: false,
    cible: { type: 'duree', secondes: 45 },
    consignes: [
      'Place un pied devant, les poings près du menton.',
      'Lance un poing devant toi, puis l’autre.',
      'Garde le coude un peu souple au bout.',
    ],
    erreursFrequentes: ['Tendre le coude d’un coup sec.', 'Hausser les épaules.'],
    respiration: 'Souffle à chaque coup de poing.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [
        image(BOXE_GARDE, 350),
        image(boxe(GARDE, COUP), 350),
        image(BOXE_GARDE, 350),
        image(boxe(COUP, GARDE_PROCHE), 350),
      ],
    },
  },
];
