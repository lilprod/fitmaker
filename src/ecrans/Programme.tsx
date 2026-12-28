import type { Phase, Seance } from '../contrats';
import { LigneExercice, ListeExercices, Section } from '../ui';
import { dose, programme } from './seanceDuJour';
import { ficheDe } from './textes';

const PHASES: readonly (readonly [Phase, string])[] = [
  ['echauffement', 'Échauffement'],
  ['principal', 'Séance'],
  ['retour_au_calme', 'Retour au calme'],
];

export function Programme({ seance }: { seance: Seance }) {
  const lignes = programme(seance);
  return (
    <Section titre="Au programme">
      {PHASES.map(([phase, titre]) => (
        <ListeExercices key={phase} titre={titre}>
          {lignes
            .filter((l) => l.phase === phase)
            .map((l) => {
              const fiche = ficheDe(l.exerciceId);
              return <LigneExercice key={l.exerciceId} nom={fiche.nom} dose={dose(l)} animation={fiche.animation} />;
            })}
        </ListeExercices>
      ))}
    </Section>
  );
}
