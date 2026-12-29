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

/** Le code plutôt que la classe : n'importe quel dépôt qui respecte le contrat convient. */
const estRemplacees = (erreur: unknown) => (erreur as { code?: unknown } | null)?.code === 'donnees_remplacees';

interface Reactions {
  /** Une écriture a échoué : appelé une seule fois, le répéter n'aiderait personne. */
  onPanne: () => void;
  /** Données effacées ou remplacées ailleurs : appelé une fois, plus rien ne sera écrit. */
  onRemplacees: () => void;
}

export function creerSauvegarde(depot: Depot, epoque: string | undefined, { onPanne, onRemplacees }: Reactions) {
  let chaine: Promise<unknown> = Promise.resolve();
  let aEcrire: EtatLecteur | null = null;
  let prevue: Promise<boolean> | null = null;
  let prevenu = false;

  let perimee = false;
  const perimer = () => {
    if (perimee) return;
    perimee = true;
    aEcrire = null;
    onRemplacees();
  };
  const signaler = (erreur: unknown) => {
    if (estRemplacees(erreur)) return perimer();
    if (prevenu || perimee) return;
    prevenu = true;
    onPanne();
  };

  function ajouter<T>(operation: () => Promise<T>): Promise<T> {
    const resultat = chaine.then(() => {
      if (perimee) throw new Error('Données remplacées');
      return avecDelai(operation());
    });
    // Posé avant que l'appelant ne voie l'échec : `perimee()` est déjà à jour chez lui.
    chaine = resultat.catch(signaler);
    return resultat;
  }
  return {
    perimee: () => perimee,
    /** Constaté hors d'une écriture, au retour dans la fenêtre. */
    perimer,
    /** Séance à reprendre. Seul le dernier état en attente est écrit ; faux si l'écriture échoue. */
    etat(etat: EtatLecteur): Promise<boolean> {
      aEcrire = etat;
      prevue ??= ajouter(() => {
        prevue = null;
        return depot.enregistrerSeanceEnCours(aEcrire, epoque);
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
        await depot.enregistrerSeance(complete, epoque);
        return complete;
      });
    },
    effacer: (): Promise<void> => ajouter(() => depot.enregistrerSeanceEnCours(null, epoque)),
  };
}
