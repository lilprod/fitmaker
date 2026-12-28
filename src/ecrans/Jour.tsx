import { useCallback, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { Navigate, useLocation, useNavigate, useSearchParams } from 'react-router';
import type { DateLocale, EtatLecteur, Profil, Seance, SeanceRealisee } from '../contrats';
import { calculerSuivi } from '../donnees';
import { debloquerSon } from '../lecteur';
import { zonesExcluesParGenes } from '../moteur';
import {
  ActionsSecondaires, Bouton, Chargement, Choix, Dialogue, Ecran, Message, PICTO_REPOS, RepriseSeance, Section,
  Terrain,
} from '../ui';
import { messageErreur, useApplication } from './application';
import { Barre } from './Barre';
import { EcranErreur } from './EcranErreur';
import { avecSeance, ecarter, estFinie } from './inachevee';
import { useAujourdhui, useLecture } from './lecture';
import { usePersistance } from './persistance';
import { useRetour } from './navigation';
import { Programme } from './Programme';
import {
  autreVariante, DUREES, dureesPossibles, garderChoix, lireChoix, proposer, repriseSure, secondesRestantes,
  type ChoixDuJour, type Minutes,
} from './seanceDuJour';
import { enumerer, ficheDe, MATERIEL, MOUVEMENTS, OBJECTIFS, ZONES } from './textes';

const TOUT_LE_MATERIEL: Profil['materiel'] = ['tapis', 'chaise', 'mur', 'elastique', 'halteres'];

const ecouter = (avertir: () => void) => {
  window.addEventListener('online', avertir);
  window.addEventListener('offline', avertir);
  return () => {
    window.removeEventListener('online', avertir);
    window.removeEventListener('offline', avertir);
  };
};

export function Jour() {
  const { depot } = useApplication();
  const lire = useCallback(async () => {
    const [profil, historique, enCours] = await Promise.all([
      depot.lireProfil(), depot.lireHistorique(), depot.lireSeanceEnCours(),
    ]);
    const lu = { profil, historique, enCours, echec: null as string | null, ecartee: false };
    // Une séance finie jamais rangée, ou qui ne respecte plus les règles, n'a plus rien à faire ici.
    const caduque = enCours !== null && profil !== null && !repriseSure(enCours, profil, historique);
    if (!enCours || !(estFinie(enCours) || caduque)) return lu;
    try {
      if (estFinie(enCours)) await depot.enregistrerSeanceEnCours(null);
      else await ecarter(depot, enCours);
    } catch (e) {
      // Elle reste à ranger : on le dit, et ses gênes comptent déjà.
      return { ...lu, historique: avecSeance(historique, enCours), echec: messageErreur(e) };
    }
    return {
      profil,
      historique: await depot.lireHistorique(),
      enCours: null,
      echec: null,
      ecartee: !estFinie(enCours) && enCours.actifMs > 0,
    };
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
  const { profil, historique, enCours, echec, ecartee } = lecture.donnees;
  if (!profil) return <Navigate to="/bienvenue/1" replace />;
  return (
    <Contenu
      key={aujourdhui}
      aujourdhui={aujourdhui}
      profil={profil}
      historique={historique}
      enCours={enCours}
      echec={echec}
      ecartee={ecartee}
      recharger={recharger}
    />
  );
}

interface ProprietesContenu {
  aujourdhui: DateLocale;
  profil: Profil;
  historique: readonly SeanceRealisee[];
  enCours: EtatLecteur | null;
  /** Une séance n'a pas pu être rangée dans l'historique. */
  echec: string | null;
  /** Une séance interrompue vient d'être mise de côté, sans qu'on la propose. */
  ecartee: boolean;
  recharger: () => void;
}

function Contenu({ aujourdhui, profil, historique, enCours, echec, ecartee, recharger }: ProprietesContenu) {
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
  usePersistance(historique);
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

  /** La séance quittée reste dans l'historique : ses minutes et ses gênes ont bien eu lieu. */
  const repartir = (etat: EtatLecteur) => enregistrer(() => ecarter(depot, etat));

  const avis: ReactNode[] = [];
  const message = erreur ?? erreurPreferences;
  if (message) avis.push(<Message key="erreur" ton="attention" annoncer>{message}</Message>);
  if (echec) {
    avis.push(
      <Message
        key="rangement"
        ton="attention"
        titre="Ta dernière séance n’est pas encore rangée"
        annoncer
        actions={<Bouton variante="secondaire" onClick={recharger}>Réessayer</Bouton>}
      >
        {echec}
      </Message>,
    );
  }
  if (ecartee) {
    avis.push(
      <Message key="ecartee">
        Ta séance interrompue ne correspond plus à tes réglages. Ce que tu as fait reste dans ton suivi.
      </Message>,
    );
  }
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
    const exercices = reprise.seance.etapes.filter((e) => e.type === 'exercice');
    const faits = reprise.resultats.filter(
      (r) => r.resultat === 'faite' && reprise.seance.etapes[r.indexEtape]?.type === 'exercice',
    ).length;
    // Il reste toujours un exercice : une séance finie n'arrive pas ici.
    const fiche = ficheDe((prochaine ?? exercices.at(-1)!).exerciceId);
    return cadre(
      <RepriseSeance
        exercice={fiche}
        minutesRestantes={Math.max(1, Math.round(secondesRestantes(reprise) / 60))}
        progression={{ faits, total: exercices.length }}
        {...(reprise.seance.dateLocale === aujourdhui && { quand: 'aujourd’hui' })}
        onReprendre={() => commencer(reprise.seance, profil)}
        onNouvelle={() => void repartir(reprise)}
      />,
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
    // Proposé seulement si cela change vraiment quelque chose. Les zones à ménager ne sont jamais en jeu.
    const avecTout = proposer({ ...profil, materiel: TOUT_LE_MATERIEL }, historique, choix).resultat.ok;
    const menagees = entree.profil.zonesSensibles.length > 0 || zonesExcluesParGenes(historique, aujourdhui).length > 0;
    return (
      <>
        {cadre(
          <Terrain titre="Aujourd’hui" sousTitre={resumeSemaine} />,
          <Section>
            <Message
              ton="attention"
              titre="Pas assez d’exercices pour cette séance"
              actions={
                (possibles.length > 0 || avecTout) && (
                  <>
                    {possibles.length > 0 && <Bouton onClick={ouvrirDurees}>Choisir une autre durée</Bouton>}
                    {avecTout && (
                      <Bouton variante="secondaire" onClick={() => void naviguer('/reglages?regler=materiel')}>
                        Revoir mon matériel
                      </Bouton>
                    )}
                  </>
                )
              }
            >
              Avec tes réglages actuels, {manques}.
              {menagees && ' Tes zones à ménager restent respectées.'}{' '}
              {possibles.length > 0
                ? 'Une autre durée permet de composer une séance.'
                : avecTout
                  ? 'Du matériel en plus permettrait d’en composer une.'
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
