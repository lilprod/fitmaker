import { useCallback } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import type { Profil, Seance as SeanceProposee, SeanceRealisee } from '../contrats';
import { CATALOGUE } from '../contenu';
import { LecteurSeance } from '../lecteur';
import { Chargement, Ecran, Section } from '../ui';
import { useApplication } from './application';
import { EcranErreur } from './EcranErreur';
import { avecSeance, ecarter, estFinie } from './inachevee';
import { useLecture } from './lecture';
import { useRetour } from './navigation';

interface Depart {
  seance: SeanceProposee;
  profil: Profil;
}

/** P3 : ouvre le lecteur avec la séance choisie sur « Aujourd'hui ». */
export function Seance() {
  const depart = useLocation().state as Depart | null;
  if (!depart) return <Navigate to="/" replace />;
  return <Ouverture depart={depart} />;
}

function Ouverture({ depart }: { depart: Depart }) {
  const { depot, preferences, changerPreferences } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  // Lu une seule fois : le lecteur enregistre ensuite son propre état.
  const lire = useCallback(async () => {
    const [profil, enCours] = await Promise.all([depot.lireProfil(), depot.lireSeanceEnCours()]);
    const reprise = enCours?.seance.id === depart.seance.id ? enCours : null;
    // Une autre séance inachevée est rangée avant que celle-ci ne prenne sa place. Une séance finie
    // l'est par le dépôt lui-même.
    if (enCours && !reprise && !estFinie(enCours)) await ecarter(depot, enCours);
    const historique = await depot.lireHistorique();
    return { profil, reprise, historique: reprise ? historique : avecSeance(historique, enCours) };
  }, [depot, depart.seance.id]);
  const { lecture, recharger } = useLecture(lire);

  const finir = useCallback(
    (realisee: SeanceRealisee) => void naviguer(`/fin/${encodeURIComponent(realisee.id)}`, { replace: true }),
    [naviguer],
  );

  if (lecture.etat === 'erreur') return <EcranErreur message={lecture.message} onReessayer={recharger} />;
  if (lecture.etat === 'chargement') {
    return (
      <Ecran>
        <Section>
          <h1>Séance</h1>
          <Chargement libelle="Ta séance se prépare" />
        </Section>
      </Ecran>
    );
  }
  const { profil, historique, reprise } = lecture.donnees;
  // Déjà faite ou quittée : le bouton « suivant » du navigateur ne la relance pas. Tant qu'il reste un
  // état à reprendre, une entrée d'historique n'est qu'une gêne notée en cours de route. Sans profil,
  // les données ont été effacées.
  if (!profil || (reprise ? estFinie(reprise) : historique.some((s) => s.id === depart.seance.id))) {
    return <Navigate to="/" replace />;
  }
  if (reprise?.seance.etapes.some((e) => e.type === 'exercice' && !CATALOGUE.some((c) => c.id === e.exerciceId))) {
    return <Navigate to="/" replace />;
  }
  const seance = reprise?.seance ?? depart.seance;
  return (
    <LecteurSeance
      seance={seance}
      reprise={reprise}
      entree={{
        profil: depart.profil,
        catalogue: CATALOGUE,
        historique,
        dateLocale: seance.dateLocale,
        graine: seance.graine,
      }}
      depot={depot}
      preferences={preferences}
      onPreferences={changerPreferences}
      onFin={finir}
      onReporter={() => retour('/')}
    />
  );
}
