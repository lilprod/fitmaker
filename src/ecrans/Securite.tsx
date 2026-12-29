/** Le questionnaire de sécurité, refait depuis les réglages. Seule la conclusion est enregistrée. */
import { useCallback, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router';
import type { Profil } from '../contrats';
import { Bouton, BoutonIcone, Chargement, Ecran, EcranQuestion, Message, Section } from '../ui';
import { messageErreur, useApplication } from './application';
import { EcranErreur } from './EcranErreur';
import { useLecture } from './lecture';
import { rangHistorique, useRetour } from './navigation';
import { PHRASES } from './questions';

export function Securite() {
  const { depot } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  const [parametres, setParametres] = useSearchParams();
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const lire = useCallback(() => depot.lireProfil(), [depot]);
  const { lecture, recharger } = useLecture(lire);
  const avis = parametres.has('avis');

  if (lecture.etat === 'erreur') return <EcranErreur message={lecture.message} onReessayer={recharger} />;
  if (lecture.etat === 'chargement') {
    return (
      <Ecran>
        <Section>
          <h1>Ta santé avant tout</h1>
          <Chargement />
        </Section>
      </Ecran>
    );
  }
  const profil = lecture.donnees;
  if (!profil) return <Navigate to="/bienvenue/1" replace />;

  const terminer = async (avisMedical: Profil['avisMedical']) => {
    setEnvoi(true);
    try {
      // Le profil actuel : une autre fenêtre a pu le changer, ou tout effacer.
      const actuel = await depot.lireProfil();
      if (!actuel) return recharger();
      await depot.enregistrerProfil({ ...actuel, avisMedical });
      // Deux écrans à refermer après la page d'avis.
      const pas = avis ? 2 : 1;
      if (rangHistorique() >= pas) void naviguer(-pas);
      else void naviguer('/reglages', { replace: true });
    } catch (e) {
      setErreur(messageErreur(e));
      setEnvoi(false);
    }
  };

  const echec = erreur && (
    <Message ton="attention" titre="Ta réponse n’est pas enregistrée" annoncer>
      {erreur}
    </Message>
  );

  if (!avis) {
    return (
      <EcranQuestion
        aLire
        question="Ta santé avant tout"
        aide={'Est-ce que l’une de ces phrases te concerne\u00a0? Seule la conclusion est gardée, sur cet appareil.'}
        onRetour={() => retour('/reglages')}
        pied={
          <>
            <Bouton occupe={envoi} onClick={() => void terminer('non_necessaire')}>
              Non, aucune
            </Bouton>
            <Bouton variante="secondaire" onClick={() => setParametres({ avis: '' })}>
              Oui, au moins une
            </Bouton>
          </>
        }
      >
        {echec}
        {PHRASES.map((phrase) => (
          <p key={phrase}>
            <strong>{phrase}</strong>
          </p>
        ))}
        <p>FitMaker s’adresse aux adultes.</p>
      </EcranQuestion>
    );
  }

  return (
    <Ecran
      pied={
        <Bouton occupe={envoi} onClick={() => void terminer('conseille')}>
          Garder des séances douces
        </Bouton>
      }
    >
      <div>
        <BoutonIcone icone="retour" libelle="Retour" onClick={() => retour('/reglages')} />
      </div>
      <Section>
        <h1>Parles-en d’abord à un professionnel de santé</h1>
        {echec}
        <p>En attendant, tes séances resteront douces et sans saut.</p>
        <Message>
          FitMaker propose de l’activité physique générale. Ce n’est pas un avis médical. Au moindre malaise,
          arrête-toi.
        </Message>
        <Bouton variante="lien" occupe={envoi} onClick={() => void terminer('obtenu')}>
          J’ai déjà l’accord d’un professionnel
        </Bouton>
      </Section>
    </Ecran>
  );
}
