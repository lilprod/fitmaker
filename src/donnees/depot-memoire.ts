import type { Depot, EtatLecteur, Preferences, Profil, SeanceRealisee } from '../contrats';
import { METHODES_PHASE_3, profilSeul } from './commun';
import { preferencesCompletes } from './preferences';

/**
 * Dépôt sans persistance, pour les tests et le développement. Ne jamais s'en servir en repli
 * silencieux quand le stockage échoue : la personne croirait ses séances enregistrées.
 */
export function creerDepotMemoire(): Depot {
  let profil: Profil | null = null;
  let enCours: EtatLecteur | null = null;
  let preferences: Preferences | null = null;
  // Une `Map` garde le rang du premier enregistrement quand on remplace une entrée.
  const seances = new Map<string, SeanceRealisee>();

  // Copies à l'entrée et à la sortie, comme une vraie base.
  return {
    ...METHODES_PHASE_3,
    async lireProfil() {
      return structuredClone(profil);
    },
    async enregistrerProfil(nouveau) {
      profil = profilSeul(nouveau);
    },
    async lirePreferences() {
      return preferencesCompletes(preferences);
    },
    async enregistrerPreferences(nouvelles) {
      preferences = preferencesCompletes(nouvelles);
    },
    async lireHistorique() {
      const triees = [...seances.values()].sort((a, b) =>
        a.dateLocale < b.dateLocale ? -1 : a.dateLocale > b.dateLocale ? 1 : 0,
      );
      return structuredClone(triees);
    },
    async enregistrerSeance(seance) {
      seances.set(seance.id, structuredClone(seance));
    },
    async lireSeanceEnCours() {
      return structuredClone(enCours);
    },
    async enregistrerSeanceEnCours(etat) {
      enCours = structuredClone(etat);
    },
  };
}
