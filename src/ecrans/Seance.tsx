import { useCallback, useEffect, useEffectEvent, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router';
import type {
  Depot, EtatLecteur, Profil, Seance as SeanceProposee, SeanceRealisee,
} from '../contrats';
import { CATALOGUE } from '../contenu';
import { ErreurDepot } from '../donnees';
import { LecteurSeance } from '../lecteur';
import { Chargement, Ecran, Section } from '../ui';
import { useApplication } from './application';
import { EcranErreur } from './EcranErreur';
import { avecSeance, ecarter, estFinie } from './inachevee';
import { useLecture } from './lecture';
import { useRetour } from './navigation';
import {
  conforme, motifCaduque, sansSesGenes, signalerEcart, tropAncienne, type Minutes,
} from './seanceDuJour';

/** Ce que « Aujourd'hui » transmet. Le profil n'y est pas : il est toujours relu dans le dépôt. */
export interface Depart {
  seance: SeanceProposee;
  /** Durée choisie pour aujourd'hui. */
  minutes: Minutes;
  /** Époque des données au moment de « Commencer » : un effacement depuis annule le départ. */
  epoque: string;
}

/** P3 : ouvre le lecteur avec la séance choisie sur « Aujourd'hui ». */
export function Seance() {
  const depart = useLocation().state as Depart | null;
  if (!depart) return <Navigate to="/" replace />;
  return <Ouverture depart={depart} />;
}

const donneesRemplacees = (e: unknown) => e instanceof ErreurDepot && e.code === 'donnees_remplacees';

/** Une fois scellé, le lecteur n'écrit plus : la séance mise de côté ne revient pas à sa fermeture. */
function creerSceau(depot: Depot) {
  let scelle = false;
  const depotScelle: Depot = {
    ...depot,
    enregistrerSeance: (seance, epoque) => (scelle ? Promise.resolve() : depot.enregistrerSeance(seance, epoque)),
    enregistrerSeanceEnCours: (etat, epoque) =>
      scelle ? Promise.resolve() : depot.enregistrerSeanceEnCours(etat, epoque),
  };
  return {
    depot: depotScelle,
    poser: () => {
      scelle = true;
    },
  };
}

type Ouvert =
  | { retour: true }
  | {
      retour: false;
      epoque: string;
      profil: Profil;
      reprise: EtatLecteur | null;
      historique: readonly SeanceRealisee[];
    };

/**
 * Lit les données et contrôle la séance avec le profil actuel : il a pu changer dans une autre
 * fenêtre, ou depuis la fermeture de l'application.
 */
async function ouvrirSeance(depot: Depot, depart: Depart): Promise<Ouvert> {
  const epoque = await depot.lireEpoque();
  if (depart.epoque !== epoque) return { retour: true };
  const [profil, enCours] = await Promise.all([depot.lireProfil(), depot.lireSeanceEnCours()]);
  // Sans profil, les données ont été effacées.
  if (!profil) return { retour: true };
  const { id } = depart.seance;
  const reprise = enCours?.seance.id === id ? enCours : null;
  // Une autre séance inachevée est rangée avant que celle-ci ne prenne sa place. Une séance finie
  // l'est par le dépôt lui-même.
  if (enCours && !reprise && !estFinie(enCours)) await ecarter(depot, enCours, epoque);
  const lu = await depot.lireHistorique();
  const historique = reprise ? lu : avecSeance(lu, enCours);
  // Déjà faite ou quittée : le bouton « suivant » du navigateur ne la relance pas. Tant qu'il reste un
  // état à reprendre, une entrée d'historique n'est qu'une gêne notée en cours de route.
  if (reprise ? estFinie(reprise) : historique.some((s) => s.id === id)) return { retour: true };

  const interrompue = reprise && reprise.statut !== 'pret';
  if (interrompue && historique.some((s) => s.id === id && s.statut === 'terminee')) return { retour: true };
  const seance = reprise?.seance ?? depart.seance;
  const actuel = { ...profil, minutesParSeance: depart.minutes };
  const motif = interrompue
    ? motifCaduque(reprise, actuel, sansSesGenes(historique, id), Date.now())
    : conforme(seance, 0, actuel, historique) ? null : 'reglages';
  if (motif) {
    // Annoncé avant le rangement : le message ne dépend pas de la suite.
    signalerEcart({ motif, gardee: (reprise?.actifMs ?? 0) > 0 });
    if (reprise) await ecarter(depot, reprise, epoque);
    return { retour: true };
  }
  return { retour: false, epoque, profil: actuel, reprise, historique };
}

function Ouverture({ depart: recu }: { depart: Depart }) {
  // Retenu une fois : le routeur rend un nouvel objet à chaque entrée d'historique, fenêtres du lecteur
  // comprises, et la séance ne doit pas être relue en cours de route.
  const [depart] = useState(recu);
  const { depot, preferences, changerPreferences } = useApplication();
  const naviguer = useNavigate();
  const retour = useRetour();
  const [sceau] = useState(() => creerSceau(depot));
  const [sortie, setSortie] = useState(false);
  const [pauseTropLongue, setPauseTropLongue] = useState(false);
  // Lu une seule fois : le lecteur enregistre ensuite son propre état.
  const lire = useCallback(
    () =>
      ouvrirSeance(depot, depart).catch((e: unknown): Ouvert => {
        if (donneesRemplacees(e)) return { retour: true };
        throw e;
      }),
    [depot, depart],
  );
  const { lecture, recharger } = useLecture(lire);

  const finir = useCallback(
    (realisee: SeanceRealisee) => void naviguer(`/fin/${encodeURIComponent(realisee.id)}`, { replace: true }),
    [naviguer],
  );

  const ouverte = lecture.etat === 'pret' && !lecture.donnees.retour ? lecture.donnees : null;

  /** Au retour sur la fenêtre : les données ont pu changer ailleurs. Tout va bien : on ne touche à rien. */
  const controler = useEffectEvent(async (longueAbsence: boolean) => {
    if (!ouverte) return;
    const { epoque } = ouverte;
    const initiale = ouverte.reprise?.seance ?? depart.seance;
    const { id } = initiale;
    try {
      // Effacées ou importées ailleurs : le lecteur le voit lui-même, le dit et propose l'accueil.
      if ((await depot.lireEpoque()) !== epoque) return;
      const [profil, historique, enCours] = await Promise.all([
        depot.lireProfil(), depot.lireHistorique(), depot.lireSeanceEnCours(),
      ]);
      if (!profil) return setSortie(true);
      const notee = historique.find((s) => s.id === id);
      const etat = enCours?.seance.id === id ? enCours : null;
      // Finie : le lecteur ou le bilan s'en chargent.
      if (notee?.statut === 'terminee' || (etat && estFinie(etat))) return;
      // Si une autre fenêtre a pris la place, la séance rangée dans l'historique dit où l'on en était.
      const motif = longueAbsence
        ? 'anciennete'
        : conforme(
            etat?.seance ?? notee?.seance ?? initiale,
            etat?.indexEtape ?? notee?.resultats.length ?? 0,
            profil,
            sansSesGenes(historique, id),
          ) ? null : 'reglages';
      if (!motif) return;
      sceau.poser();
      signalerEcart({ motif, gardee: (etat?.actifMs ?? 0) > 0 || (notee?.actifSecondes ?? 0) > 0 });
      // Sans rangement possible, « Aujourd'hui » réessaie et le dit.
      if (etat) await ecarter(depot, etat, epoque).catch(() => {});
      setSortie(true);
    } catch {
      // Le stockage ne répond pas : le lecteur le signale à sa prochaine écriture. Après une longue
      // absence, il ne reprendra pas : « Aujourd'hui » dira ce qui ne va pas.
      if (longueAbsence) setSortie(true);
    }
  });
  useEffect(() => {
    let cacheeA: number | null = null;
    const visibilite = () => {
      if (document.visibilityState === 'hidden') {
        cacheeA ??= Date.now();
        return;
      }
      const longue = cacheeA !== null && tropAncienne(cacheeA, Date.now());
      cacheeA = null;
      void controler(longue);
    };
    // Deux fenêtres côte à côte restent visibles : la prise de focus compte aussi.
    const focus = () => void controler(false);
    document.addEventListener('visibilitychange', visibilite);
    window.addEventListener('focus', focus);
    return () => {
      document.removeEventListener('visibilitychange', visibilite);
      window.removeEventListener('focus', focus);
    };
  }, []);

  // La fenêtre est restée visible, séance en pause : la limite d'une heure vaut aussi.
  useEffect(() => {
    if (!pauseTropLongue) return;
    const attente = setTimeout(() => void controler(true));
    return () => clearTimeout(attente);
  }, [pauseTropLongue]);

  if (sortie) return <Navigate to="/" replace />;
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
  if (lecture.donnees.retour) return <Navigate to="/" replace />;
  const { profil, historique, reprise, epoque } = lecture.donnees;
  const seance = reprise?.seance ?? depart.seance;
  return (
    <LecteurSeance
      seance={seance}
      reprise={reprise}
      entree={{ profil, catalogue: CATALOGUE, historique, dateLocale: seance.dateLocale, graine: seance.graine }}
      depot={sceau.depot}
      epoque={epoque}
      preferences={preferences}
      onPreferences={changerPreferences}
      onFin={finir}
      onReporter={() => retour('/')}
      reprisePermise={(depuis) => {
        if (!tropAncienne(depuis, Date.now())) return true;
        setPauseTropLongue(true);
        return false;
      }}
    />
  );
}
