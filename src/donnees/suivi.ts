import type { CalculerSuivi, DateLocale, SeanceRealisee } from '../contrats';
import { lundiDeSemaine, numeroSemaine } from './dates';

const SEMAINES_AFFICHEES = 12;

interface Cumul {
  seances: number;
  actifSecondes: number;
}

const VIDE: Cumul = { seances: 0, actifSecondes: 0 };

/** Une séance dont tout a été passé n'en est pas une, même menée jusqu'au bout. */
const compte = (s: SeanceRealisee) => s.statut === 'terminee' && s.actifSecondes > 0;

/** Seules les séances terminées comptent ; les minutes actives comptent aussi les abandons. */
function cumulerParSemaine(historique: readonly SeanceRealisee[]): Map<number, Cumul> {
  const semaines = new Map<number, Cumul>();
  for (const realisee of historique) {
    const { dateLocale, actifSecondes } = realisee;
    const semaine = numeroSemaine(dateLocale);
    const cumul = semaines.get(semaine) ?? VIDE;
    semaines.set(semaine, {
      seances: cumul.seances + (compte(realisee) ? 1 : 0),
      actifSecondes: cumul.actifSecondes + actifSecondes,
    });
  }
  return semaines;
}

const enMinutes = (secondes: number) => Math.round(secondes / 60);

/**
 * LIMITE : l'historique ne garde pas l'objectif en vigueur à l'époque. L'objectif actuel du profil
 * s'applique donc à toutes les semaines : le changer peut modifier `semainesReussies`.
 */
export const calculerSuivi: CalculerSuivi = (historique, profil, aujourdhui: DateLocale) => {
  const courante = numeroSemaine(aujourdhui);
  if (Number.isNaN(courante)) throw new RangeError(`Date du jour invalide : « ${aujourdhui} »`);

  const semaines = cumulerParSemaine(historique);
  const lire = (semaine: number) => semaines.get(semaine) ?? VIDE;
  const objectif = profil.seancesParSemaine;
  const reussie = (semaine: number) => lire(semaine).seances >= objectif;

  // La semaine en cours s'ajoute si elle est réussie, mais ne casse pas la série sinon.
  let semainesReussies = reussie(courante) ? 1 : 0;
  for (let semaine = courante - 1; reussie(semaine); semaine -= 1) semainesReussies += 1;

  return {
    semaine: {
      seances: lire(courante).seances,
      objectif,
      minutesActives: enMinutes(lire(courante).actifSecondes),
    },
    semainesReussies,
    parSemaine: Array.from({ length: SEMAINES_AFFICHEES }, (_, i) => {
      const semaine = courante - (SEMAINES_AFFICHEES - 1) + i;
      const { seances, actifSecondes } = lire(semaine);
      return { lundi: lundiDeSemaine(semaine), seances, minutesActives: enMinutes(actifSecondes) };
    }),
    totalSeances: historique.filter(compte).length,
  };
};
