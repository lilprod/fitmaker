import { useCallback, useState } from 'react';
import { Navigate, useParams } from 'react-router';
import type { Profil, SeanceRealisee } from '../contrats';
import { calculerSuivi, dateLocaleDe } from '../donnees';
import { Bouton, Chargement, Choix, Ecran, Message, PICTO_BOUGER, PICTO_FIN, Section, Semaine, Terrain } from '../ui';
import { messageErreur, useApplication } from './application';
import { EcranErreur } from './EcranErreur';
import { useLecture } from './lecture';
import { useRetour } from './navigation';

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
    const [profil, historique] = await Promise.all([depot.lireProfil(), depot.lireHistorique()]);
    return { profil, historique };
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
  const { profil, historique } = lecture.donnees;
  const realisee = historique.find((s) => s.id === id);
  if (!profil || !realisee) return <Navigate to="/" replace />;
  return <Bilan profil={profil} historique={historique} realisee={realisee} />;
}

function Bilan({
  profil, historique, realisee,
}: { profil: Profil; historique: readonly SeanceRealisee[]; realisee: SeanceRealisee }) {
  const { depot } = useApplication();
  const retour = useRetour();
  const [ressenti, setRessenti] = useState(realisee.ressenti);
  const [enregistre, setEnregistre] = useState(realisee.ressenti);
  const [erreur, setErreur] = useState<string | null>(null);

  const { semaine } = calculerSuivi(historique, profil, dateLocaleDe(new Date()));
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
      await depot.enregistrerSeance({ ...realisee, ressenti: choix });
      setErreur(null);
      setEnregistre(choix);
    } catch (e) {
      setErreur(messageErreur(e));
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
        <Section>
          <Semaine seances={semaine.seances} objectif={semaine.objectif} />
        </Section>
      </div>
    </Ecran>
  );
}
