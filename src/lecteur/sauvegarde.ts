/**
 * Écritures de la séance, dans l'ordre et sans jamais bloquer l'effort : une panne est signalée,
 * pas propagée à l'affichage.
 */
import type { Depot, EtatLecteur, SeanceRealisee } from '../contrats';

/** Au-delà, l'écriture est tenue pour perdue : elle ne doit pas retenir les suivantes. */
const DELAI_MS = 8000;

function avecDelai<T>(operation: Promise<T>): Promise<T> {
  return new Promise((resoudre, rejeter) => {
    const minuterie = setTimeout(() => rejeter(new Error('Stockage sans réponse')), DELAI_MS);
    operation.then(resoudre, rejeter).finally(() => clearTimeout(minuterie));
  });
}

type Genes = SeanceRealisee['genes'];

export function reunirGenes(a: Genes, b: Genes): Genes {
  const cle = (g: Genes[number]) => `${g.zone}/${g.exerciceId}`;
  const vues = new Set(a.map(cle));
  return [...a, ...b.filter((g) => !vues.has(cle(g)))];
}

/** Les gênes déjà enregistrées pour cette séance : elles survivent à un rechargement. */
export async function lireGenes(depot: Depot, id: string): Promise<Genes> {
  const historique = await depot.lireHistorique();
  return historique.find((s) => s.id === id)?.genes ?? [];
}

export function creerSauvegarde(depot: Depot, onPanne: () => void) {
  let chaine: Promise<unknown> = Promise.resolve();
  let aEcrire: EtatLecteur | null = null;
  let prevue: Promise<boolean> | null = null;
  let prevenu = false;

  /** `onPanne` n'est appelé qu'une fois : le répéter n'aiderait personne. */
  const signaler = () => {
    if (prevenu) return;
    prevenu = true;
    onPanne();
  };

  function ajouter<T>(operation: () => Promise<T>): Promise<T> {
    const resultat = chaine.then(() => avecDelai(operation()));
    chaine = resultat.catch(signaler);
    return resultat;
  }
  return {
    /** Séance à reprendre. Seul le dernier état en attente est écrit ; faux si l'écriture échoue. */
    etat(etat: EtatLecteur): Promise<boolean> {
      aEcrire = etat;
      prevue ??= ajouter(() => {
        prevue = null;
        return depot.enregistrerSeanceEnCours(aEcrire);
      }).then(
        () => true,
        () => false,
      );
      return prevue;
    },
    /**
     * Entrée d'historique, sans perdre les gênes déjà écrites sous le même id. Rend ce qui a été
     * enregistré.
     */
    seance(realisee: SeanceRealisee): Promise<SeanceRealisee> {
      return ajouter(async () => {
        const deja = await lireGenes(depot, realisee.id).catch(() => []);
        const complete = { ...realisee, genes: reunirGenes(deja, realisee.genes) };
        await depot.enregistrerSeance(complete);
        return complete;
      });
    },
    effacer: (): Promise<void> => ajouter(() => depot.enregistrerSeanceEnCours(null)),
  };
}
