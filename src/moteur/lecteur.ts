/**
 * Lecteur de séance : machine à états pure. L'heure arrive toujours en paramètre.
 *
 * Invariant : `resultats` contient exactement une entrée par étape dépassée, dans l'ordre.
 */
import type {
  ActionLecteur, CreerLecteur, EtatLecteur, Etape, ReduireLecteur, ResultatEtape, SignalLecteur,
} from '../contrats';

/** Au-delà, l'application était suspendue : ce temps n'est pas compté. */
const SUSPENSION_MS = 10_000;

type Transition = ReturnType<ReduireLecteur>;

export const creerLecteur: CreerLecteur = (seance) => ({
  statut: 'pret',
  seance,
  indexEtape: 0,
  indexMinimal: 0,
  ecouleEtapeMs: 0,
  dernierTicMs: null,
  actifMs: 0,
  resultats: [],
});

/** Null pour des répétitions : seule la personne sait quand elle a fini. */
function dureeMs(etape: Etape): number | null {
  if (etape.type === 'repos') return etape.secondes * 1000;
  return etape.cible.type === 'duree' ? etape.cible.secondes * 1000 : null;
}

/** Signaux dont l'instant tombe dans ]avant, apres], dans l'ordre. */
function signauxEntre(etape: Etape, duree: number, avant: number, apres: number): SignalLecteur[] {
  const prevus: { instant: number; signal: SignalLecteur }[] = ([3, 2, 1] as const).map((secondes) => ({
    instant: duree - secondes * 1000,
    signal: { type: 'compte_a_rebours', secondes },
  }));
  if (etape.type === 'exercice') prevus.push({ instant: duree / 2, signal: { type: 'mi_temps' } });
  return prevus
    .filter(({ instant }) => avant < instant && instant <= apres)
    .sort((a, b) => a.instant - b.instant)
    .map(({ signal }) => signal);
}

/** Quitte l'étape en cours et entre dans la suivante, ou termine la séance. */
function etapeSuivante(etat: EtatLecteur, resultat: ResultatEtape['resultat']): Transition {
  const resultats = [...etat.resultats, { indexEtape: etat.indexEtape, resultat }];
  const indexEtape = etat.indexEtape + 1;
  if (indexEtape >= etat.seance.etapes.length) {
    return { etat: { ...etat, statut: 'terminee', resultats }, signaux: [{ type: 'fin_seance' }] };
  }
  return {
    etat: { ...etat, indexEtape, ecouleEtapeMs: 0, resultats },
    signaux: [{ type: 'debut_etape', indexEtape }],
  };
}

/** Ajoute du temps à l'étape en cours, sans dépasser sa fin. */
function compter(etat: EtatLecteur, ecartMs: number): Transition & { resteMs: number; finie: boolean } {
  const etape = etat.seance.etapes[etat.indexEtape]!;
  const duree = dureeMs(etape);
  const finie = duree !== null && ecartMs >= duree - etat.ecouleEtapeMs;
  const ajout = finie ? duree - etat.ecouleEtapeMs : ecartMs;
  const ecouleEtapeMs = finie ? duree : etat.ecouleEtapeMs + ajout;
  return {
    etat: { ...etat, ecouleEtapeMs, actifMs: etat.actifMs + (etape.type === 'exercice' ? ajout : 0) },
    signaux: duree === null ? [] : signauxEntre(etape, duree, etat.ecouleEtapeMs, ecouleEtapeMs),
    resteMs: ecartMs - ajout,
    finie,
  };
}

/** Avance dans le temps, en franchissant autant d'étapes que nécessaire. */
function derouler(depart: EtatLecteur, ecartMs: number): Transition {
  let etat = depart;
  let resteMs = ecartMs;
  const signaux: SignalLecteur[] = [];
  for (;;) {
    const compte = compter(etat, resteMs);
    etat = compte.etat;
    resteMs = compte.resteMs;
    signaux.push(...compte.signaux);
    if (!compte.finie) return { etat, signaux };
    const suivante = etapeSuivante(etat, 'faite');
    etat = suivante.etat;
    signaux.push(...suivante.signaux);
    if (etat.statut === 'terminee') return { etat, signaux };
  }
}

/** Revient à l'exercice précédent, sans remonter avant `indexMinimal` : là, reprend l'étape du début. */
function etapePrecedente(etat: EtatLecteur): Transition {
  const { indexMinimal, seance: { etapes } } = etat;
  let indexEtape = etat.indexEtape - 1;
  while (indexEtape > indexMinimal && etapes[indexEtape]!.type === 'repos') indexEtape--;
  indexEtape = Math.max(indexMinimal, indexEtape);
  return {
    etat: { ...etat, indexEtape, ecouleEtapeMs: 0, resultats: etat.resultats.slice(0, indexEtape) },
    signaux: [{ type: 'debut_etape', indexEtape }],
  };
}

/** L'étape courante devient la limite de « précédent » : l'exercice écarté ne peut pas revenir. */
function remplacer(avant: EtatLecteur, seance: EtatLecteur['seance']): Transition {
  const { indexEtape } = avant;
  const etape = seance.etapes[indexEtape];
  if (!etape) return { etat: avant, signaux: [] };
  const etat: EtatLecteur = { ...avant, seance, indexMinimal: indexEtape };
  if (etat.statut === 'pret') return { etat, signaux: [] };
  if (etape.type === 'repos') {
    const ecouleEtapeMs = Math.min(etat.ecouleEtapeMs, etape.secondes * 1000);
    return { etat: { ...etat, ecouleEtapeMs }, signaux: [] };
  }
  return { etat: { ...etat, ecouleEtapeMs: 0 }, signaux: [{ type: 'debut_etape', indexEtape }] };
}

/** Effet propre de l'action, une fois le temps écoulé pris en compte. */
function appliquer(etat: EtatLecteur, action: ActionLecteur): Transition {
  const etape = etat.seance.etapes[etat.indexEtape]!;
  switch (action.type) {
    case 'pause':
      return { etat: { ...etat, statut: 'pause' }, signaux: [] };
    case 'reprendre':
      return { etat: { ...etat, statut: 'en_cours' }, signaux: [] };
    case 'valider':
      return dureeMs(etape) === null ? etapeSuivante(etat, 'faite') : { etat, signaux: [] };
    case 'passer':
      return etapeSuivante(etat, 'passee');
    case 'precedent':
      return etapePrecedente(etat);
    case 'remplacer':
      return remplacer(etat, action.seance);
    case 'abandonner':
      return { etat: { ...etat, statut: 'abandonnee' }, signaux: [] };
    case 'demarrer':
    case 'tic':
      return { etat, signaux: [] };
  }
}

/** Avant le départ : on peut démarrer, changer un exercice ou renoncer. */
function reduireAvantDepart(etat: EtatLecteur, action: ActionLecteur, maintenantMs: number): Transition {
  if (action.type === 'remplacer' || action.type === 'abandonner') return appliquer(etat, action);
  if (action.type !== 'demarrer' || etat.seance.etapes.length === 0) return { etat, signaux: [] };
  return {
    etat: { ...etat, statut: 'en_cours', dernierTicMs: maintenantMs },
    signaux: [{ type: 'debut_etape', indexEtape: 0 }],
  };
}

export const reduireLecteur: ReduireLecteur = (etat, action, maintenantMs) => {
  if (etat.statut === 'terminee' || etat.statut === 'abandonnee') return { etat, signaux: [] };
  if (etat.statut === 'pret' || etat.dernierTicMs === null) return reduireAvantDepart(etat, action, maintenantMs);

  const ecartMs = Math.max(0, maintenantMs - etat.dernierTicMs); // l'horloge peut reculer
  const aJour: EtatLecteur = { ...etat, dernierTicMs: maintenantMs };
  if (etat.statut === 'pause') return appliquer(aJour, action);

  if (ecartMs > SUSPENSION_MS) {
    const effet = appliquer({ ...aJour, statut: 'pause' }, action.type === 'reprendre' ? { type: 'tic' } : action);
    return { etat: effet.etat, signaux: [{ type: 'pause_automatique' }, ...effet.signaux] };
  }
  // Valider n'a de sens que pour des répétitions ; sinon seul le temps passe.
  const validable = dureeMs(etat.seance.etapes[etat.indexEtape]!) === null;
  switch (action.type === 'valider' && !validable ? 'tic' : action.type) {
    case 'demarrer':
    case 'tic':
    case 'reprendre':
      return derouler(aJour, ecartMs);
    case 'pause': {
      const { etat: apres, signaux } = derouler(aJour, ecartMs);
      return { etat: apres.statut === 'terminee' ? apres : { ...apres, statut: 'pause' }, signaux };
    }
    case 'valider':
    case 'passer':
    case 'precedent':
    case 'remplacer':
    case 'abandonner': {
      // L'action vise l'étape affichée : le temps ne la fait pas changer d'étape entre-temps.
      const compte = compter(aJour, ecartMs);
      const effet = appliquer(compte.etat, action);
      return { etat: effet.etat, signaux: [...compte.signaux, ...effet.signaux] };
    }
  }
};
