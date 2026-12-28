/**
 * Dates civiles « AAAA-MM-JJ ».
 *
 * Le calendrier est compté en numéros de jour : `Date.UTC` sert seulement de table de calendrier,
 * aucun instant n'est converti, donc ni fuseau ni changement d'heure ne décalent un jour.
 */
import type { DateLocale } from '../contrats';

const MS_PAR_JOUR = 86_400_000;

/** Date civile de l'appareil à l'instant donné, dans son fuseau du moment. */
export function dateLocaleDe(instant: Date): DateLocale {
  return formater(instant.getFullYear(), instant.getMonth() + 1, instant.getDate());
}

function formater(annee: number, mois: number, jour: number): DateLocale {
  const deux = (n: number) => String(n).padStart(2, '0');
  return `${String(annee).padStart(4, '0')}-${deux(mois)}-${deux(jour)}`;
}

/** Jours écoulés depuis le 1er janvier 1970 ; `NaN` si le texte n'est pas une date qui existe. */
export function numeroJour(date: DateLocale): number {
  const morceaux = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!morceaux) return Number.NaN;
  const numero = Date.UTC(Number(morceaux[1]), Number(morceaux[2]) - 1, Number(morceaux[3])) / MS_PAR_JOUR;
  // `Date.UTC` reporte le « 30 février » sur mars : on refuse au lieu de corriger.
  return dateDuJour(numero) === date ? numero : Number.NaN;
}

export function dateDuJour(numero: number): DateLocale {
  const d = new Date(numero * MS_PAR_JOUR);
  return formater(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

/** Numéro de la semaine civile (lundi à dimanche), continu d'une année à l'autre. */
export function numeroSemaine(date: DateLocale): number {
  // Le 1er janvier 1970 était un jeudi : le décalage de 3 jours place la coupure au lundi.
  return Math.floor((numeroJour(date) + 3) / 7);
}

export function lundiDeSemaine(semaine: number): DateLocale {
  return dateDuJour(semaine * 7 - 3);
}
