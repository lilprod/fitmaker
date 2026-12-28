/** P6. Une semaine calme n'est jamais présentée comme un échec (GUIDE.md, « Suivi »). */
import { useCallback } from 'react';
import { Navigate } from 'react-router';
import { calculerSuivi } from '../donnees';
import {
  Bouton, Chargement, Ecran, EtatVide, GraphiqueSemaines, PICTO_BOUGER, Reperes, Section, SemaineEnCours,
} from '../ui';
import { useApplication } from './application';
import { Barre } from './Barre';
import { EcranErreur } from './EcranErreur';
import { useAujourdhui, useLecture } from './lecture';
import { useOnglet } from './navigation';

export function Suivi() {
  const { depot } = useApplication();
  const allerOnglet = useOnglet();
  const aujourdhui = useAujourdhui();
  const lire = useCallback(
    async () => ({ profil: await depot.lireProfil(), historique: await depot.lireHistorique() }),
    [depot],
  );
  const { lecture, recharger } = useLecture(lire);
  const onglets = <Barre actif="suivi" />;

  if (lecture.etat === 'erreur') {
    return (
      <EcranErreur
        titre="Suivi"
        message={lecture.message}
        onReessayer={recharger}
        onglets={onglets}
      />
    );
  }
  if (lecture.etat === 'chargement') {
    return (
      <Ecran onglets={onglets}>
        <Section>
          <h1>Suivi</h1>
          <Chargement libelle="Tes séances arrivent" />
        </Section>
      </Ecran>
    );
  }
  const { profil, historique } = lecture.donnees;
  if (!profil) return <Navigate to="/bienvenue/1" replace />;
  if (historique.length === 0) {
    return (
      <Ecran onglets={onglets}>
        <Section>
          <h1>Suivi</h1>
          <EtatVide
            animation={PICTO_BOUGER}
            titre="Ta première séance s’affichera ici"
            action={<Bouton onClick={() => allerOnglet('/')}>Voir la séance du jour</Bouton>}
          >
            Tu verras ta semaine, puis les douze dernières.
          </EtatVide>
        </Section>
      </Ecran>
    );
  }

  const suivi = calculerSuivi(historique, profil, aujourdhui);
  // Un repère à zéro n'apprend rien et sonnerait comme un reproche : il est omis.
  const reperes = [
    {
      valeur: suivi.semainesReussies,
      libelle: suivi.semainesReussies > 1 ? 'semaines de suite à ton rythme' : 'semaine à ton rythme',
    },
    { valeur: suivi.totalSeances, libelle: `${suivi.totalSeances > 1 ? 'séances' : 'séance'} depuis le début` },
  ].filter((r) => r.valeur > 0);
  return (
    <Ecran colonnes onglets={onglets}>
      <SemaineEnCours semaine={suivi.semaine} />
      <div>
        <Section titre="Tes 12 dernières semaines">
          <GraphiqueSemaines parSemaine={suivi.parSemaine} />
        </Section>
        {reperes.length > 0 && (
          <Section titre="Ta régularité">
            <Reperes reperes={reperes} />
          </Section>
        )}
      </div>
    </Ecran>
  );
}
