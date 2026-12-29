import type { Depot, EtatLecteur, Preferences, Profil, SeanceRealisee } from '../contrats';
import { fusionner, profilSeul, seanceASauver } from './commun';
import { EPOQUE_INITIALE, nouvelleEpoque, verifierEpoque } from './epoque';
import { ecrireFichier, lireFichier } from './fichier';
import { preferencesCompletes } from './preferences';

/**
 * Dépôt sans persistance, pour les tests et le développement. Ne jamais s'en servir en repli
 * silencieux quand le stockage échoue : la personne croirait ses séances enregistrées.
 */
export function creerDepotMemoire(): Depot {
  let profil: Profil | null = null;
  let enCours: EtatLecteur | null = null;
  let preferences: Preferences | null = null;
  let epoque = EPOQUE_INITIALE;
  // Une `Map` garde le rang du premier enregistrement quand on remplace une entrée.
  const seances = new Map<string, SeanceRealisee>();

  const historique = () =>
    [...seances.values()].sort((a, b) =>
      a.dateLocale < b.dateLocale ? -1 : a.dateLocale > b.dateLocale ? 1 : 0,
    );

  // Copies à l'entrée et à la sortie, comme une vraie base.
  return {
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
      return structuredClone(historique());
    },
    async lireEpoque() {
      return epoque;
    },
    async enregistrerSeance(seance, attendue) {
      verifierEpoque(attendue, epoque);
      seances.set(seance.id, structuredClone(fusionner(seances.get(seance.id), seance)));
    },
    async lireSeanceEnCours() {
      return structuredClone(enCours);
    },
    async enregistrerSeanceEnCours(etat, attendue) {
      verifierEpoque(attendue, epoque);
      const suivant = structuredClone(etat);
      if (enCours && enCours.seance.id !== suivant?.seance.id) {
        const aSauver = seanceASauver(enCours, seances.get(enCours.seance.id));
        if (aSauver) seances.set(aSauver.id, aSauver);
      }
      enCours = suivant;
    },
    async exporter() {
      return ecrireFichier({
        profil,
        preferences: preferencesCompletes(preferences),
        historique: historique(),
        seanceEnCours: enCours,
      });
    },
    async importer(json) {
      const lu = lireFichier(json);
      if (!lu.ok) return lu;
      ({ profil, preferences, seanceEnCours: enCours } = lu.donnees);
      seances.clear();
      epoque = nouvelleEpoque();
      for (const seance of lu.donnees.historique) seances.set(seance.id, seance);
      return { ok: true, seances: seances.size };
    },
    async toutEffacer() {
      profil = null;
      preferences = null;
      enCours = null;
      seances.clear();
      epoque = nouvelleEpoque();
    },
  };
}
