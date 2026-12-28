import { Component, type ReactNode } from 'react';
import { Bouton, Ecran, Message, Section } from '../ui';

/** Un défaut du code ne laisse jamais un écran blanc. */
export class Rempart extends Component<{ children: ReactNode }, { casse: boolean }> {
  override state = { casse: false };

  static getDerivedStateFromError() {
    return { casse: true };
  }

  override render() {
    if (!this.state.casse) return this.props.children;
    return (
      <Ecran>
        <Section>
          <h1>Quelque chose n’a pas marché</h1>
          <Message
            ton="attention"
            actions={<Bouton onClick={() => window.location.assign('/')}>Revenir à l’accueil</Bouton>}
          >
            Tes données restent sur ton appareil.
          </Message>
        </Section>
      </Ecran>
    );
  }
}
