import type {
  Cible, EntreeGenerateur, Etape, Exercice, GenererSeance, Mouvement, Objectif, Phase, Profil,
} from '../contrats';
import { creerAleatoire, trierPar } from './aleatoire';
import {
  REPOS_MAX, REPOS_MIN, ajusterRepos, creerPassage, dureePassage, dureeTotale, garantir, numeroterSeries,
} from './etapes';
import { calculerProgression, niveauPrincipal } from './progression';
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
/** Un exercice n'est jamais réduit à moins de 40 % de sa cible. */
const CIBLE_MIN = 0.4;
/** Écart accepté sur la durée demandée, sauf baisse de volume impossible à tenir autrement. */
const TOLERANCE = 0.1;
/** Un essai assez proche de la durée et du volume voulus arrête la recherche. */
const COUT_IDEAL = 0.05;
/** Volume réduit : l'échauffement et le retour au calme s'allongent si les repos ne suffisent pas. */
const ALLONGEMENTS = [1, 1.5, 2, 2.5];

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

/**
 * Enchaîne les exercices en tournant : le moins vu d'abord, de préférence un autre mouvement que le
 * précédent, sans jamais aligner trois fois le même (R7).
 */
function enchainer(choisis: readonly Exercice[], seriesMax: number, budget: number, repos: number): Exercice[] {
  const suite: Exercice[] = [];
  const comptes = choisis.map(() => 0);
  let duree = 0;
  while (duree < budget) {
    const precedent = suite.at(-1);
    let retenu = -1;
    let meilleur = Infinity;
    for (let i = 0; i < choisis.length; i++) {
      const exercice = choisis[i]!;
      const score = 2 * comptes[i]! + (exercice.mouvement === precedent?.mouvement ? 1 : 0);
      if (score >= meilleur || exercice === precedent || comptes[i]! >= seriesMax) continue;
      if (!alternanceRespectee([...suite.slice(-2), exercice].map((x) => x.mouvement))) continue;
      retenu = i;
      meilleur = score;
    }
    if (retenu < 0) break;
    const suivant = choisis[retenu]!;
    suite.push(suivant);
    comptes[retenu]!++;
    duree += dureePassage(suivant) + repos;
  }
  return suite;
}

interface Demande {
  secondes: number;
  /** Temps déjà pris par la préparation, l'échauffement et le retour au calme. */
  douces: number;
  /** Part d'effort à approcher sans la dépasser. */
  plafond: number;
}
interface Essai { passages: readonly Exercice[]; cibles: ReadonlyMap<string, Cible>; pauses: readonly number[]; ecart: number }

/** La même cible pour toutes les séries d'un exercice : assez réduite pour tenir dans `effortMax`, ou null. */
function alleger(passages: readonly Exercice[], effortMax: number): { cibles: Map<string, Cible>; effort: number } | null {
  const comptes = new Map<Exercice, number>();
  for (const e of passages) comptes.set(e, (comptes.get(e) ?? 0) + (e.unilateral ? 2 : 1));
  const total = passages.reduce((t, e) => t + dureePassage(e), 0);
  const facteur = Math.max(CIBLE_MIN, Math.min(1, effortMax / total));
  const lignes = [...comptes].map(([exercice, fois]) => {
    const { cible } = exercice;
    const pas = cible.type === 'duree' ? 5 : 1;
    const pleine = cible.type === 'duree' ? cible.secondes : cible.nombre;
    const valeur = facteur === 1 ? pleine : Math.max(Math.min(pas, pleine), Math.floor((pleine * facteur) / pas) * pas);
    return { exercice, cible, pleine, pas, valeur, cout: fois * (cible.type === 'duree' ? 1 : cible.secondesParRepetition) };
  });
  let effort = lignes.reduce((t, l) => t + l.valeur * l.cout, 0);
  if (effort > effortMax) return null;
  // L'arrondi laisse un peu de place : on rend un pas à chaque exercice, tant que ça tient.
  for (const ligne of trierPar(lignes, (l) => -l.pas * l.cout)) {
    const pas = Math.min(ligne.pas, ligne.pleine - ligne.valeur);
    if (effort + pas * ligne.cout > effortMax) continue;
    ligne.valeur += pas;
    effort += pas * ligne.cout;
  }
  const cibles = new Map(lignes.map(({ exercice, cible, valeur }) => [
    exercice.id, cible.type === 'duree' ? { ...cible, secondes: valeur } : { ...cible, nombre: valeur },
  ]));
  return { cibles, effort };
}

/** Répartit le temps restant par tranches de 5 s ; les repos les plus longs viennent en dernier. */
function repartirRepos(nombre: number, total: number): number[] {
  const tranches = Math.round(Math.min(REPOS_MAX * nombre, Math.max(REPOS_MIN * nombre, total)) / 5);
  const base = Math.floor(tranches / nombre);
  return Array.from({ length: nombre }, (_, i) => 5 * (base + (i >= nombre - (tranches % nombre) ? 1 : 0)));
}

function composerPrincipal(classes: readonly Exercice[], minutes: Profil['minutesParSeance'], demande: Demande): Essai | null {
  const { secondes, douces, plafond } = demande;
  const budget = secondes - douces;
  const effortVise = Math.min(plafond * secondes, budget);

  const evaluer = (passages: readonly Exercice[]): { essai: Essai; cout: number } | null => {
    // Une séance plus courte que prévu a droit à moins d'effort : on recommence avec sa vraie durée.
    for (let effortMax = plafond * secondes; ;) {
      const allege = alleger(passages, effortMax);
      if (!allege) return null;
      const pauses = repartirRepos(passages.length, budget - allege.effort);
      const duree = douces + allege.effort + pauses.reduce((a, b) => a + b, 0);
      if (allege.effort > plafond * duree) { effortMax = Math.min(plafond * duree, allege.effort - 1); continue; }
      const ecart = Math.abs(secondes - duree) / secondes;
      const reduction = 1 - allege.effort / passages.reduce((t, e) => t + dureePassage(e), 0);
      const manque = 1 - allege.effort / effortVise;
      return { essai: { passages, cibles: allege.cibles, pauses, ecart }, cout: 2 * ecart + manque + 0.3 * reduction };
    }
  };

  const depart = Math.min(EXERCICES_VOULUS[minutes], classes.length);
  const reglages = Array.from({ length: classes.length - depart + 1 }, (_, i) => [depart + i, SERIES_VOULUES] as const);
  let choisi = null as { essai: Essai; cout: number } | null;
  for (const [nombre, seriesMax] of [...reglages, [classes.length, SERIES_MAX] as const]) {
    const retenus = classes.slice(0, nombre);
    const passageMoyen = retenus.reduce((t, e) => t + dureePassage(e), 0) / nombre;
    // Le repos qui donne la bonne part d'effort, puis ses voisins.
    const ideal = (passageMoyen * (budget - effortVise)) / effortVise;
    for (const decalage of [0, 5, -5, 10, -10]) {
      const suite = enchainer(retenus, seriesMax, budget, ajusterRepos(ideal + decalage));
      // Le dernier passage peut être de trop : les deux longueurs sont comparées.
      for (const passages of [suite, suite.slice(0, -1)]) {
        const essai = passages.length > 0 ? evaluer(passages) : null;
        if (essai && essai.cout < (choisi?.cout ?? Infinity)) choisi = essai;
      }
      if (choisi && choisi.cout <= COUT_IDEAL) return choisi.essai;
    }
  }
  return choisi?.essai ?? null;
}

const etapesDe = ({ passages, cibles, pauses }: Essai): Etape[] =>
  passages.flatMap((e, i) => [
    { type: 'repos', phase: 'principal', secondes: pauses[i]! } as const,
    ...creerPassage(e, 'principal', cibles.get(e.id)),
  ]);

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

  const composerDouce = (phase: 'echauffement' | 'retour_au_calme') => {
    const exercices = trierPar(pourPhase(phase), hasard);
    if (exercices.length === 0) {
      for (const m of mouvementsAbsents(MOUVEMENTS_DOUX[phase], exercices)) manquants.add(m);
      return () => [];
    }
    return (allongement: number) =>
      composerPhaseDouce(exercices, phase, allongement * DOUCES[profil.minutesParSeance][phase]);
  };
  const echauffement = composerDouce('echauffement');
  const retour = composerDouce('retour_au_calme');

  // Proche du niveau de la personne, avec un peu de variété ; ce qui a servi à s'échauffer passe après.
  const dejaVus = new Set(echauffement(1).map((e) => (e.type === 'exercice' ? e.exerciceId : '')));
  const principaux = trierPar(pourPhase('principal'), (e) => limites.niveauMax - e.niveau + 1.2 * hasard());
  const classes = [
    ...classerSelonObjectif(principaux.filter((e) => !dejaVus.has(e.id)), profil.objectif),
    ...principaux.filter((e) => dejaVus.has(e.id)),
  ];
  const id = `seance-${dateLocale}-${graine}`;
  const progression = calculerProgression(entree, id, limites.niveauMax);

  const composer = (plafond: number): Etape[] | null => {
    if (classes.length < EXERCICES_MIN || manquants.size > 0) return null;
    let proche: { etapes: Etape[]; ecart: number } | null = null;
    for (const allongement of progression.reduit ? ALLONGEMENTS : [1]) {
      const avant = [PREPARATION, ...echauffement(allongement)];
      const apres = retour(allongement);
      const essai = composerPrincipal(classes, profil.minutesParSeance, {
        secondes: profil.minutesParSeance * 60, douces: dureeTotale(avant) + dureeTotale(apres), plafond,
      });
      if (essai && essai.ecart < (proche?.ecart ?? Infinity)) {
        proche = { etapes: [...avant, ...etapesDe(essai), ...apres], ecart: essai.ecart };
      }
      if (proche && proche.ecart <= TOLERANCE) return proche.etapes;
    }
    // Volume réduit : plutôt une séance plus courte qu'un effort trop grand.
    return progression.reduit && proche ? proche.etapes : null;
  };
  const { hausse } = progression;
  let toutes = hausse && composer(hausse.plafond);
  if (!toutes || niveauPrincipal(toutes, catalogue) > hausse!.niveauMax) toutes = composer(progression.plafond);

  if (!toutes) {
    if (manquants.size === 0 || classes.length < EXERCICES_MIN) {
      for (const m of mouvementsAbsents([...new Set(RECETTES[profil.objectif])], principaux)) manquants.add(m);
    }
    return { ok: false, raison: 'catalogue_insuffisant', mouvementsManquants: [...manquants] };
  }
  const etapes = numeroterSeries(toutes);
  const seance = {
    id,
    dateLocale,
    graine,
    objectif: profil.objectif,
    niveau: profil.niveau,
    etapes,
    dureeEstimeeSecondes: dureeTotale(etapes),
  };
  return { ok: true, seance: garantir(seance, entree) };
};
