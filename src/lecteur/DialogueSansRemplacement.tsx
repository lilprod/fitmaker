import { Bouton, Dialogue } from '../ui';
import { Retenue } from './Retenue';

interface Proprietes {
  ouvert: boolean;
  /** Faux : aucun retour au calme sûr, il ne reste qu'à arrêter. */
  calmePossible: boolean;
  onFermer: () => void;
  onCalme: () => void;
  onArreter: () => void;
}

/** Après « J'ai mal », quand aucun remplacement sûr n'existe. Fermer laisse la séance en pause. */
export function DialogueSansRemplacement({ ouvert, calmePossible, onFermer, onCalme, onArreter }: Proprietes) {
  return (
    <Dialogue ouvert={ouvert} titre="Pas d’autre exercice sûr" onFermer={onFermer}>
      {/* Souvent ouverte sur un double appui : « Arrêter la séance » ne doit pas partir tout seul. */}
      <Retenue />
      {calmePossible ? (
        <>
          <p>Aucun autre exercice ne convient. Tu peux finir en douceur avec le retour au calme, ou t’arrêter là.</p>
          <Bouton onClick={onCalme}>Passer au retour au calme</Bouton>
          <Bouton variante="secondaire" onClick={onArreter}>
            Arrêter la séance
          </Bouton>
        </>
      ) : (
        <>
          <p>Aucun autre exercice ne convient. Arrête-toi là&nbsp;: c’est la bonne décision.</p>
          <Bouton onClick={onArreter}>Arrêter la séance</Bouton>
        </>
      )}
    </Dialogue>
  );
}
