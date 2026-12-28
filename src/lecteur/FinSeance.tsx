import { useState } from 'react';
import { Bouton, Chargement, Ecran, Message, Section } from '../ui';
import styles from './lecteur.module.css';

interface Proprietes {
  /** `gardee` : la séance finie a bien été mise de côté, le dépôt la sauvera plus tard. */
  echec: { gardee: boolean } | null;
  onReessayer: () => void;
  /** Absent : l'accueil s'ouvre en rechargeant l'application. */
  onReporter: (() => void) | undefined;
}

/**
 * Entre la dernière étape et l'écran de fin : le temps d'enregistrer, ou de dire que c'est raté. La
 * séance n'est signalée finie (`onFin`) qu'une fois écrite dans l'historique.
 */
export function FinSeance({ echec, onReessayer, onReporter }: Proprietes) {
  const [plusTard, setPlusTard] = useState(false);
  const accueil = onReporter ? (
    <Bouton onClick={onReporter}>Retour à l’accueil</Bouton>
  ) : (
    <a className={styles.accueil} href={import.meta.env.BASE_URL}>
      Retour à l’accueil
    </a>
  );
  return (
    <Ecran>
      <Section>
        <h1>Fin de séance</h1>
        {plusTard ? (
          <Message
            ton="info"
            titre={echec?.gardee ? 'Séance mise de côté' : 'Séance non enregistrée'}
            annoncer
            actions={accueil}
          >
            {echec?.gardee
              ? 'Elle reste sur cet appareil. FitMaker l’enregistrera à ta prochaine séance, dès que le stockage répondra.'
              : 'Rien n’a pu être écrit sur cet appareil.'}
          </Message>
        ) : echec ? (
          <Message
            ton="attention"
            titre="Ta séance n’est pas enregistrée"
            annoncer
            actions={
              <>
                <Bouton onClick={onReessayer}>Réessayer</Bouton>
                <Bouton variante="secondaire" onClick={() => setPlusTard(true)}>
                  {echec.gardee ? 'Réessayer plus tard' : 'Quitter sans enregistrer'}
                </Bouton>
              </>
            }
          >
            Le stockage de ton appareil ne répond pas, ou il est plein. Libère de la place, puis réessaie.
            {!echec.gardee && ' Pour l’instant, rien ne peut être gardé : si tu pars, cette séance sera perdue.'}
          </Message>
        ) : (
          <Chargement libelle="Enregistrement de ta séance" />
        )}
      </Section>
    </Ecran>
  );
}
