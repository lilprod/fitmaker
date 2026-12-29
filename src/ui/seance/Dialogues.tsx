import { useState } from 'react';
import type { ZoneSensible } from '../../contrats';
import { Bouton } from '../composants/Bouton';
import { Choix, type Option } from '../composants/Choix';
import { Dialogue } from '../composants/Dialogue';
import { Message } from '../composants/Message';
import styles from './Dialogues.module.css';

export interface ProprietesDialogueQuitter {
  ouvert: boolean;
  /** Bouton principal, croix et Échap : on ne quitte pas par erreur. */
  onContinuer: () => void;
  onQuitter: () => void;
}

export function DialogueQuitter({ ouvert, onContinuer, onQuitter }: ProprietesDialogueQuitter) {
  return (
    <Dialogue ouvert={ouvert} titre={'Quitter la séance\u00a0?'} onFermer={onContinuer}>
      <p>Elle s’arrêtera ici. Tu pourras en refaire une quand tu veux.</p>
      <Bouton onClick={onContinuer}>Continuer la séance</Bouton>
      <Bouton variante="secondaire" onClick={onQuitter}>
        Quitter
      </Bouton>
    </Dialogue>
  );
}

const ZONES: readonly Option<ZoneSensible>[] = [
  { valeur: 'nuque', titre: 'Nuque' },
  { valeur: 'epaule', titre: 'Épaule' },
  { valeur: 'poignet', titre: 'Poignet' },
  { valeur: 'dos', titre: 'Dos' },
  { valeur: 'hanche', titre: 'Hanche' },
  { valeur: 'genou', titre: 'Genou' },
  { valeur: 'cheville', titre: 'Cheville' },
];

export interface ProprietesDialogueGene {
  ouvert: boolean;
  /** La séance est déjà en pause : fermer la laisse en pause. */
  onFermer: () => void;
  onAutreExercice: (zone: ZoneSensible) => void;
  /** Toujours possible, avec ou sans zone. */
  onArreter: (zone: ZoneSensible | null) => void;
}

function ContenuGene({ onAutreExercice, onArreter }: Pick<ProprietesDialogueGene, 'onAutreExercice' | 'onArreter'>) {
  const [zone, setZone] = useState<ZoneSensible | null>(null);
  return (
    <>
      <Message ton="attention">
        Douleur à la poitrine, malaise ou essoufflement anormal&nbsp;: <strong>arrête-toi et appelle les secours</strong>, 112
        en Europe, sinon ton numéro local.
      </Message>
      <Choix legende="Où as-tu mal ?" disposition="grille" options={ZONES} valeur={zone} onChoisir={setZone} />
      <div className={styles.suites}>
        <Bouton disabled={!zone} onClick={() => zone && onAutreExercice(zone)}>
          {zone ? 'Faire un autre exercice' : 'Choisis d’abord l’endroit'}
        </Bouton>
        <Bouton variante="secondaire" onClick={() => onArreter(zone)}>
          Arrêter la séance
        </Bouton>
      </div>
    </>
  );
}

/** « J'ai mal » : la consigne d'urgence d'abord, puis l'endroit, puis la suite. */
export function DialogueGene({ ouvert, onFermer, ...suite }: ProprietesDialogueGene) {
  // <Dialogue> démonte son contenu à la fermeture : la zone cochée ne reste pas d'une fois sur l'autre.
  return (
    <Dialogue ouvert={ouvert} titre={'Où as-tu mal\u00a0?'} onFermer={onFermer}>
      <ContenuGene {...suite} />
    </Dialogue>
  );
}
