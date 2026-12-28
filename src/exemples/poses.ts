/** DONNÉES FACTICES : poses schématiques, non validées. Ne pas reprendre dans le catalogue. */
import type { Articulation, Pose } from '../contrats';

export const DEBOUT: Pose = {
  tete: [50, 18], cou: [50, 27], bassin: [50, 54],
  epauleG: [46, 30], coudeG: [43, 43], mainG: [42, 55],
  epauleD: [54, 30], coudeD: [57, 43], mainD: [58, 55],
  hancheG: [47, 54], genouG: [46, 73], piedG: [45, 92],
  hancheD: [53, 54], genouD: [54, 73], piedD: [55, 92],
};

export function varier(base: Pose, changements: Partial<Record<Articulation, readonly [number, number]>>): Pose {
  return { ...base, ...changements };
}
