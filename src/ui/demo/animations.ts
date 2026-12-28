/** Poses d'illustration pour la démonstration et les maquettes. Non validées : pas un catalogue. */
import type { Animation } from '../../contrats';

export const SQUAT: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 1700, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [48.8, 41], mainG: [54.5, 52.7], epauleD: [46.6, 27.4], coudeD: [50.9, 40.7], mainD: [57.4, 52], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 1100, pose: { tete: [52.3, 38.6], cou: [47.2, 49.4], bassin: [31, 71], epauleG: [44.2, 52.6], coudeG: [57.9, 55.5], mainG: [70.9, 56], epauleD: [45.4, 52.6], coudeD: [59.4, 54.1], mainD: [72.4, 53.6], hancheG: [30.4, 71], genouG: [50.4, 71.1], piedG: [44, 90], hancheD: [31.6, 71], genouD: [51.6, 70.5], piedD: [47, 90] } },
  ],
};

export const FENTE: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 1700, pose: { tete: [52, 11.4], cou: [52, 23.4], bassin: [52, 50.4], epauleG: [51.4, 27.4], coudeG: [53.3, 41.3], mainG: [63.3, 49.6], epauleD: [52.6, 27.4], coudeD: [49.7, 41.1], mainD: [57.7, 51.3], hancheG: [51.4, 50.4], genouG: [54, 70.2], piedG: [51, 90], hancheD: [52.6, 50.4], genouD: [56, 70.1], piedD: [54, 90] } },
    { dureeMs: 1200, pose: { tete: [45.4, 27.4], cou: [43.8, 39.3], bassin: [40, 66], epauleG: [42.6, 43.2], coudeG: [50.8, 54.6], mainG: [62.9, 49.7], epauleD: [43.8, 43.2], coudeD: [34.4, 53.6], mainD: [40.9, 64.9], hancheG: [39.4, 66], genouG: [27.6, 82.2], piedG: [8, 86], hancheD: [40.6, 66], genouD: [60, 70.9], piedD: [54, 90] } },
  ],
};

export const POMPES: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 1700, pose: { tete: [81, 58.4], cou: [70.2, 63.7], bassin: [47.6, 78.4], epauleG: [66.3, 65.9], coudeG: [61.2, 78.9], mainG: [68, 90], epauleD: [67.5, 65.9], coudeD: [62.9, 79.1], mainD: [70, 90], hancheG: [47, 78.4], genouG: [30, 89], piedG: [11, 82.8], hancheD: [48.2, 78.4], genouD: [31.2, 89], piedD: [12.7, 81.5] } },
    { dureeMs: 1100, pose: { tete: [88.4, 77.2], cou: [76.5, 78.8], bassin: [50, 84], epauleG: [72, 79.6], coudeG: [58.1, 81.6], mainG: [68, 90], epauleD: [73.2, 79.6], coudeD: [59.5, 82.4], mainD: [70, 90], hancheG: [49.4, 84], genouG: [30.1, 89.2], piedG: [11.3, 82.3], hancheD: [50.6, 84], genouD: [31.3, 89.2], piedD: [13, 81] } },
  ],
};

export const PONT: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 1500, pose: { tete: [9, 85.6], cou: [21, 86], bassin: [48, 86], epauleG: [24.4, 86], coudeG: [38.4, 86.5], mainG: [51.4, 87.4], epauleD: [25.6, 86], coudeD: [39.6, 86.5], mainD: [52.6, 87.4], hancheG: [47.4, 86], genouG: [61.9, 72.2], piedG: [71, 90], hancheD: [48.6, 86], genouD: [63.3, 72.5], piedD: [73, 90] } },
    { dureeMs: 1300, pose: { tete: [9.1, 86.9], cou: [21.1, 86.5], bassin: [44.5, 73], epauleG: [24, 84.5], coudeG: [36.8, 90.2], mainG: [49.7, 91.1], epauleD: [25.2, 84.5], coudeD: [38, 90.2], mainD: [50.9, 91.1], hancheG: [43.9, 73], genouG: [63.8, 71.3], piedG: [71, 90], hancheD: [45.1, 73], genouD: [65.1, 71.6], piedD: [73, 90] } },
  ],
};

export const PLANCHE: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 4000, pose: { tete: [85.3, 68.7], cou: [73.4, 70.4], bassin: [47, 76], epauleG: [68.9, 71.2], coudeG: [68.4, 85.2], mainG: [81.4, 85.7], epauleD: [70.1, 71.2], coudeD: [70.6, 85.2], mainD: [83.6, 85.2], hancheG: [46.4, 76], genouG: [26.8, 80.2], piedG: [7.6, 85.7], hancheD: [47.6, 76], genouD: [28, 80.2], piedD: [8.6, 85] } },
  ],
};

export const MARCHE: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [53.2, 39], mainG: [65.8, 35.9], epauleD: [46.6, 27.4], coudeD: [38.8, 39], mainD: [41.9, 51.6], hancheG: [45.4, 50.4], genouG: [48.5, 70.2], piedG: [46, 90], hancheD: [46.6, 50.4], genouD: [66.4, 53.2], piedD: [65, 73.1] } },
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [45.9, 41.4], mainG: [54.2, 51.4], epauleD: [46.6, 27.4], coudeD: [48.1, 41.3], mainD: [56.4, 51.3], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [37.6, 39], mainG: [40.7, 51.6], epauleD: [46.6, 27.4], coudeD: [54.4, 39], mainD: [67, 35.9], hancheG: [45.4, 50.4], genouG: [65.2, 53.2], piedG: [63.8, 73.1], hancheD: [46.6, 50.4], genouD: [49.1, 70.2], piedD: [46, 90] } },
    { dureeMs: 520, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [46.9, 41.3], mainG: [55.2, 51.3], epauleD: [46.6, 27.4], coudeD: [47.1, 41.4], mainD: [55.4, 51.4], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
  ],
};

export const CERCLES: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 700, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [42, 41], mainG: [38.9, 53.6], epauleD: [46.6, 27.4], coudeD: [46.6, 41.4], mainD: [46.6, 54.4], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 700, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [59, 30.8], mainG: [71.6, 33.9], epauleD: [46.6, 27.4], coudeD: [60.6, 27.4], mainD: [73.6, 27.4], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 700, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [48.8, 13.8], mainG: [51.9, 1.2], epauleD: [46.6, 27.4], coudeD: [46.6, 13.4], mainD: [46.6, 0.4], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
    { dureeMs: 700, pose: { tete: [46, 11.4], cou: [46, 23.4], bassin: [46, 50.4], epauleG: [45.4, 27.4], coudeG: [31.8, 24], mainG: [19.2, 20.9], epauleD: [46.6, 27.4], coudeD: [32.6, 27.4], mainD: [19.6, 27.4], hancheG: [45.4, 50.4], genouG: [48, 70.2], piedG: [45, 90], hancheD: [46.6, 50.4], genouD: [49.6, 70.2], piedD: [47, 90] } },
  ],
};

export const ENFANT: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 4000, pose: { tete: [67.7, 71.8], cou: [55.8, 70.1], bassin: [30, 78], epauleG: [51.4, 71.3], coudeG: [63.2, 78.8], mainG: [80, 90], epauleD: [52.6, 71.3], coudeD: [64.6, 78.5], mainD: [83, 90], hancheG: [29.4, 78], genouG: [46.4, 88.6], piedG: [26.4, 89.3], hancheD: [30.6, 78], genouD: [48.3, 87.4], piedD: [28.3, 88.1] } },
  ],
};

export const CHAT: Animation = {
  vue: 'profil',
  images: [
    { dureeMs: 2200, pose: { tete: [80, 76], cou: [71, 65], dos: [53, 58], bassin: [35, 69], epauleG: [68, 67], coudeG: [66.5, 77], mainG: [66, 90], epauleD: [68, 67], coudeD: [67.5, 77], mainD: [68, 90], hancheG: [35, 69], genouG: [33, 88], piedG: [14, 89.5], hancheD: [35, 69], genouD: [34, 88], piedD: [15, 89.5] } },
    { dureeMs: 2200, pose: { tete: [82, 57], cou: [71, 64], dos: [53, 72], bassin: [35, 67], epauleG: [68, 66], coudeG: [66.5, 77], mainG: [66, 90], epauleD: [68, 66], coudeD: [67.5, 77], mainD: [68, 90], hancheG: [35, 67], genouG: [33, 88], piedG: [14, 89.5], hancheD: [35, 67], genouD: [34, 88], piedD: [15, 89.5] } },
  ],
};
