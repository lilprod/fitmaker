/** Fentes et charnières de hanche plus exigeantes. */
import type { Exercice, Point, Pose } from '../../contrats';
import { debout, deboutDeFace, image } from '../bases';
import { polaire, profil, type Membre } from '../squelette';

const MAIN_A_LA_HANCHE = (bassin: Point): Membre => ({ vers: [bassin[0] + 1, bassin[1] - 4], pli: [-1, 0] });
const mainsAuxHanches = (bassin: Point, jambeG: Membre, jambeD: Membre, tronc = -90): Pose =>
  debout({ bassin, tronc, brasG: MAIN_A_LA_HANCHE(bassin), brasD: MAIN_A_LA_HANCHE(bassin), jambeG, jambeD });

// ───────────── Fente arrière ─────────────

const DEVANT: Membre = { vers: [56, 90], pli: [1, 0] };
const ARRIERE: Membre = { vers: [15, 85], pli: [0.6, 1] };
const FENTE_DEBOUT = mainsAuxHanches([52, 50.4], { vers: [56, 90], pli: [1, 0] }, { vers: [52, 90], pli: [1, 0] });
const FENTE_BASSE = mainsAuxHanches([38, 69], DEVANT, ARRIERE);

// ───────────── Fente sur le côté ─────────────

/** Mains sur les hanches ; un exercice unilatéral montre le pas vers la droite. */
const fenteCote = (bassin: Point, piedD: number): Pose =>
  deboutDeFace({
    bassin,
    brasG: { vers: [bassin[0] - 10, bassin[1] - 5], pli: [-1, 0] },
    brasD: { vers: [bassin[0] + 10, bassin[1] - 5], pli: [1, 0] },
    // Le pied gauche ne bouge pas : sa jambe se tend quand le bassin part.
    jambeG: { vers: [29, 90], pli: [-1, -0.3] },
    jambeD: { vers: [piedD, 90], pli: [1, -0.3] },
  });
const COTE_DEBOUT = fenteCote([33, 50.4], 37);
const COTE_PLIE = fenteCote([69, 72], 82);

// ───────────── Fente, pied sur la chaise ─────────────

/** Le pied arrière reste au même point de l'assise : seul le bassin descend. */
const bulgare = (bassin: Point, tronc: number): Pose =>
  mainsAuxHanches(bassin, { vers: [24, 73], pli: [0.3, 1] }, { vers: [62, 90], pli: [1, -0.2] }, tronc);

// ───────────── Fentes sautées ─────────────

const SAUT_DROITE = mainsAuxHanches([41, 68], { vers: [19, 85], pli: [0.6, 1] }, { vers: [60, 90], pli: [1, 0] });
const SAUT_GAUCHE = mainsAuxHanches([41, 68], { vers: [60, 90], pli: [1, 0] }, { vers: [19, 85], pli: [0.6, 1] });
const EN_L_AIR = mainsAuxHanches([42, 45], { angles: [108, 112] }, { angles: [70, 100] });

// ───────────── Pont sur une jambe ─────────────

const COU_AU_SOL: Point = [23, 86];
const pontUneJambe = (pente: number, jambeD: number): Pose =>
  profil({
    bassin: polaire(COU_AU_SOL, pente, 27),
    tronc: 180 + pente,
    tete: 180,
    brasG: { vers: [52.4, 89.5], pli: [0, 1] },
    brasD: { vers: [53.6, 89.5], pli: [0, 1] },
    jambeG: { vers: [66, 90], pli: [0, -1] },
    jambeD: { angles: [jambeD, jambeD] },
  });

// ───────────── Bascule sur une jambe ─────────────

const BRAS_PENDANTS: Membre = { angles: [90, 88] };
const APPUI_DROIT: Membre = { vers: [48, 90], pli: [1, 0] };
const BASCULE_DEBOUT = debout({ bassin: [46, 50.4], jambeG: { vers: [45, 90], pli: [1, 0] }, jambeD: APPUI_DROIT });
const BASCULE_PENCHEE = debout({
  bassin: [45, 52],
  tronc: -8,
  tete: -6,
  brasG: BRAS_PENDANTS,
  brasD: BRAS_PENDANTS,
  jambeG: { angles: [180, 180] },
  jambeD: APPUI_DROIT,
});

export const FENTES_ET_HANCHES: readonly Exercice[] = [
  {
    id: 'fente-arriere',
    nom: 'Fente arrière',
    mouvement: 'fente',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 3 },
    consignes: [
      'Fais un grand pas en arrière.',
      'Descends le genou arrière près du sol.',
      'Pousse sur le pied avant pour remonter.',
    ],
    erreursFrequentes: ['Cogner le genou au sol.', 'Laisser le genou avant rentrer.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'petite-fente-arriere',
    plusDifficileId: 'fente-pied-sur-chaise',
    animation: {
      vue: 'profil',
      images: [image(FENTE_DEBOUT, 1800), image(FENTE_BASSE, 1800)],
    },
  },
  {
    id: 'fente-sur-le-cote',
    nom: 'Fente sur le côté',
    mouvement: 'fente',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 3 },
    consignes: [
      'Debout, pose les mains sur les hanches.',
      'Fais un grand pas de côté et plie ce genou.',
      'Garde l’autre jambe tendue, le pied à plat.',
      'Pousse sur la jambe pliée pour revenir.',
    ],
    erreursFrequentes: ['Laisser le genou rentrer.', 'Décoller les pieds.'],
    respiration: 'Inspire en descendant, souffle en revenant.',
    plusFacileId: 'petite-fente-arriere',
    plusDifficileId: null,
    animation: {
      vue: 'face',
      images: [image(COTE_DEBOUT, 1800), image(COTE_PLIE, 1800)],
    },
  },
  {
    id: 'fente-pied-sur-chaise',
    nom: 'Fente, pied sur la chaise',
    mouvement: 'fente',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: ['chaise'],
    zonesSollicitees: ['genou', 'hanche', 'cheville'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Choisis une chaise stable, qui ne glisse pas.',
      'Pose le pied arrière sur la chaise, derrière toi.',
      'Descends tout droit en pliant le genou avant.',
      'Remonte en poussant dans le talon.',
    ],
    erreursFrequentes: ['Avoir le pied avant trop près.', 'Pousser avec la jambe arrière.'],
    respiration: 'Inspire en descendant, souffle en remontant.',
    plusFacileId: 'fente-arriere',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      decor: { type: 'chaise', x: 18, hauteur: 77, dossier: 'gauche' },
      images: [image(bulgare([47, 53], -88), 2000), image(bulgare([47, 64.5], -84), 2000)],
    },
  },
  {
    id: 'fentes-sautees',
    nom: 'Fentes sautées',
    mouvement: 'fente',
    phases: ['principal'],
    niveau: 3,
    impact: 'saut',
    materiel: [],
    zonesSollicitees: ['dos', 'genou', 'hanche', 'cheville'],
    unilateral: false,
    cible: { type: 'repetitions', nombre: 10, secondesParRepetition: 2 },
    consignes: [
      'Place-toi en fente, un pied devant.',
      'Saute et change de jambe en l’air.',
      'Retombe en douceur, genoux souples.',
    ],
    erreursFrequentes: ['Retomber jambes raides.', 'Cogner le genou au sol.'],
    respiration: 'Souffle à chaque saut.',
    plusFacileId: 'fente-arriere',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(SAUT_DROITE, 600), image(EN_L_AIR, 400), image(SAUT_GAUCHE, 600), image(EN_L_AIR, 400)],
    },
  },
  {
    id: 'pont-sur-une-jambe',
    nom: 'Pont sur une jambe',
    mouvement: 'charniere_hanche',
    phases: ['principal'],
    niveau: 2,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche', 'genou', 'nuque'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Sur le dos, pose un seul pied au sol.',
      'Tends l’autre jambe devant toi.',
      'Monte les fesses, puis redescends lentement.',
    ],
    erreursFrequentes: ['Laisser le bassin pencher.', 'Creuser le dos en haut.'],
    respiration: 'Souffle en montant, inspire en descendant.',
    plusFacileId: 'pont-fessier',
    plusDifficileId: 'bascule-sur-une-jambe',
    animation: {
      vue: 'profil',
      images: [image(pontUneJambe(0, -28), 2000), image(pontUneJambe(-28, -38), 2000)],
    },
  },
  {
    id: 'bascule-sur-une-jambe',
    nom: 'Bascule sur une jambe',
    mouvement: 'charniere_hanche',
    phases: ['principal'],
    niveau: 3,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche', 'genou', 'cheville'],
    unilateral: true,
    cible: { type: 'repetitions', nombre: 8, secondesParRepetition: 4 },
    consignes: [
      'Tiens-toi sur une jambe, genou souple.',
      'Penche le buste et tends l’autre jambe derrière.',
      'Redresse-toi lentement, le dos droit.',
    ],
    erreursFrequentes: ['Arrondir le dos.', 'Tourner le bassin.'],
    respiration: 'Inspire en te penchant, souffle en remontant.',
    plusFacileId: 'pont-sur-une-jambe',
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(BASCULE_DEBOUT, 2000), image(BASCULE_PENCHEE, 2000)],
    },
  },
];
