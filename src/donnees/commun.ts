/** Ce que les deux versions du dépôt partagent. */
import type { Depot, Profil } from '../contrats';
import { ErreurDepot } from './erreurs';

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

const enPhase3 = () => Promise.reject(new ErreurDepot('pas_encore_disponible'));

export const METHODES_PHASE_3: Pick<Depot, 'exporter' | 'importer' | 'toutEffacer'> = {
  exporter: enPhase3,
  importer: enPhase3,
  toutEffacer: enPhase3,
};
