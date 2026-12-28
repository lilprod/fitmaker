import { Bouton, Chargement, Ecran, Message, Section } from '../ui';

interface Proprietes {
  echec: boolean;
  onReessayer: () => void;
  onContinuer: () => void;
}

/** Entre la dernière étape et l'écran de fin : le temps d'enregistrer, ou de dire que c'est raté. */
export function FinSeance({ echec, onReessayer, onContinuer }: Proprietes) {
  return (
    <Ecran>
      <Section>
        <h1>Fin de séance</h1>
        {echec ? (
          <Message
            ton="attention"
            titre="Ta séance n’est pas enregistrée"
            annoncer
            actions={
              <>
                <Bouton onClick={onReessayer}>Réessayer</Bouton>
                <Bouton variante="secondaire" onClick={onContinuer}>
                  Continuer sans enregistrer
                </Bouton>
              </>
            }
          >
            Le stockage de ton appareil ne répond pas, ou il est plein.
          </Message>
        ) : (
          <Chargement libelle="Enregistrement de ta séance" />
        )}
      </Section>
    </Ecran>
  );
}
