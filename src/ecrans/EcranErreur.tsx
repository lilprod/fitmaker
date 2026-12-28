import type { ReactNode } from 'react';
import { Bouton, Ecran, Message, Section } from '../ui';

export function EcranErreur({
  message, onReessayer, titre = 'Un souci avec tes données', onglets,
}: { message: string; onReessayer: () => void; titre?: string; onglets?: ReactNode }) {
  return (
    <Ecran onglets={onglets}>
      <Section>
        <h1>{titre}</h1>
        <Message ton="attention" annoncer actions={<Bouton onClick={onReessayer}>Réessayer</Bouton>}>
          {message}
        </Message>
      </Section>
    </Ecran>
  );
}
