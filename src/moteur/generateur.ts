import type {
  EntreeGenerateur, Etape, Exercice, GenererSeance, Mouvement, Objectif, Phase, Profil,
} from '../contrats';
import { creerAleatoire, trierPar } from './aleatoire';
import {
  ajusterRepos, creerPassage, dureePassage, dureeTotale, garantir, numeroterSeries,
} from './etapes';
import { alternanceRespectee, calculerLimites, estAutorise } from './regles';

/** Ordre de choix des mouvements ; un mouvement cité deux fois pèse deux fois plus. */
const RECETTES: Record<Objectif, readonly Mouvement[]> = {
  bouger_plus: ['squat', 'pousser', 'cardio', 'gainage', 'charniere_hanche', 'mobilite', 'fente', 'tirer'],
  renforcement: ['squat', 'pousser', 'charniere_hanche', 'gainage', 'fente', 'tirer'],
  cardio: ['cardio', 'squat', 'cardio', 'gainage', 'cardio', 'fente', 'cardio', 'pousser', 'charniere_hanche'],
  mobilite: ['mobilite', 'charniere_hanche', 'mobilite', 'gainage', 'etirement', 'squat', 'mobilite'],
};
const COMPLEMENTS: readonly Mouvement[] = [
  'squat', 'pousser', 'charniere_hanche', 'gainage', 'cardio', 'mobilite', 'fente', 'tirer', 'etirement',
];

/** Secondes visées ; le minimum de R6 est respecté même si peu d'exercices conviennent. */
const DOUCES: Record<Profil['minutesParSeance'], { echauffement: number; retour_au_calme: number }> = {
  10: { echauffement: 120, retour_au_calme: 60 },
  15: { echauffement: 180, retour_au_calme: 90 },
  20: { echauffement: 240, retour_au_calme: 120 },
  30: { echauffement: 300, retour_au_calme: 180 },
};
/** Le temps de poser le téléphone. Compte dans la durée estimée, pas dans l'échauffement de R6. */
const PREPARATION: Etape = { type: 'repos', phase: 'echauffement', secondes: 10 };
export const MINIMUM = { echauffement: 120, retour_au_calme: 60 } as const;
export const MOUVEMENTS_DOUX = {
  echauffement: ['mobilite', 'cardio'],
  retour_au_calme: ['etirement', 'mobilite'],
} as const;

const EXERCICES_VOULUS: Record<Profil['minutesParSeance'], number> = { 10: 5, 15: 6, 20: 6, 30: 8 };
const EXERCICES_MIN = 3;
/** On ajoute des exercices plutôt que de dépasser 4 séries ; 5 au plus. */
const SERIES_VOULUES = 4;
const SERIES_MAX = 5;
const REPOS_HABITUEL = { 1: 30, 2: 25, 3: 20 } as const;
/** Écart accepté sur la durée demandée : idéalement 3 %, jamais plus de 10 %. */
const ECART_IDEAL = 0.03;
const TOLERANCE = 0.1;

/** Échauffement ou retour au calme : on parcourt les exercices, deux tours au plus une fois le minimum atteint. */
export function composerPhaseDouce(
  exercices: readonly Exercice[], phase: 'echauffement' | 'retour_au_calme', voulu: number,
): Etape[] {
  const etapes: Etape[] = [];
  let duree = 0;
  for (let i = 0; duree < voulu && (duree < MINIMUM[phase] || i < 2 * exercices.length); i++) {
    const exercice = exercices[i % exercices.length]!;
    etapes.push(...creerPassage(exercice, phase));
    duree += dureePassage(exercice);
  }
  return etapes;
}

/** Classe les exercices : la recette d'abord, en alternant les mouvements, puis le reste. */
function classerSelonObjectif(exercices: readonly Exercice[], objectif: Objectif): Exercice[] {
  const restants = [...exercices];
  const classes: Exercice[] = [];
  const parcourir = (mouvements: readonly Mouvement[]) => {
    for (let avant = -1; avant !== classes.length;) {
      avant = classes.length;
      for (const mouvement of mouvements) {
        const rang = restants.findIndex((e) => e.mouvement === mouvement);
        if (rang >= 0) classes.push(...restants.splice(rang, 1));
      }
    }
  };
  parcourir(RECETTES[objectif]);
  parcourir(COMPLEMENTS);
  return classes;
}

/** Enchaîne les exercices en tournant, sans jamais aligner trois fois le même mouvement (R7). */
function enchainer(choisis: readonly Exercice[], seriesMax: number, budget: number, repos: number): Exercice[] {
  const suite: Exercice[] = [];
  const comptes = new Map(choisis.map((e) => [e.id, 0]));
  let duree = 0;
  while (duree < budget) {
    const precedent = suite.at(-1);
    const possibles = choisis.filter(
      (e) =>
        e !== precedent &&
        comptes.get(e.id)! < seriesMax &&
        alternanceRespectee([...suite.slice(-2), e].map((x) => x.mouvement)),
    );
    const [suivant] = trierPar(
      possibles,
      (e) => 2 * comptes.get(e.id)! + (e.mouvement === precedent?.mouvement ? 1 : 0),
    );
    if (!suivant) break;
    suite.push(suivant);
    comptes.set(suivant.id, comptes.get(suivant.id)! + 1);
    duree += dureePassage(suivant) + repos;
  }
  return suite;
}

function composerPrincipal(
  classes: readonly Exercice[], minutes: Profil['minutesParSeance'], budget: number, repos: number,
): Etape[] | null {
  const essayer = (nombre: number, seriesMax: number) => {
    const suite = enchainer(classes.slice(0, nombre), seriesMax, budget, repos);
    // Le dernier passage peut être de trop : les deux longueurs sont comparées.
    return [suite, suite.slice(0, -1)].filter((s) => s.length > 0).map((passages) => {
      const effort = passages.reduce((total, e) => total + dureePassage(e), 0);
      const pause = ajusterRepos((budget - effort) / passages.length);
      return { passages, pause, ecart: Math.abs(budget - effort - pause * passages.length) };
    });
  };
  const depart = Math.min(EXERCICES_VOULUS[minutes], classes.length);
  const reglages = Array.from({ length: classes.length - depart + 1 }, (_, i) => [depart + i, SERIES_VOULUES] as const);
  // Le premier essai juste, sinon le plus proche s'il reste dans la tolérance.
  let choisi: ReturnType<typeof essayer>[number] | undefined;
  for (const [nombre, seriesMax] of [...reglages, [classes.length, SERIES_MAX] as const]) {
    for (const essai of essayer(nombre, seriesMax)) {
      if (essai.ecart < (choisi?.ecart ?? TOLERANCE * minutes * 60)) choisi = essai;
    }
    if (choisi && choisi.ecart <= ECART_IDEAL * minutes * 60) break;
  }
  return choisi
    ? choisi.passages.flatMap((e) => [
        { type: 'repos', phase: 'principal', secondes: choisi.pause } as const,
        ...creerPassage(e, 'principal'),
      ])
    : null;
}

/** Mouvements attendus sans aucun exercice permis ; à défaut, tous ceux qui sont attendus. */
export function mouvementsAbsents(attendus: readonly Mouvement[], permis: readonly Exercice[]): Mouvement[] {
  const absents = attendus.filter((m) => !permis.some((e) => e.mouvement === m));
  return absents.length > 0 ? absents : [...attendus];
}

export const genererSeance: GenererSeance = (entree: EntreeGenerateur) => {
  const { profil, catalogue, dateLocale, graine } = entree;
  const hasard = creerAleatoire(graine);
  const limites = calculerLimites(entree);
  const permis = catalogue.filter((e) => estAutorise(e, limites));
  const pourPhase = (phase: Phase) => permis.filter((e) => e.phases.includes(phase));
  const manquants = new Set<Mouvement>();

  const composerDouce = (phase: 'echauffement' | 'retour_au_calme'): Etape[] => {
    const exercices = trierPar(pourPhase(phase), hasard);
    if (exercices.length === 0) {
      for (const m of mouvementsAbsents(MOUVEMENTS_DOUX[phase], exercices)) manquants.add(m);
      return [];
    }
    return composerPhaseDouce(exercices, phase, DOUCES[profil.minutesParSeance][phase]);
  };
  const echauffement = composerDouce('echauffement');
  const retour = composerDouce('retour_au_calme');

  // Proche du niveau de la personne, avec un peu de variété ; ce qui a servi à s'échauffer passe après.
  const dejaVus = new Set(echauffement.map((e) => (e.type === 'exercice' ? e.exerciceId : '')));
  const principaux = trierPar(pourPhase('principal'), (e) => limites.niveauMax - e.niveau + 1.2 * hasard());
  const classes = [
    ...classerSelonObjectif(principaux.filter((e) => !dejaVus.has(e.id)), profil.objectif),
    ...principaux.filter((e) => dejaVus.has(e.id)),
  ];
  const budget = profil.minutesParSeance * 60 - dureeTotale([PREPARATION, ...echauffement]) - dureeTotale(retour);
  const principal =
    classes.length < EXERCICES_MIN
      ? null
      : composerPrincipal(classes, profil.minutesParSeance, budget, REPOS_HABITUEL[limites.niveauMax as 1 | 2 | 3]);
  if (!principal) {
    for (const m of mouvementsAbsents([...new Set(RECETTES[profil.objectif])], principaux)) manquants.add(m);
  }

  if (!principal || manquants.size > 0) {
    return { ok: false, raison: 'catalogue_insuffisant', mouvementsManquants: [...manquants] };
  }
  const etapes = numeroterSeries([PREPARATION, ...echauffement, ...principal, ...retour]);
  const seance = {
    id: `seance-${dateLocale}-${graine}`,
    dateLocale,
    graine,
    objectif: profil.objectif,
    etapes,
    dureeEstimeeSecondes: dureeTotale(etapes),
  };
  return { ok: true, seance: garantir(seance, entree) };
};
