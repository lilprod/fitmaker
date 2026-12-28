import type { Suivi } from '../../contrats';
import {
  Bouton, Chargement, Ecran, EtatVide, GraphiqueSemaines, Message, PICTO_BOUGER, Reperes, Section, SemaineEnCours,
} from '../index';
import { Barre } from './Barre';

const onglets = <Barre actif="suivi" />;

/** Un trimestre ordinaire : des semaines pleines, d'autres légères, deux sans séance. */
const LUNDIS = [
  '2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07',
  '2026-12-14', '2026-12-21', '2026-12-28',
];
const SEANCES = [1, 2, 3, 2, 0, 0, 1, 3, 3, 4, 3];
const suiviDe = (seances: number): Suivi => ({
  semaine: { seances, objectif: 3, minutesActives: seances * 14 },
  semainesReussies: seances >= 3 ? 5 : 4,
  parSemaine: [...SEANCES, seances].map((n, i) => ({ lundi: LUNDIS[i]!, seances: n, minutesActives: n * 14 })),
  totalSeances: 22 + seances,
});

export function PageSuivi({ seances = 2 }: { seances?: number }) {
  const suivi = suiviDe(seances);
  return (
    <Ecran colonnes onglets={onglets}>
      <SemaineEnCours semaine={suivi.semaine} />
      <div>
        <Section titre="Tes 12 dernières semaines">
          <GraphiqueSemaines parSemaine={suivi.parSemaine} />
        </Section>
        <Section titre="Ta régularité">
          <Reperes
            reperes={[
              { valeur: suivi.semainesReussies, libelle: 'semaines de suite à ton rythme' },
              { valeur: suivi.totalSeances, libelle: 'séances depuis le début' },
            ]}
          />
        </Section>
      </div>
    </Ecran>
  );
}

export const SuiviVide = () => (
  <Ecran onglets={onglets}>
    <Section>
      <h1>Suivi</h1>
      <EtatVide animation={PICTO_BOUGER} titre="Ta première séance s’affichera ici" action={<Bouton>Voir la séance du jour</Bouton>}>
        Tu verras ta semaine, puis les douze dernières.
      </EtatVide>
    </Section>
  </Ecran>
);

export const SuiviChargement = () => (
  <Ecran onglets={onglets}>
    <Section>
      <h1>Suivi</h1>
      <Chargement libelle="Tes séances arrivent" />
    </Section>
  </Ecran>
);

export const SuiviErreur = () => (
  <Ecran onglets={onglets}>
    <Section>
      <h1>Suivi</h1>
      <Message ton="attention" titre="Tes séances ne s’affichent pas" actions={<Bouton>Réessayer</Bouton>}>
        Impossible d’accéder au stockage de ton appareil. En navigation privée, ou si le stockage est bloqué, rien ne peut être enregistré.
      </Message>
    </Section>
  </Ecran>
);
