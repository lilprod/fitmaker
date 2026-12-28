import type { Preferences } from '../contrats';
import { Bouton, Choix, Dialogue } from '../ui';
import styles from './lecteur.module.css';
import { vibrationPossible } from './vibrations';
import { useVoixDisponible } from './voix';

const CLES = ['sons', 'voix', 'vibrations'] as const;

interface Proprietes {
  ouvert: boolean;
  preferences: Preferences;
  onChanger: (preferences: Preferences) => void;
  onFermer: () => void;
}

function Contenu({ preferences, onChanger, onFermer }: Omit<Proprietes, 'ouvert'>) {
  const voix = useVoixDisponible();
  return (
    <>
      <Choix
        multiple
        legende="Pendant la séance"
        options={[
          { valeur: 'sons', titre: 'Sons', detail: 'Bips et compte à rebours' },
          {
            valeur: 'voix',
            titre: 'Voix',
            detail: voix ? 'Nom de l’exercice et consignes' : 'Aucune voix française sur cet appareil',
          },
          {
            valeur: 'vibrations',
            titre: 'Vibrations',
            detail: vibrationPossible() ? 'Aux changements d’étape' : 'Impossibles sur cet appareil',
          },
        ]}
        valeurs={CLES.filter((cle) => preferences[cle])}
        onChanger={(choisies) =>
          onChanger({
            ...preferences,
            sons: choisies.includes('sons'),
            voix: choisies.includes('voix'),
            vibrations: choisies.includes('vibrations'),
          })
        }
      />
      <p className={styles.clavier}>
        Au clavier&nbsp;: Espace pour la pause, Entrée pour «&nbsp;C’est fait&nbsp;», flèche droite pour passer, Échap
        pour quitter.
      </p>
      <Bouton onClick={onFermer}>Revenir à la séance</Bouton>
    </>
  );
}

/** Le bouton son de la séance. Rien ne s'arrête pendant qu'on règle. */
export function DialogueSon({ ouvert, ...suite }: Proprietes) {
  return (
    <Dialogue ouvert={ouvert} titre="Sons, voix et vibrations" onFermer={suite.onFermer}>
      <Contenu {...suite} />
    </Dialogue>
  );
}
