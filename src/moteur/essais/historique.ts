/** Historiques d'essai pour la progression. Les volumes sont recalculés ici, sans le code du moteur. */
import type { EntreeGenerateur, Etape, Seance, SeanceRealisee } from '../../contrats';
import { genererSeance } from '..';

export const secondesDe = (e: Etape): number => {
  if (e.type === 'repos') return e.secondes;
  return e.cible.type === 'duree' ? e.cible.secondes : e.cible.nombre * e.cible.secondesParRepetition;
};
const somme = (etapes: readonly Etape[]) => etapes.reduce((t, e) => t + secondesDe(e), 0);
export const effort = (seance: Seance): number =>
  somme(seance.etapes.filter((e) => e.type === 'exercice' && e.phase === 'principal'));
/** Part de la séance passée à l'effort. */
export const part = (seance: Seance): number => effort(seance) / somme(seance.etapes);

/** « AAAA-MM-JJ », `n` jours après le 1er janvier 2026. */
export const jour = (n: number): string => new Date(Date.UTC(2026, 0, 1 + n)).toISOString().slice(0, 10);

export function reussir(e: EntreeGenerateur): Seance {
  const resultat = genererSeance(e);
  if (!resultat.ok) throw new Error(`insuffisant : ${resultat.mouvementsManquants.join()}`);
  return resultat.seance;
}

/** Séance faite en entier, sauf changement. */
export function faite(seance: Seance, dateLocale: string, changements: Partial<SeanceRealisee> = {}): SeanceRealisee {
  const id = `${seance.id}/${dateLocale}`;
  return {
    id, seance: { ...seance, id }, dateLocale, statut: 'terminee', actifSecondes: 600,
    resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'faite' })),
    ressenti: 'bien', genes: [], ...changements,
  };
}
