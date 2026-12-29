import type { Animation } from '../../contrats';
import { Bouton } from './Bouton';
import { Segments } from './Sol';
import { Terrain } from './Terrain';

export interface ProprietesRepriseSeance {
  /** Prochain exercice : nom et démonstration. */
  exercice: { nom: string; animation: Animation };
  minutesRestantes: number;
  progression: { faits: number; total: number };
  /** « ce matin », « hier »… Absent : on ne le dit pas. */
  quand?: string;
  onReprendre: () => void;
  onNouvelle: () => void;
}

/** Séance interrompue (appel, fermeture), proposée au retour à la place de la séance du jour. */
export function RepriseSeance({ exercice, minutesRestantes, progression, quand, onReprendre, onNouvelle }: ProprietesRepriseSeance) {
  const { faits, total } = progression;
  return (
    <Terrain
      titre="On reprend ?"
      sousTitre={`Ta séance${quand ? ` commencée ${quand}` : ''} t’attend là où tu l’as laissée.`}
      animation={exercice.animation}
      libelleAnimation={`Prochain exercice\u00a0: ${exercice.nom}`}
      valeur={minutesRestantes}
      unite={minutesRestantes > 1 ? 'minutes restantes' : 'minute restante'}
      details={[`Prochain exercice\u00a0: ${exercice.nom}`]}
    >
      <Segments faits={faits} total={total} />
      <p className="hors-ecran">
        {faits} {faits > 1 ? 'exercices faits' : 'exercice fait'} sur {total}
      </p>
      <Bouton icone="lecture" onClick={onReprendre}>
        Reprendre la séance
      </Bouton>
      <Bouton variante="lien" onClick={onNouvelle}>
        Commencer une autre séance
      </Bouton>
    </Terrain>
  );
}
