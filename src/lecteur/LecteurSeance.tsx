/** Écran P3 : fait tourner `reduireLecteur`, l'affiche, et traduit ses signaux. */
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type {
  ActionLecteur, EtatLecteur, ProprietesLecteurSeance, Seance, SeanceRealisee, ZoneSensible,
} from '../contrats';
import { ajouterGene, creerLecteur, exerciceConcerne, reduireLecteur, remplacerExercice } from '../moteur';
import { CadreSeance, DialogueGene, DialogueQuitter } from '../ui';
import { useClavier } from './clavier';
import { DialogueSansRemplacement } from './DialogueSansRemplacement';
import { DialogueSon } from './DialogueSon';
import { FinSeance, SeanceRemplacee } from './FinSeance';
import { chercherCalme, entreeAvecGenes, realisee, resteUnDanger, tenter } from './gene';
import { Retenue } from './Retenue';
import { useRetourFerme } from './retour';
import { creerSauvegarde, lireGenes, reunirGenes } from './sauvegarde';
import { debloquerSon, jouerSon, sonDesSignaux, sonDisponible } from './sons';
import { useVeille } from './veille';
import { vibrer } from './vibrations';
import { taire, useAnnonceVocale } from './voix';
import { estPreparation, fiche, vueSeance } from './vue';

const TIC_MS = 100;
/** Avec l'écriture à chaque étape, une fermeture brutale perd moins de 5 s. */
const SAUVEGARDE_MS = 2000;
const MESSAGE_MS = 6000;
/** Un double appui ne doit pas passer ou valider deux étapes. */
const DOUBLE_APPUI_MS = 600;
/** Retiré de lui-même dès que le son est débloqué. */
const PAS_DE_SON = 'Pas de son pour l’instant\u00a0: suis le texte, ou touche l’écran.';

type Fenetre = null | 'gene' | 'quitter' | 'son' | { calme: Seance | null };

const estFinie = (etat: EtatLecteur) => etat.statut === 'terminee' || etat.statut === 'abandonnee';

/** Une séance retrouvée attend la personne : rien ne s'est compté depuis la fermeture. */
function etatInitial(seance: Seance, reprise: EtatLecteur | null): EtatLecteur {
  if (!reprise) return creerLecteur(seance);
  return reprise.statut === 'en_cours' ? { ...reprise, statut: 'pause' } : reprise;
}

export function LecteurSeance({
  seance, reprise, entree, depot, epoque, preferences, onPreferences, onFin, onReporter, reprisePermise,
}: ProprietesLecteurSeance) {
  const [etat, setEtat] = useState(() => etatInitial(seance, reprise));
  const [genes, setGenes] = useState<SeanceRealisee['genes']>(reprise?.genes ?? []);
  const [fenetre, setFenetre] = useState<Fenetre>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [avertissements, setAvertissements] = useState<readonly string[]>(() =>
    reprise && !estFinie(reprise) ? ['On reprend là où tu en étais.'] : [],
  );
  const [annonceTue, setAnnonceTue] = useState('');
  const [echec, setEchec] = useState<{ gardee: boolean } | null>(null);
  /** Données effacées ou importées dans une autre fenêtre : tout s'arrête. */
  const [remplacees, setRemplacees] = useState(false);
  /** Une de plus à chaque fenêtre refermée par un bouton qui laisse « Reprendre » sous le doigt. */
  const [retenue, setRetenue] = useState(0);

  // Les gestes et les minuteries lisent toujours le dernier état, sans attendre le rendu.
  const etatRef = useRef(etat);
  const entreeRef = useRef(entree);
  const dernierChangement = useRef(0);
  const reprendreEnFermant = useRef(false);
  const finLancee = useRef(false);
  const finSignalee = useRef(false);
  const enPauseDepuis = useRef(reprise?.dernierTicMs ?? null);

  const avertir = (texte: string) =>
    setAvertissements((avant) => (avant.includes(texte) ? avant : [...avant, texte]));

  const [sauvegarde] = useState(() =>
    creerSauvegarde(depot, epoque, {
      onPanne: () =>
        setAvertissements((avant) => [...avant, 'Sauvegarde impossible\u00a0: garde FitMaker ouvert jusqu’à la fin.']),
      onRemplacees: () => setRemplacees(true),
    }),
  );

  function agir(action: ActionLecteur): EtatLecteur {
    const avant = etatRef.current;
    if (sauvegarde.perimee()) return avant;
    const { etat: apres, signaux } = reduireLecteur(avant, action, Date.now());
    if (apres === avant) return avant;
    if (apres.statut === 'pause' && avant.statut !== 'pause') enPauseDepuis.current = Date.now();
    etatRef.current = apres;
    setEtat(apres);

    if (signaux.some((s) => s.type === 'debut_etape')) {
      dernierChangement.current = Date.now();
      setMessage(null);
    }
    if (signaux.some((s) => s.type === 'pause_automatique')) {
      setMessage('Séance mise en pause pendant ton absence.');
    }
    // La voix se tait avant le compte à rebours.
    if (signaux.some((s) => s.type === 'compte_a_rebours')) taire();
    const son = sonDesSignaux(signaux, apres.seance.etapes);
    if (son && (apres.statut === 'en_cours' || apres.statut === 'terminee')) {
      if (preferences.sons) jouerSon(son);
      if (preferences.vibrations) vibrer(son);
    }

    const tournant = action.type === 'tic' && apres.indexEtape === avant.indexEtape && apres.statut === avant.statut;
    if (!tournant && !estFinie(apres)) void sauvegarde.etat(apres);
    return apres;
  }

  /* ───── Départ et horloge ───── */

  const demarrer = useEffectEvent(() => {
    debloquerSon(); // suffit hors iOS ; iOS exige l'appel dans le geste « Commencer »
    if (etatRef.current.statut === 'pret') agir({ type: 'demarrer' });
  });
  useEffect(() => demarrer(), []);

  const tic = useEffectEvent(() => agir({ type: 'tic' }));
  const sauver = useEffectEvent(() => void sauvegarde.etat(etatRef.current));
  const enCours = etat.statut === 'en_cours' && !remplacees;
  useEffect(() => {
    if (!enCours) return;
    const horloge = setInterval(() => tic(), TIC_MS);
    const copie = setInterval(() => sauver(), SAUVEGARDE_MS);
    return () => {
      clearInterval(horloge);
      clearInterval(copie);
    };
  }, [enCours]);

  const quitterLaPage = useEffectEvent(() => {
    if (!estFinie(etatRef.current) && etatRef.current.statut !== 'pret') sauver();
  });
  /** En pause, rien n'est écrit : au retour, on vérifie que les données sont toujours les mêmes. */
  const verifierEpoque = useEffectEvent(() => {
    if (epoque === undefined) return;
    depot.lireEpoque().then(
      (actuelle) => actuelle !== epoque && sauvegarde.perimer(),
      () => {}, // la prochaine écriture dira ce qui ne va pas
    );
  });
  useEffect(() => {
    const visibilite = () => {
      if (document.visibilityState === 'visible') {
        verifierEpoque();
        return void tic(); // voit tout de suite une suspension
      }
      taire();
      quitterLaPage();
    };
    const retourDansLaFenetre = () => verifierEpoque();
    const fermeture = () => {
      taire();
      quitterLaPage();
    };
    document.addEventListener('visibilitychange', visibilite);
    window.addEventListener('pagehide', fermeture);
    window.addEventListener('focus', retourDansLaFenetre);
    window.addEventListener('pointerdown', debloquerSon);
    window.addEventListener('keydown', debloquerSon);
    return () => {
      document.removeEventListener('visibilitychange', visibilite);
      window.removeEventListener('pagehide', fermeture);
      window.removeEventListener('focus', retourDansLaFenetre);
      window.removeEventListener('pointerdown', debloquerSon);
      window.removeEventListener('keydown', debloquerSon);
      quitterLaPage();
    };
  }, []);

  /* ───── Ce que la personne doit savoir ───── */

  useAnnonceVocale(etat, entree.catalogue, preferences.voix && !remplacees);
  useEffect(() => {
    if (remplacees) taire();
  }, [remplacees]);

  useVeille(!estFinie(etat) && !remplacees, () =>
    avertir('Impossible de garder l’écran allumé\u00a0: touche-le de temps en temps.'),
  );

  const verifierSon = useEffectEvent(() => {
    if (preferences.sons && !sonDisponible()) avertir(PAS_DE_SON);
  });
  useEffect(() => {
    const attente = setTimeout(() => verifierSon(), 500);
    return () => clearTimeout(attente);
  }, []);

  // Un message ne s'efface que pendant que la séance tourne : en pause, on a le temps de le lire.
  const affiche = message ?? avertissements.find((a) => a !== PAS_DE_SON || !sonDisponible()) ?? null;
  const cle = `${etat.indexEtape}/${etat.statut}`;
  // La minuterie n'efface que le texte pour lequel elle a été posée : au retour d'une suspension, elle
  // peut sonner juste après qu'un autre message est arrivé.
  const effacerMessage = useEffectEvent((texte: string) => {
    if (etatRef.current.statut !== 'en_cours') return;
    setMessage((actuel) => (actuel === texte ? null : actuel));
    setAvertissements((avant) => avant.filter((a) => a !== texte));
    setAnnonceTue(cle);
  });
  useEffect(() => {
    if (!affiche || !enCours) return;
    const attente = setTimeout(() => effacerMessage(affiche), MESSAGE_MS);
    return () => clearTimeout(attente);
  }, [affiche, enCours]);

  /* ───── Bouton retour ───── */

  // Avec une fenêtre ouverte, elle se ferme et la séance reste là, en pause.
  const quandLibre = useRetourFerme(fenetre !== null && !estFinie(etat) && !remplacees, () => {
    reprendreEnFermant.current = false;
    agir({ type: 'pause' });
    setFenetre(null);
  });

  /* ───── Fin ───── */

  async function enregistrerFin() {
    setEchec(null);
    const fin = etatRef.current;
    // Si l'historique échoue, la séance finie reste là : le dépôt la sauvera avant de la remplacer.
    const gardee = sauvegarde.etat(fin);
    let enregistree: SeanceRealisee;
    try {
      enregistree = await sauvegarde.seance(realisee(fin, genes));
    } catch {
      setEchec({ gardee: await gardee });
      return;
    }
    await sauvegarde.effacer().catch(() => {});
    if (!sauvegarde.perimee()) signalerFin(enregistree);
  }
  /** `onFin` n'est appelé qu'une fois, même sur un double appui. */
  function signalerFin(fin: SeanceRealisee) {
    if (finSignalee.current) return;
    finSignalee.current = true;
    quandLibre(() => onFin(fin));
  }
  const finir = useEffectEvent(() => void enregistrerFin());
  const finie = estFinie(etat);
  useEffect(() => {
    if (!finie || finLancee.current) return;
    finLancee.current = true;
    finir();
  }, [finie]);

  /* ───── Gêne ───── */

  /** L'état en cours porte aussi les gênes : deux écritures valent mieux qu'une pour la sécurité. */
  function porterGenes(toutes: SeanceRealisee['genes']) {
    etatRef.current = { ...etatRef.current, genes: toutes };
    setEtat(etatRef.current);
  }

  const ouvrirSansIssue = () => {
    agir({ type: 'pause' });
    setFenetre({ calme: chercherCalme(etatRef.current, entreeRef.current) });
  };

  const relireGenes = useEffectEvent(() => {
    void lireGenes(depot, etatRef.current.seance.id)
      .catch(() => [])
      .then((lues) => {
        const dejaConnues = entree.historique.find((s) => s.id === etatRef.current.seance.id)?.genes ?? [];
        const toutes = reunirGenes(reunirGenes(etatRef.current.genes ?? [], dejaConnues), lues);
        if (toutes.length === 0) return;
        entreeRef.current = entreeAvecGenes(entreeRef.current, etatRef.current.seance, toutes);
        setGenes((avant) => reunirGenes(avant, toutes));
        porterGenes(toutes);
        // La personne a pu reprendre avant la fin de la lecture.
        if (etatRef.current.statut === 'en_cours' && resteUnDanger(etatRef.current, toutes, entree.catalogue)) {
          ouvrirSansIssue();
        }
      });
  });
  const retrouvee = reprise !== null;
  useEffect(() => {
    if (retrouvee) relireGenes();
  }, [retrouvee]);

  /** Retient la gêne tout de suite, pour la suite de la séance et pour les prochaines. */
  function noterGene(suite: typeof entree, gene: SeanceRealisee['genes'][number]) {
    entreeRef.current = suite;
    const toutes = reunirGenes(genes, [gene]);
    setGenes(toutes);
    porterGenes(toutes);
    void sauvegarde.etat(etatRef.current);
    void sauvegarde
      .seance({ ...realisee(etatRef.current, toutes), statut: 'abandonnee' })
      .catch(() => {});
    return toutes;
  }

  const nomDe = (id: string) => fiche(entree.catalogue, id).nom;

  function autreExercice(zone: ZoneSensible) {
    setFenetre(null);
    setRetenue((n) => n + 1);
    const { seance: actuelle, indexEtape } = etatRef.current;
    const concerne = exerciceConcerne(actuelle, indexEtape);
    const avant = entreeRef.current;
    noterGene(ajouterGene(avant, actuelle, concerne, zone), { zone, exerciceId: concerne });
    // Le motif contient déjà la gêne : le moteur reçoit l'entrée d'avant.
    const nouvelle = tenter(() => remplacerExercice(actuelle, indexEtape, { type: 'gene', zone }, avant));
    if (!nouvelle) return ouvrirSansIssue();
    if (nouvelle !== actuelle) agir({ type: 'remplacer', seance: nouvelle });
    setMessage(
      `On écarte «\u00a0${nomDe(concerne)}\u00a0». ${nouvelle === actuelle ? 'Rien d’autre à changer' : 'La suite est adaptée'}\u00a0: reprends quand tu veux.`,
    );
  }

  function arreter(zone: ZoneSensible | null) {
    setFenetre(null);
    const { seance: actuelle, indexEtape } = etatRef.current;
    if (zone) {
      const concerne = exerciceConcerne(actuelle, indexEtape);
      noterGene(ajouterGene(entreeRef.current, actuelle, concerne, zone), { zone, exerciceId: concerne });
    }
    agir({ type: 'abandonner' });
  }

  function passerAuCalme(calme: Seance) {
    setFenetre(null);
    setRetenue((n) => n + 1);
    agir({ type: 'remplacer', seance: calme });
    setMessage('On passe au retour au calme\u00a0: reprends quand tu veux.');
  }

  /* ───── Gestes ───── */

  const danger = () => resteUnDanger(etatRef.current, genes, entree.catalogue);
  const tropTot = () => Date.now() - dernierChangement.current < DOUBLE_APPUI_MS;

  /** Gestes qui font avancer : refusés tant qu'un exercice douloureux reste à venir. */
  function avancer(type: 'reprendre' | 'valider' | 'passer') {
    debloquerSon();
    if (danger()) return ouvrirSansIssue();
    if (type !== 'reprendre' && tropTot()) return;
    const depuis = enPauseDepuis.current;
    if (etatRef.current.statut === 'pause' && depuis !== null && reprisePermise?.(depuis) === false) return;
    agir({ type });
  }

  function tropDur() {
    if (danger()) return ouvrirSansIssue();
    if (tropTot()) return;
    dernierChangement.current = Date.now();
    const { seance: actuelle, indexEtape } = etatRef.current;
    const concerne = exerciceConcerne(actuelle, indexEtape);
    const pendantRepos = actuelle.etapes[indexEtape]?.type === 'repos';
    const nom = nomDe(concerne);
    const nouvelle = tenter(() => remplacerExercice(actuelle, indexEtape, { type: 'trop_dur' }, entreeRef.current));
    if (!nouvelle) {
      setMessage(`Pas de version plus facile pour «\u00a0${nom}\u00a0». Continue à ton rythme, ou passe.`);
      return;
    }
    if (nouvelle === actuelle) {
      setMessage(`«\u00a0${nom}\u00a0» est terminé\u00a0: rien à changer.`);
      return;
    }
    agir({ type: 'remplacer', seance: nouvelle });
    const origine = fiche(entree.catalogue, concerne);
    const plusFacile = nouvelle.etapes.slice(indexEtape).some((e) => {
      if (e.type === 'repos') return false;
      const autre = fiche(entree.catalogue, e.exerciceId);
      return autre.id === origine.plusFacileId || autre.niveau < origine.niveau;
    });
    const suite = plusFacile ? 'on passe à plus facile.' : 'on change d’exercice.';
    setMessage(pendantRepos ? `«\u00a0${nom}\u00a0»\u00a0: ${suite}` : `${suite[0]!.toUpperCase()}${suite.slice(1)}`);
  }

  function gene() {
    if (!estFinie(agir({ type: 'pause' }))) setFenetre('gene');
  }

  function quitter() {
    reprendreEnFermant.current = etatRef.current.statut === 'en_cours';
    if (!estFinie(agir({ type: 'pause' }))) setFenetre('quitter');
  }

  /** Un bouton ferme la fenêtre : le second appui d'un double appui ne touche pas ce qu'il y a dessous. */
  function fermerFenetre() {
    setFenetre(null);
    setRetenue((n) => n + 1);
  }

  function continuer() {
    fermerFenetre();
    if (reprendreEnFermant.current) avancer('reprendre');
  }

  function changerSons(nouvelles: typeof preferences) {
    debloquerSon(); // dans le geste : remettre le son ou la voix doit suffire
    onPreferences(nouvelles);
  }

  useClavier(fenetre === null && !estFinie(etat) && !remplacees, {
    pause: () => (etatRef.current.statut === 'pause' ? avancer('reprendre') : void agir({ type: 'pause' })),
    valider: () => {
      if (etatRef.current.statut === 'en_cours') avancer('valider');
    },
    passer: () => avancer('passer'),
    quitter,
  });

  const reporter = onReporter && (() => quandLibre(onReporter));

  if (remplacees) return <SeanceRemplacee gene={genes.length > 0} onReporter={reporter} />;
  if (finie) {
    return <FinSeance echec={echec} onReessayer={() => void enregistrerFin()} onReporter={reporter} />;
  }
  // Avant le départ, `etat` est « pret » : un seul rendu, aussitôt remplacé.
  const vue = vueSeance(etat, entree.catalogue);
  // Pendant la préparation, rien n'a encore été fait : ni « J'ai mal » ni « Trop dur ».
  const enPreparation = estPreparation(etat);
  const calme = typeof fenetre === 'object' ? fenetre?.calme ?? null : null;

  return (
    <CadreSeance
      {...vue}
      annonce={annonceTue === cle ? '' : vue.annonce}
      message={affiche}
      sonActif={preferences.sons || preferences.voix}
      onPause={() => agir({ type: 'pause' })}
      onReprendre={() => avancer('reprendre')}
      onValider={() => avancer('valider')}
      onPasser={() => avancer('passer')}
      {...(!enPreparation && { onTropDur: tropDur, onGene: gene })}
      onQuitter={quitter}
      onSon={() => {
        debloquerSon();
        setFenetre('son');
      }}
    >
      <DialogueSon
        ouvert={fenetre === 'son'}
        preferences={preferences}
        onChanger={changerSons}
        onFermer={fermerFenetre}
      />
      <DialogueGene
        ouvert={fenetre === 'gene'}
        onFermer={fermerFenetre}
        onAutreExercice={autreExercice}
        onArreter={arreter}
      />
      <DialogueQuitter
        ouvert={fenetre === 'quitter'}
        onContinuer={continuer}
        onQuitter={() => {
          setFenetre(null);
          agir({ type: 'abandonner' });
        }}
      />
      <DialogueSansRemplacement
        ouvert={typeof fenetre === 'object' && fenetre !== null}
        calmePossible={calme !== null}
        onFermer={fermerFenetre}
        onCalme={() => calme && passerAuCalme(calme)}
        onArreter={() => arreter(null)}
      />
      {retenue > 0 && <Retenue key={retenue} />}
    </CadreSeance>
  );
}
