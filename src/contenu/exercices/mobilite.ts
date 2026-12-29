/** Mobilité : remuer doucement les grandes articulations. */
import type { Exercice, Point, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import { polaire, profil, type Membre } from '../squelette';
import { enPlanche, MAIN_AU_SOL } from './pompes';

// ───────────── À quatre pattes ─────────────

const APPUI: Membre = { vers: [67, 90], pli: [-1, 0] };
const GENOU_POSE: Membre = { points: [[45, 89], [25, 89]] };
const BASSIN: Point = [44, 70];

const quatrePattes = (tete: number, brasD: Membre = APPUI): Pose =>
  profil({ bassin: BASSIN, tronc: -13, tete, brasG: APPUI, brasD, jambeG: GENOU_POSE, jambeD: GENOU_POSE });
const dosCourbe = (dos: Point, cou: Point, tete: number): Pose =>
  profil({
    bassin: BASSIN,
    tete,
    courbure: { dos, cou },
    brasG: APPUI,
    brasD: APPUI,
    jambeG: GENOU_POSE,
    jambeD: GENOU_POSE,
  });
const DOS_PLAT = quatrePattes(-6);
const DOS_ROND = dosCourbe([55.5, 59], [66.5, 66], 62);
const DOS_CREUX = dosCourbe([57, 74], [69.5, 64], -52);

const BRAS_SOUS_LE_BUSTE = quatrePattes(20, { points: [[60, 77], [48, 83]] });
const BRAS_AU_PLAFOND = quatrePattes(-42, { angles: [-94, -90] });

// ───────────── Cercles des bras ─────────────

const cercle = (angle: number): Pose =>
  debout({ brasG: { angles: [angle + 4, angle + 4] }, brasD: { angles: [angle, angle] } });

// ───────────── Genou qui s'ouvre ─────────────

const HANCHES: { brasG: Membre; brasD: Membre } = {
  brasG: { vers: [40, 45], pli: [-1, 0] },
  brasD: { vers: [60, 45], pli: [1, 0] },
};
const SUR_DEUX_PIEDS = deboutDeFace(HANCHES);
const GENOU_DEVANT = deboutDeFace({ ...HANCHES, jambeD: { points: [[56, 58], [56, 76]] } });
const GENOU_OUVERT = deboutDeFace({ ...HANCHES, jambeD: { points: [[73, 55], [68, 73.5]] } });

// ───────────── Balancé de jambe ─────────────

// De face : c’est la vue qui montre un mur placé sur le côté. La jambe libre part vers
// l’extérieur puis croise devant, et ne va jamais jusqu’au mur. Vue un peu raccourcie,
// elle passe au-dessus du sol au lieu de le racler.
const jambeLibre = (angle: number): Membre => {
  const hanche: Point = [54.5, 50.2];
  return { points: [polaire(hanche, angle, 19), polaire(hanche, angle, 38)] };
};
const balance = (angle: number): Pose =>
  deboutDeFace({
    bassin: [50, 50.2],
    brasG: { vers: [24, 33], pli: [0, 1] },
    brasD: { vers: [61, 49], pli: [1, 0] },
    jambeG: { vers: [46, 90], pli: [-1, 0] },
    jambeD: jambeLibre(angle),
  });

// ───────────── Marche sur les mains ─────────────

const PIEDS: Membre = { vers: [21, 90], pli: [1, -0.2] };
const HAUT = debout({ bassin: [21, 50.4], jambeG: PIEDS, jambeD: PIEDS });
const PLIE = profil({
  bassin: [21, 52],
  tronc: 58,
  tete: 62,
  brasG: { vers: [44, 90], pli: [-1, 0] },
  brasD: { vers: [44, 90], pli: [-1, 0] },
  jambeG: PIEDS,
  jambeD: PIEDS,
});
const ALLONGE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8 });

export const MOBILITE: readonly Exercice[] = [
  {
    id: 'dos-rond-dos-creux-a-quatre-pattes',
    nom: 'À quatre pattes, dos rond et creux',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['poignet', 'epaule', 'genou', 'dos', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 5 },
    consignes: [
      'Mets-toi à quatre pattes, mains sous les épaules.',
      'Arrondis le dos et baisse la tête, doucement.',
      'Creuse un peu le dos et regarde devant toi.',
    ],
    erreursFrequentes: ['Aller trop vite.', 'Casser la nuque en arrière.'],
    respiration: 'Souffle en arrondissant, inspire en creusant.',
    plusFacileId: 'dos-rond-dos-droit',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(DOS_PLAT, 1500), image(DOS_ROND, 2000), image(DOS_PLAT, 1500), image(DOS_CREUX, 2000)],
    },
  },
  {
    id: 'bras-au-plafond-a-quatre-pattes',
    nom: 'À quatre pattes, bras au plafond',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['poignet', 'epaule', 'genou', 'dos', 'nuque'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 6, secondesParRepetition: 5 },
    consignes: [
      'Mets-toi à quatre pattes.',
      'Glisse un bras sous ton buste, doucement.',
      'Puis lève-le vers le plafond en le suivant des yeux.',
    ],
    erreursFrequentes: ['Forcer sur la nuque.', 'Laisser le bassin partir sur le côté.'],
    respiration: 'Inspire en levant le bras, souffle en le glissant.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(DOS_PLAT, 1200), image(BRAS_SOUS_LE_BUSTE, 1800), image(BRAS_AU_PLAFOND, 2000)],
    },
  },
  {
    id: 'cercles-des-bras',
    nom: 'Grands cercles des bras',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Tends les bras le long du corps.',
      'Fais de grands cercles lents avec les deux bras.',
      'Garde le buste droit et immobile.',
    ],
    erreursFrequentes: ['Creuser le bas du dos.', 'Aller trop vite.'],
    respiration: 'Inspire en montant, souffle en descendant.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(cercle(90), 700), image(cercle(0), 700), image(cercle(-90), 700), image(cercle(-192), 700)],
    },
  },
  {
    id: 'genou-leve-qui-s-ouvre',
    nom: 'Genou levé, puis ouvert',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['hanche', 'genou', 'cheville'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 6, secondesParRepetition: 5 },
    consignes: [
      'Pose les mains sur les hanches.',
      'Lève un genou devant toi.',
      'Ouvre-le sur le côté, puis repose le pied.',
      'Tiens-toi à un meuble si tu vacilles.',
    ],
    erreursFrequentes: ['Pencher le buste.', 'Lancer le genou.'],
    respiration: 'Respire normalement, sans bloquer.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [
        image(SUR_DEUX_PIEDS, 1200),
        image(GENOU_DEVANT, 1500),
        image(GENOU_OUVERT, 1500),
        image(GENOU_DEVANT, 1200),
      ],
    },
  },
  {
    id: 'balance-de-jambe-au-mur',
    nom: 'Balancé de jambe au mur',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['mur'],
    zonesSollicitees: ['hanche', 'genou', 'cheville', 'dos', 'epaule', 'poignet'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Mets-toi de côté au mur et tiens-le d’une main.',
      'Balance l’autre jambe sur le côté, puis croise devant.',
      'Garde le buste droit, sans forcer.',
    ],
    erreursFrequentes: ['Lancer la jambe trop haut.', 'Pencher le buste.'],
    respiration: 'Respire normalement, sans bloquer.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'face',
      decor: { type: 'mur', x: 22, cote: 'gauche' },
      images: [image(balance(56), 1200), image(balance(112), 1200)],
    },
  },
  {
    id: 'marche-sur-les-mains',
    nom: 'Marche sur les mains',
    mouvement: 'mobilite',
    phases: ['echauffement', 'principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville', 'nuque'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 6, secondesParRepetition: 8 },
    consignes: [
      'Debout, penche-toi et pose les mains au sol.',
      'Avance les mains jusqu’à la planche.',
      'Recule les mains vers les pieds et redresse-toi.',
    ],
    erreursFrequentes: ['Creuser le dos en planche.', 'Forcer pour garder les jambes tendues.'],
    respiration: 'Respire à chaque pas des mains.',
    plusFacileId: 'dos-rond-dos-droit',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(HAUT, 1500), image(PLIE, 1500), image(ALLONGE, 2000), image(PLIE, 1500)],
    },
  },
];
