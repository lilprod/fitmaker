/** DONNÉES FACTICES : séance écrite à la main, pas produite par le générateur. */
import type { Cible, Etape, Phase, Seance } from '../contrats';
import { EXERCICES_FACTICES } from './exercices';

type EtapeExercice = Extract<Etape, { type: 'exercice' }>;

function exercice(id: string, phase: Phase, cote: EtapeExercice['cote'] = null): EtapeExercice {
  const trouve = EXERCICES_FACTICES.find((e) => e.id === id);
  if (!trouve) throw new Error(`Exercice factice inconnu : ${id}`);
  return { type: 'exercice', phase, exerciceId: id, serie: 1, series: 1, cote, cible: trouve.cible };
}

const repos = (phase: Phase, secondes: number): Etape => ({ type: 'repos', phase, secondes });
const secondesDe = (cible: Cible) =>
  cible.type === 'duree' ? cible.secondes : cible.nombre * cible.secondesParRepetition;

const etapes: readonly Etape[] = [
  exercice('factice-marche-sur-place', 'echauffement'),
  exercice('factice-cercles-bras', 'echauffement'),
  repos('principal', 15),
  exercice('factice-squat-chaise', 'principal'),
  repos('principal', 30),
  exercice('factice-pompe-mur', 'principal'),
  repos('principal', 30),
  exercice('factice-pont-fessier', 'principal'),
  repos('principal', 30),
  exercice('factice-fente-arriere', 'principal', 'gauche'),
  exercice('factice-fente-arriere', 'principal', 'droite'),
  repos('principal', 30),
  exercice('factice-planche-genoux', 'principal'),
  exercice('factice-etirement-mollet', 'retour_au_calme', 'gauche'),
  exercice('factice-etirement-mollet', 'retour_au_calme', 'droite'),
];

export const SEANCE_FACTICE: Seance = {
  id: 'factice-seance-1',
  dateLocale: '2026-12-28',
  graine: 1,
  objectif: 'bouger_plus',
  etapes,
  dureeEstimeeSecondes: etapes.reduce(
    (total, etape) => total + (etape.type === 'repos' ? etape.secondes : secondesDe(etape.cible)),
    0,
  ),
};
