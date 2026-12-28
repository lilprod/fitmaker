/** Vibrations, aux mêmes moments que les bips. Absentes d'iOS : la séance s'en passe. */
import type { Son } from './sons';

/** Durées en ms, alternativement vibration et silence. */
const MOTIFS: Record<Son, readonly number[]> = {
  effort: [300],
  repos: [100, 100, 100],
  compte: [60],
  mi_temps: [60, 80, 60],
  fin: [200, 100, 200, 100, 400],
};

export const vibrationPossible = (): boolean => typeof navigator.vibrate === 'function';

export function vibrer(son: Son): void {
  try {
    if (vibrationPossible()) navigator.vibrate([...MOTIFS[son]]);
  } catch {
    // Pas de vibration : le texte suffit.
  }
}
