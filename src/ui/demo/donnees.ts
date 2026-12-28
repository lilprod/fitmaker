import type { Exercice } from '../../contrats';
import { CATALOGUE } from '../../contenu';

/** Pour la démonstration : un exercice du catalogue par son identifiant. */
export function exercice(id: string): Exercice {
  const e = CATALOGUE.find((x) => x.id === id);
  if (!e) throw new Error(`Exercice absent du catalogue : ${id}`);
  return e;
}
export const dose = (e: Exercice, series = 1) => {
  const c = e.cible;
  const base = c.type === 'duree' ? `${c.secondes} s` : `${c.nombre} fois`;
  return `${series > 1 ? `${series} × ` : ''}${base}${e.unilateral ? ' par côté' : ''}`;
};
