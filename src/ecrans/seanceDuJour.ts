/** Calculs de l'écran « Aujourd'hui » : séance proposée, programme, reste d'une séance interrompue. */
import type {
  DateLocale, EntreeGenerateur, Etape, EtatLecteur, Profil, ResultatSeance, Seance, SeanceRealisee,
} from '../contrats';
import { CATALOGUE } from '../contenu';
import { genererSeance, verifierSeance } from '../moteur';

export type Minutes = Profil['minutesParSeance'];
export const DUREES: readonly Minutes[] = [10, 15, 20, 30];

/** Ce que la personne a changé pour aujourd'hui seulement. */
export interface ChoixDuJour {
  date: DateLocale;
  /** 0 pour la première proposition ; « une autre séance » l'augmente. */
  variante: number;
  minutes: Minutes | null;
}

const CLE = 'fitmaker.jour';

/** Tout ce que les écrans retiennent hors du dépôt, hormis l'apparence. */
interface Memoire extends Partial<ChoixDuJour> {
  /** Dernière séance pour laquelle un changement de niveau a été proposé. */
  niveauPropose?: string;
  /** Le stockage persistant a déjà été demandé. */
  persistanceDemandee?: boolean;
}

function lireMemoire(): Memoire {
  try {
    return (JSON.parse(localStorage.getItem(CLE) ?? 'null') as Memoire | null) ?? {};
  } catch {
    // Stockage bloqué ou valeur illisible : on repart de rien.
    return {};
  }
}

export function retenir(ajout: Memoire) {
  try {
    localStorage.setItem(CLE, JSON.stringify({ ...lireMemoire(), ...ajout }));
  } catch {
    // Le dépôt signale de son côté que rien ne peut être enregistré.
  }
}

export const niveauProposePour = (): string | null => lireMemoire().niveauPropose ?? null;
export const persistanceDejaDemandee = (): boolean => lireMemoire().persistanceDemandee === true;

/** À appeler quand les données sont effacées ou remplacées. */
export function oublierJour() {
  try {
    localStorage.removeItem(CLE);
  } catch {
    // Rien n'a pu y être écrit non plus.
  }
}

export function lireChoix(date: DateLocale): ChoixDuJour {
  const lu = lireMemoire();
  if (lu.date === date && Number.isInteger(lu.variante)) {
    return { date, variante: lu.variante!, minutes: DUREES.includes(lu.minutes!) ? lu.minutes! : null };
  }
  return { date, variante: 0, minutes: null };
}

export const garderChoix: (choix: ChoixDuJour) => void = retenir;

/**
 * La graine ne dépend que de la date et de la variante : la séance survit à un rechargement.
 * Les graines déjà enregistrées sont sautées : l'identifiant d'une séance faite ne resservira pas.
 */
export function graineDuJour(date: DateLocale, variante: number, historique: readonly SeanceRealisee[]): number {
  const prises = new Set(historique.map((s) => s.id));
  let graine = Number(date.replaceAll('-', '')) * 100;
  for (let libres = -1; ; graine += 1) {
    if (!prises.has(`seance-${date}-${graine}`)) libres += 1;
    if (libres === variante) return graine;
  }
}

export interface Proposition {
  entree: EntreeGenerateur;
  resultat: ResultatSeance;
}

export function proposer(
  profil: Profil, historique: readonly SeanceRealisee[], choix: ChoixDuJour,
): Proposition {
  const entree: EntreeGenerateur = {
    profil: { ...profil, minutesParSeance: choix.minutes ?? profil.minutesParSeance },
    catalogue: CATALOGUE,
    historique,
    dateLocale: choix.date,
    graine: graineDuJour(choix.date, choix.variante, historique),
  };
  return { entree, resultat: genererSeance(entree) };
}

const signature = (seance: Seance) =>
  seance.etapes.map((e) => (e.type === 'exercice' ? e.exerciceId : '')).join('/');

/** La variante suivante qui change vraiment quelque chose, si elle existe. */
export function autreVariante(
  profil: Profil, historique: readonly SeanceRealisee[], choix: ChoixDuJour, actuelle: Seance,
): ChoixDuJour {
  for (let pas = 1; pas <= 20; pas++) {
    const essai = { ...choix, variante: choix.variante + pas };
    const { resultat } = proposer(profil, historique, essai);
    if (resultat.ok && signature(resultat.seance) !== signature(actuelle)) return essai;
  }
  return { ...choix, variante: choix.variante + 1 };
}

/** Durées qui donnent réellement une séance avec ces réglages. */
export function dureesPossibles(
  profil: Profil, historique: readonly SeanceRealisee[], choix: ChoixDuJour,
): Minutes[] {
  return DUREES.filter((minutes) => proposer(profil, historique, { ...choix, minutes }).resultat.ok);
}

/** Au-delà, reprendre reviendrait à repartir à froid en plein effort (R6). */
export const DELAI_REPRISE_MS = 60 * 60 * 1000;

/** Vrai aussi quand l'heure est trop loin dans le futur, ou inconnue. */
export const tropAncienne = (instantMs: number | null, maintenantMs: number): boolean =>
  instantMs === null || Math.abs(maintenantMs - instantMs) > DELAI_REPRISE_MS;

/** Vrai si ce qui reste à faire, à partir de `indexEtape`, respecte les règles avec ce profil. */
export function conforme(
  seance: Seance, indexEtape: number, profil: Profil, historique: readonly SeanceRealisee[],
): boolean {
  // Un exercice retiré du catalogue ne peut plus être montré.
  if (seance.etapes.some((e) => e.type === 'exercice' && !CATALOGUE.some((c) => c.id === e.exerciceId))) {
    return false;
  }
  const entree: EntreeGenerateur = {
    profil, catalogue: CATALOGUE, historique, dateLocale: seance.dateLocale, graine: seance.graine,
  };
  // Une séance écourtée n'a plus que du retour au calme devant elle : second contrôle.
  return [false, true].some((ecourtee) => verifierSeance(seance, entree, indexEtape, ecourtee).length === 0);
}

/**
 * Les gênes notées pendant une séance ne la condamnent pas quand on y est encore : le lecteur
 * les relit et refuse d'avancer tant qu'un exercice douloureux reste à venir.
 */
export const sansSesGenes = (historique: readonly SeanceRealisee[], id: string): readonly SeanceRealisee[] =>
  historique.map((s) => (s.id === id ? { ...s, genes: [] } : s));

export type MotifEcart = 'anciennete' | 'reglages';

/**
 * Pourquoi une séance interrompue ne doit plus être reprise, ou null. Une séance terminée n'a pas de
 * motif : elle n'est simplement plus à reprendre.
 */
export function motifCaduque(
  etat: EtatLecteur, profil: Profil, historique: readonly SeanceRealisee[], maintenantMs: number,
): MotifEcart | null {
  // Le lecteur écrit une gêne dans l'historique en cours de séance, sous le même identifiant, comme
  // « abandonnée » : seule une séance terminée ne se reprend plus.
  if (historique.some((s) => s.id === etat.seance.id && s.statut === 'terminee')) return null;
  if (tropAncienne(etat.dernierTicMs, maintenantMs)) return 'anciennete';
  return conforme(etat.seance, etat.indexEtape, profil, historique) ? null : 'reglages';
}

/**
 * Une séance interrompue n'est proposée que si elle est récente et respecte encore les règles : une
 * zone déclarée ou une gêne signalée depuis la rend caduque.
 */
export function repriseSure(
  etat: EtatLecteur | null, profil: Profil, historique: readonly SeanceRealisee[], maintenantMs: number,
): EtatLecteur | null {
  if (!etat || (etat.statut !== 'en_cours' && etat.statut !== 'pause')) return null;
  if (historique.some((s) => s.id === etat.seance.id && s.statut === 'terminee')) return null;
  return motifCaduque(etat, profil, historique, maintenantMs) ? null : etat;
}

export interface Ecart {
  motif: MotifEcart;
  /** Une partie avait été faite : elle est dans le suivi. */
  gardee: boolean;
}

/** Ce que « Aujourd'hui » doit dire à son prochain affichage. */
let ecartSignale: Ecart | null = null;
export const lireEcartSignale = (): Ecart | null => ecartSignale;
export const signalerEcart = (ecart: Ecart | null): void => {
  ecartSignale = ecart;
};

export function secondesRestantes(etat: EtatLecteur): number {
  const total = etat.seance.etapes.slice(etat.indexEtape).reduce((somme, e) => {
    if (e.type === 'repos') return somme + e.secondes;
    const c = e.cible;
    return somme + (c.type === 'duree' ? c.secondes : c.nombre * c.secondesParRepetition);
  }, 0);
  return Math.max(0, total - etat.ecouleEtapeMs / 1000);
}

export type EtapeExercice = Extract<Etape, { type: 'exercice' }>;

export interface LigneProgramme {
  exerciceId: string;
  phase: EtapeExercice['phase'];
  series: number;
  etape: EtapeExercice;
}

/** Un exercice par ligne et par phase, dans l'ordre d'apparition. */
export function programme(seance: Seance): LigneProgramme[] {
  const lignes = new Map<string, LigneProgramme>();
  for (const etape of seance.etapes) {
    if (etape.type !== 'exercice') continue;
    const cle = `${etape.phase}/${etape.exerciceId}`;
    const ligne = lignes.get(cle);
    // Les deux côtés d'un exercice ne comptent qu'une série.
    const series = etape.cote === 'droite' ? (ligne?.series ?? 1) : (ligne?.series ?? 0) + 1;
    lignes.set(cle, { exerciceId: etape.exerciceId, phase: etape.phase, series, etape: ligne?.etape ?? etape });
  }
  return [...lignes.values()];
}

export function dose({ series, etape }: LigneProgramme): string {
  const c = etape.cible;
  const base = c.type === 'duree' ? `${c.secondes} s` : `${c.nombre} fois`;
  return `${series > 1 ? `${series} × ` : ''}${base}${etape.cote ? ' par côté' : ''}`;
}
