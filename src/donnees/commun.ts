/** Ce que les deux versions du dépôt partagent. */
import type { EtatLecteur, GeneSignalee, Profil, SeanceRealisee } from '../contrats';

/**
 * Recopie uniquement les champs du contrat : un objet plus large (réponses au questionnaire de
 * sécurité, par exemple) ne peut pas atteindre le stockage.
 */
export function profilSeul(profil: Profil): Profil {
  return {
    niveau: profil.niveau,
    objectif: profil.objectif,
    minutesParSeance: profil.minutesParSeance,
    seancesParSemaine: profil.seancesParSemaine,
    materiel: [...profil.materiel],
    zonesSensibles: [...profil.zonesSensibles],
    sansSaut: profil.sansSaut,
    avisMedical: profil.avisMedical,
  };
}

function reunirGenes(connues: readonly GeneSignalee[], autres: readonly GeneSignalee[]): GeneSignalee[] {
  const nouvelles = autres.filter(
    (g) => !connues.some((c) => c.zone === g.zone && c.exerciceId === g.exerciceId),
  );
  return [...connues, ...nouvelles];
}

/**
 * Ce qu'on écrit quand une entrée de même id existe déjà (autre onglet, écriture en retard) : une
 * séance « terminée » ne redevient pas « abandonnée », un ressenti et une gêne ne se perdent pas.
 */
export function fusionner(deja: SeanceRealisee | undefined, nouvelle: SeanceRealisee): SeanceRealisee {
  if (!deja) return nouvelle;
  const retenue = deja.statut === 'terminee' && nouvelle.statut === 'abandonnee' ? deja : nouvelle;
  return {
    ...retenue,
    ressenti: nouvelle.ressenti ?? deja.ressenti,
    genes: reunirGenes(deja.genes, nouvelle.genes),
  };
}

/**
 * Filet de sécurité : la séance en cours est finie mais son enregistrement dans l'historique a
 * échoué. Rend l'entrée à écrire avant d'effacer ou de remplacer cet état, ou null s'il n'y a rien
 * à sauver. `deja` est l'entrée de même id : une gêne notée en route y est écrite « abandonnée ».
 */
export function seanceASauver(etat: EtatLecteur, deja: SeanceRealisee | undefined): SeanceRealisee | null {
  const { statut, seance, actifMs, resultats } = etat;
  if (statut !== 'terminee' && statut !== 'abandonnee') return null;
  const connues = deja?.genes ?? [];
  const genes = reunirGenes(connues, etat.genes ?? []);
  const nouvelles = genes.length - connues.length;
  // Une entrée « terminée » ne reçoit plus que les gênes qui lui manquent.
  if (deja?.statut === 'terminee') return nouvelles > 0 ? { ...deja, genes } : null;
  // Une gêne se garde toujours, même après une séance quittée aussitôt.
  if (actifMs <= 0 && nouvelles === 0) return null;
  const actifSecondes = Math.round(actifMs / 1000);
  if (deja && statut === 'abandonnee' && deja.actifSecondes >= actifSecondes && nouvelles === 0) return null;
  return {
    id: seance.id,
    seance,
    dateLocale: seance.dateLocale,
    statut,
    actifSecondes,
    resultats,
    ressenti: deja?.ressenti ?? null,
    genes,
  };
}
