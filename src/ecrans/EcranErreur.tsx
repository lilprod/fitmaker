import { Bouton, Ecran, Message, Section } from '../ui';

export function EcranErreur({ message, onReessayer }: { message: string; onReessayer: () => void }) {
  return (
    <Ecran>
      <Section>
        <h1>Un souci avec tes données</h1>
        <Message ton="attention" annoncer actions={<Bouton onClick={onReessayer}>Réessayer</Bouton>}>
          {message}
        </Message>
      </Section>
    </Ecran>
  );
}
