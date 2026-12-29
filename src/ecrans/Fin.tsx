import { useCallback, useEffect, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import type { Profil, SeanceRealisee } from '../contrats';
import { calculerSuivi, ErreurDepot } from '../donnees';
import { proposerNiveau } from '../moteur';
import {
  Bouton, Chargement, Choix, Ecran, Message, NOMS_NIVEAUX, PICTO_BOUGER, PICTO_FIN, PropositionNiveau, Section,
  Semaine, Terrain,
} from '../ui';
import { messageErreur, useApplication } from './application';
import { EcranErreur } from './EcranErreur';
import { useAujourdhui, useLecture } from './lecture';
import { useOnglet, useRetour } from './navigation';
import { usePersistance } from './persistance';
import { niveauProposePour, retenir } from './seanceDuJour';

const RESSENTIS = [
  { valeur: 'trop_facile', titre: 'Trop facile' },
  { valeur: 'bien', titre: 'Bien' },
  { valeur: 'trop_dur', titre: 'Trop dur' },
] as const;

const REPONSES = {
  bien: 'Parfait, on continue comme ça.',
  trop_dur: 'Compris : la prochaine sera plus légère.',
  trop_facile: 'Compris : on montera doucement si ça se confirme.',
};

/** P4. La séance est lue dans l'historique : l'écran survit à un rechargement. */
export function Fin() {
  const { depot } = useApplication();
  const { id } = useParams();
  const lire = useCallback(async () => {
    // Lue en premier : un effacement ou un import ultérieur fera refuser les écritures.
    const epoque = await depot.lireEpoque();
    const [profil, historique] = await Promise.all([depot.lireProfil(), depot.lireHistorique()]);
    return { epoque, profil, historique };
  }, [depot]);
  const { lecture, recharger } = useLecture(lire);

  if (lecture.etat === 'erreur') return <EcranErreur message={lecture.message} onReessayer={recharger} />;
  if (lecture.etat === 'chargement') {
    return (
      <Ecran>
        <Terrain titre="Fin de séance">
          <Chargement />
        </Terrain>
      </Ecran>
    );
  }
  const { epoque, profil, historique } = lecture.donnees;
  const realisee = historique.find((s) => s.id === id);
  if (!profil || !realisee) return <Navigate to="/" replace />;
  return <Bilan epoque={epoque} profil={profil} historique={historique} realisee={realisee} />;
}

function Bilan({
  epoque, profil, historique, realisee,
}: { epoque: string; profil: Profil; historique: readonly SeanceRealisee[]; realisee: SeanceRealisee }) {
  const { depot } = useApplication();
  const retour = useRetour();
  const allerOnglet = useOnglet();
  const [ressenti, setRessenti] = useState(realisee.ressenti);
  const [enregistre, setEnregistre] = useState(realisee.ressenti);
  const [erreur, setErreur] = useState<string | null>(null);

  usePersistance(historique);
  // La semaine de la séance, même finie après minuit un dimanche.
  const { semaine } = calculerSuivi(historique, profil, realisee.dateLocale);
  const arretee = realisee.statut === 'abandonnee';
  const exercices = new Set(
    realisee.resultats.flatMap(({ indexEtape, resultat }) => {
      const etape = realisee.seance.etapes[indexEtape];
      return resultat === 'faite' && etape?.type === 'exercice' ? [etape.exerciceId] : [];
    }),
  ).size;
  // Sous une minute, les secondes : ni zéro, ni arrondi flatteur.
  const enSecondes = realisee.actifSecondes < 60;
  const valeur = enSecondes ? realisee.actifSecondes : Math.round(realisee.actifSecondes / 60);
  const unite = `${enSecondes ? 'seconde' : 'minute'}${valeur > 1 ? 's actives' : ' active'}`;

  const donner = async (choix: NonNullable<SeanceRealisee['ressenti']>) => {
    setRessenti(choix);
    try {
      await depot.enregistrerSeance({ ...realisee, ressenti: choix }, epoque);
      setErreur(null);
      setEnregistre(choix);
    } catch (e) {
      // Données effacées ou remplacées ailleurs : ce bilan n'existe plus.
      if (e instanceof ErreurDepot && e.code === 'donnees_remplacees') allerOnglet('/');
      else setErreur(messageErreur(e));
    }
  };

  return (
    <Ecran
      colonnes
      pied={
        <Bouton variante={ressenti ? 'principal' : 'secondaire'} onClick={() => retour('/')}>
          Terminer
        </Bouton>
      }
    >
      <Terrain
        titre={arretee ? 'C’est noté' : 'Séance terminée'}
        sousTitre={
          arretee
            ? 'S’arrêter quand il faut, c’est bien s’écouter.'
            : exercices === 0
              ? 'Aucun exercice fait cette fois. Tu pourras revenir quand tu voudras.'
              : `Bien joué. ${semaine.seances} ${semaine.seances > 1 ? 'séances' : 'séance'} sur ${semaine.objectif} cette semaine.`
        }
        animation={arretee ? PICTO_BOUGER : PICTO_FIN}
        valeur={valeur}
        unite={unite}
        details={[`${exercices} ${exercices > 1 ? 'exercices' : 'exercice'}`]}
      />
      <div>
        {erreur && (
          <Section>
            <Message
              ton="attention"
              titre="Ressenti pas enregistré"
              annoncer
              actions={
                <Bouton variante="secondaire" onClick={() => ressenti && void donner(ressenti)}>
                  Réessayer
                </Bouton>
              }
            >
              {erreur}
            </Message>
          </Section>
        )}
        <Section titre="Comment c’était ?">
          <Choix
            legende="Comment c’était ?"
            disposition="ligne"
            options={RESSENTIS}
            valeur={ressenti}
            onChoisir={(choix) => void donner(choix)}
          />
          {/* La réponse ne s'affiche qu'une fois le ressenti enregistré. */}
          {enregistre && !erreur && <p role="status">{REPONSES[enregistre]}</p>}
        </Section>
        {/* Sur la dernière séance seulement : revenir à un ancien bilan ne rouvre rien. */}
        {enregistre && !erreur && historique.at(-1)?.id === realisee.id && (
          <Niveau
            epoque={epoque}
            seanceId={realisee.id}
            profil={profil}
            historique={historique.map((s) => (s.id === realisee.id ? { ...s, ressenti: enregistre } : s))}
          />
        )}
        <Section>
          <Semaine seances={semaine.seances} objectif={semaine.objectif} />
        </Section>
      </div>
    </Ecran>
  );
}

/**
 * Proposé une seule fois par séance, même après un rechargement ou un retour. Le niveau ne change que
 * sur « Passer au niveau… ».
 */
function Niveau({ epoque, seanceId, profil, historique }: {
  epoque: string;
  seanceId: string;
  profil: Profil;
  historique: readonly SeanceRealisee[];
}) {
  const { depot } = useApplication();
  const allerOnglet = useOnglet();
  const aujourdhui = useAujourdhui();
  // Lu à l'arrivée : la proposition reste à l'écran tant qu'on n'a pas répondu.
  const [dejaFaite] = useState(() => niveauProposePour() === seanceId);
  // Le profil lu à l'arrivée : la réponse s'affiche après un changement.
  const [actuel] = useState(profil.niveau);
  const [reponse, setReponse] = useState<'accepte' | 'refuse' | null>(null);
  const [occupe, setOccupe] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const propose = dejaFaite ? null : proposerNiveau({ ...profil, niveau: actuel }, historique, aujourdhui);

  useEffect(() => {
    if (propose !== null) retenir({ niveauPropose: seanceId });
  }, [propose, seanceId]);

  if (propose === null || reponse === 'refuse') return null;
  if (reponse === 'accepte') {
    return (
      <Section>
        <Message ton="succes" annoncer>
          Tes prochaines séances sont au niveau {NOMS_NIVEAUX[propose]}.
        </Message>
      </Section>
    );
  }
  const accepter = async () => {
    setOccupe(true);
    try {
      // Le profil actuel, pas celui de l'arrivée : une zone a pu être déclarée ailleurs.
      const [courant, epoqueActuelle] = await Promise.all([depot.lireProfil(), depot.lireEpoque()]);
      if (!courant || epoqueActuelle !== epoque) return allerOnglet('/');
      await depot.enregistrerProfil({ ...courant, niveau: propose });
      setReponse('accepte');
    } catch (e) {
      setErreur(messageErreur(e));
    }
    setOccupe(false);
  };
  return (
    <Section>
      {erreur && (
        <Message ton="attention" titre="Niveau pas enregistré" annoncer>
          {erreur}
        </Message>
      )}
      <PropositionNiveau
        actuel={actuel}
        propose={propose}
        occupe={occupe}
        onAccepter={() => void accepter()}
        onRefuser={() => setReponse('refuse')}
      />
    </Section>
  );
}
