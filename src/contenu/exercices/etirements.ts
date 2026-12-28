/** Retour au calme : mollet, cuisse, dos. */
import type { Exercice, Point, Pose } from '../../contrats';
import { debout, image } from '../bases';
import { profil, type Membre } from '../squelette';

// ───────────── Mollet au mur ─────────────

const MAIN_AU_MUR: Membre = { vers: [74, 34], pli: [-0.3, 1] };
const mollet = (bassin: Point, tronc: number): Pose =>
  debout({
    bassin,
    tronc,
    brasG: MAIN_AU_MUR,
    brasD: MAIN_AU_MUR,
    jambeG: { vers: [57, 90], pli: [1, -0.3] },
    jambeD: { vers: [29, 90], pli: [1, -0.3] },
  });

// ───────────── Avant de la cuisse ─────────────

const APPUI: Membre = { vers: [47, 90], pli: [1, 0] };
const MAIN_G_AU_MUR: Membre = { vers: [68.5, 34], pli: [-0.3, 1] };
const CUISSE_DEPART = debout({ brasG: MAIN_G_AU_MUR, jambeG: APPUI });
// À mi-chemin : sans elle, la jambe passerait par l'avant.
const CUISSE_MONTE = debout({
  brasG: MAIN_G_AU_MUR,
  brasD: { angles: [112, 112] },
  jambeG: APPUI,
  jambeD: { angles: [98, 180] },
});
const CUISSE_TENUE = debout({
  brasG: MAIN_G_AU_MUR,
  brasD: { vers: [35, 51], pli: [-1, 0] },
  jambeG: APPUI,
  jambeD: { angles: [106, 250] },
});

// ───────────── Posture de l'enfant ─────────────

const JAMBE_REPLIEE: Membre = { points: [[57, 89], [37, 89]] };
const ASSIS_SUR_LES_TALONS = profil({
  bassin: [40, 78],
  brasG: { vers: [48, 79], pli: [-1, 0] },
  brasD: { vers: [49, 79], pli: [-1, 0] },
  jambeG: JAMBE_REPLIEE,
  jambeD: JAMBE_REPLIEE,
});
const ENFANT = profil({
  bassin: [40, 78],
  tronc: 13,
  tete: 8,
  brasG: { vers: [87, 90], pli: [0, -1] },
  brasD: { vers: [87, 90], pli: [0, -1] },
  jambeG: JAMBE_REPLIEE,
  jambeD: JAMBE_REPLIEE,
});

// ───────────── Genoux contre la poitrine ─────────────

const genouxPlies = (cuisse: number, tibia: number, main: Point): Pose =>
  profil({
    bassin: [52, 86],
    tronc: 180,
    brasG: { vers: main, pli: [0, 1] },
    brasD: { vers: main, pli: [0, 1] },
    jambeG: { angles: [cuisse, tibia] },
    jambeD: { angles: [cuisse, tibia] },
  });

export const ETIREMENTS: readonly Exercice[] = [
  {
    id: 'etirement-du-mollet-au-mur',
    nom: 'Étirement du mollet au mur',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['mur'],
    zonesSollicitees: ['cheville', 'genou', 'hanche', 'epaule', 'poignet'],
    unilateral: true,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Pose les mains au mur et recule une jambe.',
      'Garde le talon arrière au sol.',
      'Plie le genou avant jusqu’à sentir le mollet.',
    ],
    erreursFrequentes: ['Décoller le talon arrière.', 'Donner des à-coups.'],
    respiration: 'Souffle longuement.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      decor: { type: 'mur', x: 77.5, cote: 'droite' },
      images: [image(mollet([43, 54], -78), 3000), image(mollet([50, 57], -68), 4000)],
    },
  },
  {
    id: 'etirement-avant-de-cuisse',
    nom: 'Étirement avant de la cuisse',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['mur'],
    zonesSollicitees: ['genou', 'hanche', 'cheville', 'epaule', 'poignet', 'dos'],
    unilateral: true,
    cible: { type: 'duree', secondes: 30 },
    consignes: [
      'Tiens-toi au mur d’une main.',
      'Attrape ta cheville derrière toi, genou vers le sol.',
      'Serre les fesses, sans creuser le dos.',
    ],
    erreursFrequentes: ['Tirer fort sur la cheville.', 'Écarter le genou sur le côté.'],
    respiration: 'Respire lentement.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      decor: { type: 'mur', x: 72, cote: 'droite' },
      images: [
        image(CUISSE_DEPART, 800),
        image(CUISSE_MONTE, 800),
        image(CUISSE_TENUE, 5000),
        image(CUISSE_MONTE, 800),
      ],
    },
  },
  {
    id: 'posture-de-l-enfant',
    nom: 'Dos relâché, assis sur les talons',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: ['tapis'],
    zonesSollicitees: ['genou', 'hanche', 'cheville', 'epaule', 'poignet', 'dos'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'À genoux sur le tapis, assieds-toi sur les talons.',
      'Penche-toi et glisse les mains loin devant.',
      'Laisse le dos et la tête se reposer.',
    ],
    erreursFrequentes: ['Forcer les fesses vers les talons.', 'Retenir sa respiration.'],
    respiration: 'Respire lentement dans le dos.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(ASSIS_SUR_LES_TALONS, 2500), image(ENFANT, 5000)],
    },
  },
  {
    id: 'genoux-contre-la-poitrine',
    nom: 'Genoux vers la poitrine',
    mouvement: 'etirement',
    phases: ['retour_au_calme'],
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    zonesSollicitees: ['dos', 'hanche', 'genou'],
    unilateral: false,
    cible: { type: 'duree', secondes: 40 },
    consignes: [
      'Allonge-toi sur le dos, genoux pliés.',
      'Ramène les genoux vers toi avec les mains.',
      'Relâche le dos et reste là.',
    ],
    erreursFrequentes: ['Décoller la tête.', 'Tirer trop fort.'],
    respiration: 'Souffle en ramenant les genoux.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: {
      vue: 'profil',
      images: [image(genouxPlies(-84, 20, [50, 74]), 2500), image(genouxPlies(-124, -6, [42, 70]), 5000)],
    },
  },
];
