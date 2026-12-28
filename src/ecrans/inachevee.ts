/**
 * Séance restée « en cours » dans le dépôt : l'écarter sans rien perdre, ni ses minutes actives ni,
 * surtout, les gênes signalées.
 */
import type { Depot, EtatLecteur, SeanceRealisee } from '../contrats';

type Genes = SeanceRealisee['genes'];

export const estFinie = (etat: EtatLecteur) => etat.statut === 'terminee' || etat.statut === 'abandonnee';

function reunir(a: Genes, b: Genes): Genes {
  const vues = new Set(a.map((g) => `${g.zone}/${g.exerciceId}`));
  return [...a, ...b.filter((g) => !vues.has(`${g.zone}/${g.exerciceId}`))];
}

/** L'entrée d'historique à écrire pour cet état, ou null s'il n'y a rien à garder. */
function entreeDe(etat: EtatLecteur, deja: SeanceRealisee | undefined): SeanceRealisee | null {
  const genes = reunir(deja?.genes ?? [], etat.genes ?? []);
  // Une séance déjà écrite comme terminée ne reçoit plus que les gênes qui lui manquent.
  if (deja?.statut === 'terminee') return genes.length > deja.genes.length ? { ...deja, genes } : null;
  if (etat.actifMs <= 0 && genes.length === 0) return null;
  const actif = Math.round(etat.actifMs / 1000);
  return {
    id: etat.seance.id,
    seance: etat.seance,
    dateLocale: etat.seance.dateLocale,
    statut: etat.statut === 'terminee' ? 'terminee' : 'abandonnee',
    actifSecondes: Math.max(actif, deja?.actifSecondes ?? 0),
    resultats: deja && deja.actifSecondes > actif ? deja.resultats : etat.resultats,
    ressenti: deja?.ressenti ?? null,
    genes,
  };
}

/** L'historique tel qu'il sera une fois cet état rangé : ses gênes comptent dès maintenant. */
export function avecSeance(
  historique: readonly SeanceRealisee[], etat: EtatLecteur | null,
): readonly SeanceRealisee[] {
  if (!etat) return historique;
  const entree = entreeDe(etat, historique.find((s) => s.id === etat.seance.id));
  if (!entree) return historique;
  return historique.some((s) => s.id === entree.id)
    ? historique.map((s) => (s.id === entree.id ? entree : s))
    : [...historique, entree];
}

/** Range l'état dans l'historique, puis le retire. Lève `ErreurDepot` : rien n'est alors retiré. */
export async function ecarter(depot: Depot, etat: EtatLecteur): Promise<void> {
  const historique = await depot.lireHistorique();
  const entree = entreeDe(etat, historique.find((s) => s.id === etat.seance.id));
  if (entree) await depot.enregistrerSeance(entree);
  await depot.enregistrerSeanceEnCours(null);
}
