/**
 * Filtres du générateur (docs/SANTE_SECURITE.md, section 2).
 * `verificateur.ts` ne doit rien importer d'ici : il recontrôle tout à sa façon.
 */
import type {
  DateLocale, EntreeGenerateur, Exercice, Materiel, Mouvement, Niveau, SeanceRealisee, ZoneSensible,
} from '../contrats';

const JOURS_EXCLUSION = 14;

export interface Limites {
  niveauMax: Niveau;
  sansSaut: boolean;
  materiel: ReadonlySet<Materiel>;
  zones: ReadonlySet<ZoneSensible>;
  exercicesExclus: ReadonlySet<string>;
}

/** Jours écoulés de `date` à `aujourdhui`. Date illisible : 0 par défaut, donc traitée comme récente. */
export function joursDepuis(date: DateLocale, aujourdhui: DateLocale, siIllisible = 0): number {
  const jour = (d: DateLocale) => Date.parse(`${d}T00:00:00Z`) / 86_400_000;
  const ecart = jour(aujourdhui) - jour(date);
  return Number.isNaN(ecart) ? siIllisible : ecart;
}

/** Gênes signalées depuis 14 jours ou moins. */
export function genesRecentes(historique: readonly SeanceRealisee[], aujourdhui: DateLocale): SeanceRealisee['genes'] {
  return historique.filter((s) => joursDepuis(s.dateLocale, aujourdhui) <= JOURS_EXCLUSION).flatMap((s) => s.genes);
}

/**
 * R8 : zones touchées par deux gênes à 14 jours d'écart au plus, la dernière datant de
 * 14 jours au plus. L'interface propose de les déclarer sensibles.
 */
export function zonesExcluesParGenes(
  historique: readonly SeanceRealisee[],
  aujourdhui: DateLocale,
): readonly ZoneSensible[] {
  const parZone = new Map<ZoneSensible, number[]>();
  for (const { dateLocale, genes } of historique) {
    for (const { zone } of genes) {
      parZone.set(zone, [...(parZone.get(zone) ?? []), joursDepuis(dateLocale, aujourdhui)]);
    }
  }
  return [...parZone]
    .filter(([, ecarts]) => {
      const tries = ecarts.sort((a, b) => a - b);
      return tries.some((recent, i) => {
        const precedent = tries[i + 1];
        return recent <= JOURS_EXCLUSION && precedent !== undefined && precedent - recent <= JOURS_EXCLUSION;
      });
    })
    .map(([zone]) => zone);
}

export function calculerLimites({ profil, historique, dateLocale }: EntreeGenerateur): Limites {
  const prudence = profil.avisMedical === 'conseille';
  return {
    niveauMax: prudence ? 1 : profil.niveau,
    sansSaut: prudence || profil.sansSaut,
    materiel: new Set(profil.materiel),
    zones: new Set([...profil.zonesSensibles, ...zonesExcluesParGenes(historique, dateLocale)]),
    exercicesExclus: new Set(genesRecentes(historique, dateLocale).map((g) => g.exerciceId)),
  };
}

export function estAutorise(exercice: Exercice, limites: Limites): boolean {
  return (
    exercice.niveau <= limites.niveauMax &&
    !(limites.sansSaut && exercice.impact === 'saut') &&
    exercice.materiel.every((m) => limites.materiel.has(m)) &&
    !exercice.zonesSollicitees.some((z) => limites.zones.has(z)) &&
    !limites.exercicesExclus.has(exercice.id)
  );
}

/** R7. `null` : exercice pas encore choisi, qui interrompt la suite. */
export function alternanceRespectee(mouvements: readonly (Mouvement | null)[]): boolean {
  return mouvements.every((m, i) => m === null || i < 2 || m !== mouvements[i - 1] || m !== mouvements[i - 2]);
}
