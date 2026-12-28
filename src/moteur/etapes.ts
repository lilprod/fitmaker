/** Briques communes à la génération et au remplacement. */
import type { Cible, EntreeGenerateur, Etape, Exercice, Phase, Seance } from '../contrats';
import { verifierSeance } from './verificateur';

export type EtapeExercice = Extract<Etape, { type: 'exercice' }>;

export const REPOS_MIN = 15;
export const REPOS_MAX = 60;

export const dureeCible = (cible: Cible): number =>
  cible.type === 'duree' ? cible.secondes : cible.nombre * cible.secondesParRepetition;

export const dureeEtape = (etape: Etape): number =>
  etape.type === 'repos' ? etape.secondes : dureeCible(etape.cible);

export const dureeTotale = (etapes: readonly Etape[]): number =>
  etapes.reduce((total, etape) => total + dureeEtape(etape), 0);

/** Durée d'un passage complet, les deux côtés compris. */
export const dureePassage = (exercice: Exercice): number =>
  dureeCible(exercice.cible) * (exercice.unilateral ? 2 : 1);

/** Un passage : une étape, ou gauche puis droite. Les séries sont numérotées à la fin. */
export function creerPassage(exercice: Exercice, phase: Phase, cible: Cible = exercice.cible): EtapeExercice[] {
  const cotes = exercice.unilateral ? (['gauche', 'droite'] as const) : ([null] as const);
  return cotes.map((cote) => ({
    type: 'exercice', phase, exerciceId: exercice.id, serie: 1, series: 1, cote, cible,
  }));
}

/** Repos arrondi à 5 s, dans les bornes. */
export const ajusterRepos = (secondes: number): number =>
  Math.min(REPOS_MAX, Math.max(REPOS_MIN, Math.round(secondes / 5) * 5));

/**
 * Numérote les séries par exercice et par phase, à partir de l'étape `depuis`.
 * Les étapes précédentes, déjà vécues, restent telles quelles mais comptent.
 */
export function numeroterSeries(etapes: readonly Etape[], depuis = 0): Etape[] {
  const comptes: Record<Phase, Map<string, number>> = {
    echauffement: new Map(), principal: new Map(), retour_au_calme: new Map(),
  };
  const series = etapes.map((etape) => {
    if (etape.type === 'repos') return 0;
    const parExercice = comptes[etape.phase];
    const compte = (parExercice.get(etape.exerciceId) ?? 0) + (etape.cote === 'droite' ? 0 : 1);
    parExercice.set(etape.exerciceId, compte);
    return compte;
  });
  return etapes.map((etape, i) =>
    etape.type === 'repos' || i < depuis
      ? etape
      : { ...etape, serie: series[i]!, series: comptes[etape.phase].get(etape.exerciceId)! },
  );
}

/**
 * Dernier rempart : une séance refusée par le vérificateur ne sort jamais du moteur.
 * Une exception ici révèle un défaut du code, pas un manque du catalogue.
 */
export function garantir(seance: Seance, entree: EntreeGenerateur, depuisEtape = 0, ecourtee = false): Seance {
  const violations = verifierSeance(seance, entree, depuisEtape, ecourtee);
  if (violations.length > 0) {
    throw new Error(`Séance refusée : ${violations.map((v) => `${v.regle} ${v.message}`).join(' ; ')}`);
  }
  return seance;
}
