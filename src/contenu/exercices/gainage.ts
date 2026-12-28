/** Gainage : à quatre pattes, en planche, sur le côté. */
import type { Exercice, Point, Pose } from '../../contrats';
import { image } from '../bases';
import { LONGUEURS, polaire, profil, type Membre } from '../squelette';
import { enPlanche, MAIN_AU_SOL } from './pompes';

// ───────────── Quatre pattes ─────────────

const APPUI: Membre = { vers: [67, 90], pli: [-1, 0] };
const GENOU_POSE: Membre = { points: [[45, 89], [25, 89]] };
const quatrePattes = (brasD: Membre, jambeG: Membre): Pose =>
  profil({ bassin: [44, 70], tronc: -13, tete: -6, brasG: APPUI, brasD, jambeG, jambeD: GENOU_POSE });

// ───────────── Planches ─────────────

const AVANT_BRAS_AU_SOL: Membre = { points: [[76.5, 89], [89.5, 89.5]] };
const PLANCHE = enPlanche([14, 85], 9, AVANT_BRAS_AU_SOL, { tete: 5 });

const JAMBE_LEVEE: Membre = { angles: [196, 196] };
const HAUTE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8 });
const HAUTE_DROITE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8, jambeD: JAMBE_LEVEE });
const HAUTE_GAUCHE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8, jambeG: JAMBE_LEVEE });

const GENOU_REPLIE: Membre = { angles: [42, 168] };
const GRIMPE_DROITE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8, jambeD: GENOU_REPLIE });
const GRIMPE_GAUCHE = enPlanche([17, 85], 20.5, MAIN_AU_SOL, { tete: 8, jambeG: GENOU_REPLIE });

// ───────────── Sur le côté ─────────────

/**
 * Appui sur le bras droit, face à nous, la tête à droite, le bras gauche levé vers le plafond.
 * `pente` : montée de la ligne du corps. Épaules et hanches sont l'une au-dessus de l'autre.
 * `surLaMain` : bras d'appui tendu ; sinon, avant-bras au sol.
 */
function surLeCote(
  bassin: Point,
  pente: number,
  jambeG: readonly [Point, Point],
  jambeD: readonly [Point, Point],
  surLaMain = false,
): Pose {
  const axe = -pente;
  const cou = polaire(bassin, axe, LONGUEURS.tronc);
  const poitrine = polaire(cou, axe + 180, 3);
  const epauleD = polaire(poitrine, axe + 90, 8);
  const epauleG = polaire(poitrine, axe - 90, 7);
  const coudeG = polaire(epauleG, -92, LONGUEURS.bras);
  const coudeD: Point = surLaMain ? [epauleD[0] + 0.5, (epauleD[1] + 89.5) / 2] : [epauleD[0] + 1, 89];
  const mainD: Point = surLaMain ? [epauleD[0] + 1, 89.5] : [coudeD[0] + 11, 89.5];
  const r = ([x, y]: Point): Point => [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
  return {
    tete: r(polaire(cou, axe - 8, LONGUEURS.cou)),
    cou: r(cou),
    bassin: r(bassin),
    epauleG: r(epauleG),
    coudeG: r(coudeG),
    mainG: r(polaire(coudeG, -88, LONGUEURS.avantBras)),
    epauleD: r(epauleD),
    coudeD: r(coudeD),
    mainD: r(mainD),
    hancheG: r(polaire(bassin, axe - 90, 3.5)),
    genouG: jambeG[0],
    piedG: jambeG[1],
    hancheD: r(polaire(bassin, axe + 90, 3.5)),
    genouD: jambeD[0],
    piedD: jambeD[1],
  };
}

const COTE_GENOUX_BAS = surLeCote([42, 85], 12, [[23, 85], [12, 77]], [[23, 89], [11, 83]]);
const COTE_GENOUX_HAUT = surLeCote([41, 79], 29, [[24, 86], [13, 79]], [[23, 89], [11, 83]]);
const COTE_BAS = surLeCote([50, 82], 14, [[31, 84], [12, 85]], [[31, 87], [12, 89]], true);
const COTE_HAUT = surLeCote([47, 70], 29, [[29.5, 78], [12, 85]], [[30, 80], [12.5, 89]], true);

export const GAINAGE: readonly Exercice[] = [
  {
    id: 'quatre-pattes-bras-et-jambe',
    nom: 'Quatre pattes, bras et jambe',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'genou', 'nuque'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Mets-toi à quatre pattes, le regard vers le sol.',
      'Tends un bras devant et la jambe opposée derrière.',
      'Repose-les doucement, puis change de côté.',
    ],
    erreursFrequentes: ['Lever la jambe trop haut.', 'Laisser le bassin tourner.'],
    respiration: 'Souffle en tendant, inspire en revenant.',
    plusFacileId: 'bras-jambe-opposes',
    plusDifficileId: 'planche',
    animation: {
      vue: 'profil',
      images: [
        image(quatrePattes(APPUI, GENOU_POSE), 1500),
        image(quatrePattes({ angles: [-4, -4] }, { angles: [184, 184] }), 2000),
      ],
    },
  },
  {
    id: 'planche',
    nom: 'Planche',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'dos', 'nuque', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Appuie-toi sur les avant-bras et les pointes.',
      'Tiens le corps droit, des épaules aux talons.',
      'Serre le ventre et les fesses.',
    ],
    erreursFrequentes: ['Creuser le dos.', 'Lever les fesses.'],
    respiration: 'Respire lentement, sans bloquer.',
    plusFacileId: 'planche-sur-les-genoux',
    plusDifficileId: 'planche-haute-jambe-levee',
    animation: { vue: 'profil', images: [image(PLANCHE, 4000)] },
  },
  {
    id: 'planche-haute-jambe-levee',
    nom: 'Planche, une jambe levée',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'nuque', 'cheville'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Place-toi en planche, bras tendus.',
      'Lève un pied, tiens un instant, repose.',
      'Change de jambe sans bouger le bassin.',
    ],
    erreursFrequentes: ['Creuser le dos.', 'Balancer les hanches.'],
    respiration: 'Souffle en levant la jambe.',
    plusFacileId: 'planche',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(HAUTE, 1000), image(HAUTE_DROITE, 1500), image(HAUTE, 1000), image(HAUTE_GAUCHE, 1500)],
    },
  },
  {
    id: 'planche-sur-le-cote-genoux',
    nom: 'Planche de côté, sur les genoux',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'dos', 'hanche', 'genou', 'nuque'],
    unilateral: true,
    cible: { type: 'duree', secondes: 20 },
    consignes: [
      'Allonge-toi sur le côté, appuyé sur l’avant-bras.',
      'Plie les genoux, pose-les au sol.',
      'Monte les hanches et lève l’autre bras.',
    ],
    erreursFrequentes: ['Laisser tomber les hanches.', 'Avoir le coude loin de l’épaule.'],
    respiration: 'Respire calmement pendant la posture.',
    plusFacileId: 'planche-sur-les-genoux',
    plusDifficileId: 'planche-sur-le-cote',
    animation: {
      vue: 'face',
      images: [image(COTE_GENOUX_BAS, 1500), image(COTE_GENOUX_HAUT, 4000)],
    },
  },
  {
    id: 'planche-sur-le-cote',
    nom: 'Planche de côté',
    mouvement: 'gainage',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'nuque', 'cheville'],
    unilateral: true,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Sur le côté, appuie-toi sur une main.',
      'Garde les jambes tendues, un pied sur l’autre.',
      'Monte les hanches et lève l’autre bras.',
    ],
    erreursFrequentes: ['Laisser tomber les hanches.', 'Placer la main loin de l’épaule.'],
    respiration: 'Respire calmement pendant la posture.',
    plusFacileId: 'planche-sur-le-cote-genoux',
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [image(COTE_BAS, 1500), image(COTE_HAUT, 4000)],
    },
  },
  {
    id: 'grimpeur-lent',
    nom: 'Grimpeur lent',
    mouvement: 'cardio',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville', 'nuque'],
    unilateral: false,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Place-toi en planche, bras tendus.',
      'Ramène un genou vers la poitrine, puis repose.',
      'Alterne les jambes, un pied après l’autre.',
    ],
    erreursFrequentes: ['Monter les fesses.', 'Avancer les épaules trop loin.'],
    respiration: 'Souffle à chaque genou ramené.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(GRIMPE_DROITE, 600), image(HAUTE, 600), image(GRIMPE_GAUCHE, 600), image(HAUTE, 600)],
    },
  },
];
