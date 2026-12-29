/**
 * Époque des données : une valeur technique, sans rien de personnel, jamais exportée ni importée.
 * Elle change à chaque « Tout effacer » et à chaque import réussi.
 */
import { ErreurDepot } from './erreurs';

/** Tant que rien n’a été effacé ni importé, y compris sur une base d’avant les époques. */
export const EPOQUE_INITIALE = 'initiale';

/** Tirée au hasard : deux onglets ne peuvent pas produire la même. Disponible aussi hors HTTPS. */
export function nouvelleEpoque(): string {
  return Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('-');
}

/** Sans époque fournie, rien n’est vérifié. */
export function verifierEpoque(attendue: string | undefined, actuelle: string): void {
  if (attendue !== undefined && attendue !== actuelle) throw new ErreurDepot('donnees_remplacees');
}
