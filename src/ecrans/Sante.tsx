/** Informations de santé (SANTE_SECURITE.md, sections 4 et 5). */
import { useNavigate } from 'react-router';
import { Bouton, BoutonIcone, Ecran, Message, Section } from '../ui';
import { Barre } from './Barre';
import { useRetour } from './navigation';

export function Sante() {
  const naviguer = useNavigate();
  const retour = useRetour();
  return (
    <Ecran onglets={<Barre actif="reglages" />}>
      <div>
        <BoutonIcone icone="retour" libelle="Retour aux réglages" onClick={() => retour('/reglages')} />
      </div>
      <Section>
        <h1>Santé</h1>
        <Message ton="attention" titre="Arrête-toi et appelle les secours">
          Douleur à la poitrine, malaise ou essoufflement anormal&nbsp;: le 112 en Europe, sinon ton numéro local.
        </Message>
        <p>
          FitMaker propose de l’activité physique générale, pour les adultes. Ce n’est ni un dispositif médical, ni un
          avis de santé.
        </p>
        <p>
          Si un exercice fait mal, touche « J’ai mal »&nbsp;: la séance se met en pause et t’en propose un autre. Si la
          douleur revient, parles-en à un professionnel de santé.
        </p>
      </Section>
      <Section titre="Un repère">
        <p>
          Pour les adultes, l’OMS recommande 150 à 300 minutes d’activité modérée par semaine, et du renforcement au
          moins deux jours. La marche et le vélo comptent aussi. Chaque minute est bonne à prendre.
        </p>
      </Section>
      <Section titre="Tes réponses">
        <p>Aux questions de sécurité, seule la conclusion est gardée, sur cet appareil.</p>
        <Bouton variante="secondaire" onClick={() => void naviguer('/reglages/securite')}>
          Répondre de nouveau
        </Bouton>
      </Section>
    </Ecran>
  );
}
