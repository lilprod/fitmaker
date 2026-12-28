import { useCallback, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import type { DateLocale, EtatLecteur, Profil, Seance, SeanceRealisee } from '../contrats';
import { calculerSuivi, dateLocaleDe } from '../donnees';
import { debloquerSon } from '../lecteur';
import { zonesExcluesParGenes } from '../moteur';
import {
  ActionsSecondaires, Bouton, Chargement, Choix, Dialogue, Ecran, Message, PICTO_REPOS, Section, Terrain,
} from '../ui';
import { messageErreur, useApplication } from './application';
import { Barre } from './Barre';
import { EcranErreur } from './EcranErreur';
import { useLecture } from './lecture';
import { useRetour } from './navigation';
import { Programme } from './Programme';
import {
  autreVariante, DUREES, dureesPossibles, garderChoix, lireChoix, proposer, repriseSure, secondesRestantes,
  type ChoixDuJour, type Minutes,
} from './seanceDuJour';
import { enumerer, ficheDe, MATERIEL, MOUVEMENTS, OBJECTIFS, ZONES } from './textes';

const ecouter = (avertir: () => void) => {
  window.addEventListener('online', avertir);
  window.addEventListener('offline', avertir);
  return () => {
    window.removeEventListener('online', avertir);
    window.removeEventListener('offline', avertir);
  };
};

/** La date change si l'application reste ouverte après minuit. */
function useAujourdhui(): DateLocale {
  const [date, setDate] = useState(() => dateLocaleDe(new Date()));
  useEffect(() => {
    const revoir = () => setDate(dateLocaleDe(new Date()));
    document.addEventListener('visibilitychange', revoir);
    return () => document.removeEventListener('visibilitychange', revoir);
  }, []);
  return date;
}

export function Jour() {
  const { depot } = useApplication();
  const lire = useCallback(async () => {
    const [profil, historique, enCours] = await Promise.all([
      depot.lireProfil(), depot.lireHistorique(), depot.lireSeanceEnCours(),
    ]);
    return { profil, historique, enCours };
  }, [depot]);
  const { lecture, recharger } = useLecture(lire);
  const aujourdhui = useAujourdhui();

  if (lecture.etat === 'erreur') return <EcranErreur message={lecture.message} onReessayer={recharger} />;
  if (lecture.etat === 'chargement') {
    return (
      <Ecran colonnes onglets={<Barre actif="jour" />}>
        <Terrain titre="Aujourd’hui">
          <Chargement libelle="Ta séance se prépare" />
        </Terrain>
      </Ecran>
    );
  }
  const { profil, historique, enCours } = lecture.donnees;
  if (!profil) return <Navigate to="/bienvenue/1" replace />;
  return (
    <Contenu
      key={aujourdhui}
      aujourdhui={aujourdhui}
      profil={profil}
      historique={historique}
      enCours={enCours}
      recharger={recharger}
    />
  );
}

interface ProprietesContenu {
  aujourdhui: DateLocale;
  profil: Profil;
  historique: readonly SeanceRealisee[];
  enCours: EtatLecteur | null;
  recharger: () => void;
}

function Contenu({ aujourdhui, profil, historique, enCours, recharger }: ProprietesContenu) {
  const { depot, erreurPreferences } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  const lieu = useLocation();
  const [parametres, setParametres] = useSearchParams();
  const [choix, setChoix] = useState(() => lireChoix(aujourdhui));
  const [erreur, setErreur] = useState<string | null>(null);
  const horsLigne = !useSyncExternalStore(ecouter, () => navigator.onLine);

  const { entree, resultat } = useMemo(() => proposer(profil, historique, choix), [profil, historique, choix]);
  const reprise = useMemo(() => repriseSure(enCours, profil, historique), [enCours, profil, historique]);
  const semaine = calculerSuivi(historique, profil, aujourdhui).semaine;
  const resumeSemaine = `${semaine.seances} ${semaine.seances > 1 ? 'séances' : 'séance'} sur ${semaine.objectif} cette semaine`;
  const faite = historique.some((s) => s.dateLocale === aujourdhui && s.statut === 'terminee');
  const zonesAProposer = zonesExcluesParGenes(historique, aujourdhui).filter((z) => !profil.zonesSensibles.includes(z));

  const changer = (nouveau: ChoixDuJour) => {
    garderChoix(nouveau);
    setChoix(nouveau);
  };
  /** La fenêtre des durées a son entrée d'historique : le bouton retour la ferme. */
  const ouvrirDurees = () =>
    setParametres((p) => {
      p.set('duree', '');
      return p;
    });
  const fermerDurees = () => retour('/');

  const commencer = (seance: Seance, profilSeance: Profil) => {
    debloquerSon(); // iOS n'autorise le son que depuis un geste.
    void naviguer('/seance', { state: { seance, profil: profilSeance } });
  };

  const enregistrer = async (operation: () => Promise<void>) => {
    try {
      await operation();
      setErreur(null);
      recharger();
    } catch (e) {
      setErreur(messageErreur(e));
    }
  };

  /** La séance abandonnée reste dans l'historique : ses minutes actives ont bien été faites. */
  const repartir = (etat: EtatLecteur) =>
    enregistrer(async () => {
      if (etat.actifMs > 0) {
        await depot.enregistrerSeance({
          id: etat.seance.id,
          seance: etat.seance,
          dateLocale: etat.seance.dateLocale,
          statut: 'abandonnee',
          actifSecondes: Math.round(etat.actifMs / 1000),
          resultats: etat.resultats,
          ressenti: null,
          // Les gênes déjà notées pour cette séance restent : elles protègent les suivantes.
          genes: historique.find((s) => s.id === etat.seance.id)?.genes ?? [],
        });
      }
      await depot.enregistrerSeanceEnCours(null);
    });

  const avis: ReactNode[] = [];
  const message = erreur ?? erreurPreferences;
  if (message) avis.push(<Message key="erreur" ton="attention" annoncer>{message}</Message>);
  if (horsLigne) {
    avis.push(<Message key="reseau" ton="horsLigne">Tu es hors ligne. Ta séance fonctionne quand même.</Message>);
  }
  for (const zone of zonesAProposer) {
    avis.push(
      <Message
        key={zone}
        titre={`${ZONES[zone]} : une zone à ménager\u00a0?`}
        actions={
          <Bouton
            variante="secondaire"
            onClick={() =>
              void enregistrer(() =>
                depot.enregistrerProfil({ ...profil, zonesSensibles: [...profil.zonesSensibles, zone] }),
              )
            }
          >
            La ménager désormais
          </Bouton>
        }
      >
        Tu as signalé deux gênes à cet endroit. Les exercices qui chargent cette zone sont écartés pour l’instant.
        Si la gêne dure, parles-en à un professionnel de santé.
      </Message>,
    );
  }
  const blocAvis = avis.length > 0 && <Section>{avis}</Section>;
  const cadre = (terrain: ReactNode, suite: ReactNode) => (
    <Ecran colonnes onglets={<Barre actif="jour" />}>
      {terrain}
      {/* Défile seul sur grand écran : doit donc être atteignable au clavier. */}
      <div role="region" aria-label="Détail de la séance" tabIndex={0}>
        {blocAvis}
        {suite}
      </div>
    </Ecran>
  );

  if (reprise) {
    const prochaine = reprise.seance.etapes.slice(reprise.indexEtape).find((e) => e.type === 'exercice');
    const fiche = prochaine ? ficheDe(prochaine.exerciceId) : null;
    const minutes = Math.max(1, Math.round(secondesRestantes(reprise) / 60));
    return cadre(
      <Terrain
        titre="Tu avais commencé"
        sousTitre="Ta séance t’attend là où tu l’as laissée."
        {...(fiche && { animation: fiche.animation, libelleAnimation: `Démonstration : ${fiche.nom}` })}
        valeur={minutes}
        unite={minutes > 1 ? 'minutes restantes' : 'minute restante'}
        details={fiche ? [`Prochain exercice\u00a0: ${fiche.nom.toLocaleLowerCase('fr')}`] : []}
      >
        <Bouton icone="lecture" onClick={() => commencer(reprise.seance, profil)}>
          Reprendre la séance
        </Bouton>
        <Bouton variante="lien" onClick={() => void repartir(reprise)}>
          Repartir sur une nouvelle séance
        </Bouton>
      </Terrain>,
      <Programme seance={reprise.seance} />,
    );
  }

  if (faite && !parametres.has('autre')) {
    return cadre(
      <Terrain
        titre="C’est fait pour aujourd’hui"
        sousTitre="Le repos fait partie de l’entraînement."
        animation={PICTO_REPOS}
        valeur={semaine.seances}
        unite={`${semaine.seances > 1 ? 'séances' : 'séance'} sur ${semaine.objectif}`}
        details={['cette semaine']}
      >
        <Bouton variante="secondaire" onClick={() => void naviguer(`${lieu.pathname}?autre`)}>
          Faire une autre séance
        </Bouton>
      </Terrain>,
      null,
    );
  }

  const durees = (possibles: readonly Minutes[]) => (
    <Dialogue ouvert={parametres.has('duree')} titre="Combien de temps ?" onFermer={fermerDurees}>
      <Choix
        legende="Durée de la séance"
        disposition="chiffres"
        options={possibles.map((n) => ({ valeur: n, titre: String(n), detail: 'minutes' }))}
        valeur={entree.profil.minutesParSeance}
        onChoisir={(minutes) => {
          changer({ ...choix, minutes });
          fermerDurees();
        }}
      />
    </Dialogue>
  );

  if (!resultat.ok) {
    const possibles = dureesPossibles(profil, historique, choix);
    const { mouvementsManquants } = resultat;
    // Au-delà de trois, la liste n'apprend plus rien.
    const manques =
      mouvementsManquants.length <= 3
        ? `il manque des exercices pour ${enumerer(mouvementsManquants.map((m) => MOUVEMENTS[m]))}`
        : 'il ne reste pas assez d’exercices pour composer une séance complète';
    return (
      <>
        {cadre(
          <Terrain titre="Aujourd’hui" sousTitre={resumeSemaine} />,
          <Section>
            <Message
              ton="attention"
              titre="Pas assez d’exercices pour cette séance"
              actions={
                possibles.length > 0 && <Bouton onClick={ouvrirDurees}>Choisir une autre durée</Bouton>
              }
            >
              Avec tes réglages actuels, {manques}.
              {entree.profil.zonesSensibles.length > 0 && ' Tes zones à ménager restent respectées.'}{' '}
              {possibles.length > 0
                ? 'Une autre durée permet de composer une séance.'
                : 'Aucune durée ne convient pour le moment.'}{' '}
              Tu peux aussi en parler à un professionnel de santé, qui saura te dire quels mouvements te conviennent.
            </Message>
          </Section>,
        )}
        {durees(possibles)}
      </>
    );
  }

  const { seance } = resultat;
  const principal = seance.etapes.find((e) => e.type === 'exercice' && e.phase === 'principal');
  const fiche = principal?.type === 'exercice' ? ficheDe(principal.exerciceId) : null;
  const materiel = [
    ...new Set(seance.etapes.flatMap((e) => (e.type === 'exercice' ? ficheDe(e.exerciceId).materiel : []))),
  ];
  return (
    <>
      {cadre(
        <Terrain
          titre="Aujourd’hui"
          sousTitre={resumeSemaine}
          {...(fiche && { animation: fiche.animation, libelleAnimation: `Démonstration : ${fiche.nom}` })}
          valeur={Math.round(seance.dureeEstimeeSecondes / 60)}
          unite="minutes"
          details={[
            OBJECTIFS[seance.objectif],
            materiel.length > 0 ? `Avec ${enumerer(materiel.map((m) => MATERIEL[m]))}` : 'Sans matériel',
          ]}
        >
          <Bouton icone="lecture" onClick={() => commencer(seance, entree.profil)}>
            Commencer
          </Bouton>
          <ActionsSecondaires>
            <Bouton variante="lien" onClick={ouvrirDurees}>
              Changer la durée
            </Bouton>
            <Bouton variante="lien" onClick={() => changer(autreVariante(profil, historique, choix, seance))}>
              Une autre séance
            </Bouton>
          </ActionsSecondaires>
        </Terrain>,
        <Programme seance={seance} />,
      )}
      {durees(DUREES)}
    </>
  );
}
