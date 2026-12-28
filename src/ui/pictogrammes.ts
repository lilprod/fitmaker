/**
 * Pictogrammes de l'interface : repos, fin de séance, choix de l'objectif.
 * Ce ne sont pas des exercices : ne pas les reprendre dans le catalogue.
 */
import type { Animation } from '../contrats';

/** Assis, le souffle soulève à peine le buste. Affiché pendant les repos. */
export const PICTO_REPOS: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 2600, pose: { tete: [42.5, 46.9], cou: [39.6, 58.6], bassin: [34, 85], epauleG: [38.2, 62.5], coudeG: [52.2, 62], mainG: [52, 75], epauleD: [39.4, 62.5], coudeD: [53.3, 61.1], mainD: [55, 74], hancheG: [33.4, 85], genouG: [50.1, 73.9], piedG: [62, 90], hancheD: [34.6, 85], genouD: [52.2, 75.5], piedD: [66, 90] } },
    { dureeMs: 2600, pose: { tete: [38.2, 46.3], cou: [37.8, 58.3], bassin: [34, 85], epauleG: [36.6, 62.2], coudeG: [50.6, 61.1], mainG: [52, 74], epauleD: [37.8, 62.2], coudeD: [51.7, 60.4], mainD: [55, 73], hancheG: [33.4, 85], genouG: [50.1, 73.9], piedG: [62, 90], hancheD: [34.6, 85], genouD: [52.2, 75.5], piedD: [66, 90] } },
  ],
};

/** Bras levés, affiché en fin de séance. */
export const PICTO_FIN: Animation = {
  vue: 'face',
  images: [
    { dureeMs: 900, pose: { tete: [50, 11.5], cou: [50, 23], bassin: [50, 51], epauleG: [44.6, 28], coudeG: [37.6, 15.9], mainG: [34.9, 3.2], epauleD: [55.4, 28], coudeD: [62.4, 15.9], mainD: [65.1, 3.2], hancheG: [46.2, 51], genouG: [43.1, 70.3], piedG: [41.4, 89.7], hancheD: [53.8, 51], genouD: [56.9, 70.3], piedD: [58.6, 89.7] } },
    { dureeMs: 900, pose: { tete: [50, 11.5], cou: [50, 23], bassin: [50, 51], epauleG: [44.6, 28], coudeG: [35.2, 17.6], mainG: [28.7, 6.3], epauleD: [55.4, 28], coudeD: [64.8, 17.6], mainD: [71.3, 6.3], hancheG: [46.2, 51], genouG: [43.1, 70.3], piedG: [41.4, 89.7], hancheD: [53.8, 51], genouD: [56.9, 70.3], piedD: [58.6, 89.7] } },
  ],
};

export const PICTO_BOUGER: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [53.2, 39], mainG: [65.8, 35.9], epauleD: [46.6, 27.4], coudeD: [38.8, 39], mainD: [41.9, 51.6], hancheG: [45.4, 50.4], genouG: [48.5, 70.2], piedG: [46, 90], hancheD: [46.6, 50.4], genouD: [66.4, 53.2], piedD: [65, 73.1] } },
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [45.9, 41.4], mainG: [54.2, 51.4], epauleD: [46.6, 27.4], coudeD: [48.1, 41.3], mainD: [56.4, 51.3], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [37.6, 39], mainG: [40.7, 51.6], epauleD: [46.6, 27.4], coudeD: [54.4, 39], mainD: [67, 35.9], hancheG: [45.4, 50.4], genouG: [65.2, 53.2], piedG: [63.8, 73.1], hancheD: [46.6, 50.4], genouD: [49.1, 70.2], piedD: [46, 90] } },
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [46.9, 41.3], mainG: [55.2, 51.3], epauleD: [46.6, 27.4], coudeD: [47.1, 41.4], mainD: [55.4, 51.4], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
  ],
};

export const PICTO_RENFORCEMENT: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 1700, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [48.8, 41], mainG: [54.5, 52.7], epauleD: [46.6, 27.4], coudeD: [50.9, 40.7], mainD: [57.4, 52], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 1100, pose: { tete: [52.3, 38.6], cou: [47.2, 49.4], bassin: [31, 71], epauleG: [44.2, 52.6], coudeG: [57.9, 55.5], mainG: [70.9, 56], epauleD: [45.4, 52.6], coudeD: [59.4, 54.1], mainD: [72.4, 53.6], hancheG: [30.4, 71], genouG: [50.4, 71.1], piedG: [44, 90], hancheD: [31.6, 71], genouD: [51.6, 70.5], piedD: [47, 90] } },
  ],
};

export const PICTO_CARDIO: Animation = {
  vue: 'face',
  images: [
    { dureeMs: 450, pose: { tete: [50, 11.5], cou: [50, 23], bassin: [50, 51], epauleG: [44.6, 28], coudeG: [42.7, 41.9], mainG: [41.7, 54.8], epauleD: [55.4, 28], coudeD: [57.3, 41.9], mainD: [58.3, 54.8], hancheG: [46.2, 51], genouG: [44.8, 70.5], piedG: [44.2, 89.9], hancheD: [53.8, 51], genouD: [55.2, 70.5], piedD: [55.8, 89.9] } },
    { dureeMs: 450, pose: { tete: [50, 13.1], cou: [50, 24.6], bassin: [50, 52.6], epauleG: [44.6, 29.6], coudeG: [33.6, 21], mainG: [25.2, 11], epauleD: [55.4, 29.6], coudeD: [66.4, 21], mainD: [74.8, 11], hancheG: [46.2, 52.6], genouG: [40.2, 71.1], piedG: [34.8, 89.9], hancheD: [53.8, 52.6], genouD: [59.8, 71.1], piedD: [65.2, 89.9] } },
  ],
};

export const PICTO_MOBILITE: Animation = {
  vue: 'face',
  images: [
    { dureeMs: 1800, pose: { tete: [50, 11.5], cou: [50, 23], bassin: [50, 51], epauleG: [44.6, 28], coudeG: [41.7, 41.7], mainG: [43.5, 54.6], epauleD: [55.4, 28], coudeD: [59, 14.5], mainD: [58.6, 1.5], hancheG: [46.2, 51], genouG: [43.1, 70.3], piedG: [41.4, 89.7], hancheD: [53.8, 51], genouD: [56.9, 70.3], piedD: [58.6, 89.7] } },
    { dureeMs: 1800, pose: { tete: [33.9, 14.9], cou: [38.6, 25.4], bassin: [50, 51], epauleG: [35.7, 32.2], coudeG: [30.9, 45.3], mainG: [30.5, 58.3], epauleD: [45.6, 27.8], coudeD: [41.7, 14.3], mainD: [32.4, 5.3], hancheG: [46.2, 51], genouG: [43.1, 70.3], piedG: [41.4, 89.7], hancheD: [53.8, 51], genouD: [56.9, 70.3], piedD: [58.6, 89.7] } },
  ],
};
