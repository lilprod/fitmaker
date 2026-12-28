/** Ce qui entoure « J'ai mal » : la suite à proposer et ce qu'il faut retenir. Sans effet de bord. */
import type {
  EntreeGenerateur, EtatLecteur, Exercice, ResultatSeance, Seance, SeanceRealisee,
} from '../contrats';
import { ajouterGene, ecourterSeance } from '../moteur';

type Genes = SeanceRealisee['genes'];

/**
 * Le moteur lève une exception plutôt que de rendre une séance non sûre. Pendant l'effort, elle vaut
 * un refus : la séance ne doit pas planter.
 */
export function tenter(calcul: () => ResultatSeance): Seance | null {
  try {
    const resultat = calcul();
    return resultat.ok ? resultat.seance : null;
  } catch (erreur) {
    console.error(erreur);
    return null;
  }
}

/** Retour au calme sûr à partir d'ici, ou null : il ne reste alors qu'à arrêter. */
export const chercherCalme = (etat: EtatLecteur, entree: EntreeGenerateur): Seance | null =>
  tenter(() => ecourterSeance(etat.seance, etat.indexEtape, entree));

export const entreeAvecGenes = (entree: EntreeGenerateur, seance: Seance, genes: Genes): EntreeGenerateur =>
  genes.reduce((avant, g) => ajouterGene(avant, seance, g.exerciceId, g.zone), entree);

/**
 * Vrai si une étape à venir charge une zone douloureuse : après un refus de remplacement, ou après
 * un rechargement, la séance ne doit pas continuer telle quelle.
 */
export function resteUnDanger(etat: EtatLecteur, genes: Genes, catalogue: readonly Exercice[]): boolean {
  if (genes.length === 0) return false;
  return etat.seance.etapes.slice(etat.indexEtape).some((etape) => {
    if (etape.type === 'repos') return false;
    const zones = catalogue.find((e) => e.id === etape.exerciceId)?.zonesSollicitees ?? [];
    return genes.some((g) => g.exerciceId === etape.exerciceId || zones.includes(g.zone));
  });
}

export function realisee(etat: EtatLecteur, genes: Genes): SeanceRealisee {
  return {
    id: etat.seance.id,
    seance: etat.seance,
    dateLocale: etat.seance.dateLocale,
    statut: etat.statut === 'terminee' ? 'terminee' : 'abandonnee',
    actifSecondes: Math.round(etat.actifMs / 1000),
    resultats: etat.resultats,
    ressenti: null,
    genes,
  };
}
