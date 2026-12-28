/**
 * Progression (docs/SANTE_SECURITE.md, section 3) : quel volume proposer après cet historique.
 * `verificateur.ts` ne doit rien importer d'ici : il recalcule ses propres bornes.
 *
 * Le volume est la « part d'effort » : secondes d'exercice de la phase principale / durée de la séance.
 * Il se compare donc entre une séance de 10 min et une de 30 min.
 *
 * Seule une séance terminée établit un volume. Le plafond baisse après « trop dur » et après une
 * absence ; il ne remonte que par `hausse`. Une séance sans ressenti ou abandonnée ne l'augmente jamais.
 */
import type { EntreeGenerateur, Etape, Exercice, Niveau, ProposerNiveau, SeanceRealisee } from '../contrats';
import { dureeEtape, dureeTotale } from './etapes';
import { genesRecentes, joursDepuis } from './regles';

/** Sans historique : proche de ce que donnent les repos habituels de chaque niveau. */
const PART_HABITUELLE: Record<Niveau, number> = { 1: 0.35, 2: 0.39, 3: 0.42 };
/** En dessous, ce ne serait plus une séance : les baisses s'arrêtent là. */
const PART_PLANCHER = 0.15;
/** Séance écourtée presque tout de suite : elle ne dit rien du volume supporté. */
const PART_MESURABLE = 0.1;
const JOURS_ABSENCE = 14;
const APRES_TROP_DUR = 0.85;
const APRES_ABSENCE = 0.7;
const HAUSSE = 1.1;
/** « Trop facile » ne compte que si l'effort prévu a vraiment été fait. */
const EFFORT_FAIT_MIN = 0.9;
/** Une séance nettement plus longue est déjà un levier : pas de hausse de volume en plus. */
const ALLONGEMENT_MAX = 1.1;

export interface Progression {
  /** Part d'effort à ne pas dépasser. */
  plafond: number;
  /** Faux : aucune séance passée ne permet de comparer. */
  connu: boolean;
  /** Vrai : volume réduit exprès ; la séance peut alors durer moins longtemps que demandé. */
  reduit: boolean;
  /** Autorisée seulement si aucun exercice ne dépasse `niveauMax` : un seul levier à la fois. */
  hausse: { plafond: number; niveauMax: number } | null;
}

const estEffort = (e: Etape) => e.type === 'exercice' && e.phase === 'principal';
export const effortDe = (etapes: readonly Etape[]): number => dureeTotale(etapes.filter(estEffort));
export const partEffort = (etapes: readonly Etape[]): number => effortDe(etapes) / dureeTotale(etapes);

/** Null si la séance ne permet pas de comparer : gêne (souvent écourtée ou modifiée), ou presque rien. */
function mesurer({ genes, seance }: SeanceRealisee): number | null {
  const part = partEffort(seance.etapes);
  return genes.length === 0 && part >= PART_MESURABLE ? part : null;
}

function effortFait({ seance: { etapes }, resultats }: SeanceRealisee): number {
  const faites = new Set(resultats.filter((x) => x.resultat === 'faite').map((x) => x.indexEtape));
  const fait = etapes.reduce((t, e, i) => t + (estEffort(e) && faites.has(i) ? dureeEtape(e) : 0), 0);
  return fait / effortDe(etapes);
}

/** Niveau le plus élevé de la phase principale. Exercice disparu du catalogue : ignoré. */
export function niveauPrincipal(etapes: readonly Etape[], catalogue: readonly Exercice[]): number {
  const ids = new Set(etapes.flatMap((e) => (e.type === 'exercice' && e.phase === 'principal' ? [e.exerciceId] : [])));
  return Math.max(0, ...catalogue.filter((e) => ids.has(e.id)).map((e) => e.niveau));
}

const facile = (s: SeanceRealisee) => s.statut === 'terminee' && s.ressenti === 'trop_facile';
/** Date illisible : absence, par prudence. */
const absence = (depuis: string, jusqua: string) => !(joursDepuis(depuis, jusqua, NaN) <= JOURS_ABSENCE);

/** `seanceId` : séance à créer ou en cours ; son propre passage dans l'historique (gêne notée) est ignoré. */
export function calculerProgression(entree: EntreeGenerateur, seanceId: string, niveauMax: Niveau): Progression {
  const { profil, catalogue, dateLocale } = entree;
  const historique = entree.historique.filter((s) => s.seance.id !== seanceId);

  let plafond = PART_HABITUELLE[niveauMax];
  let connu = false;
  let reduit = false;
  /** Vrai tant qu'aucune séance terminée n'a établi le volume depuis le départ ou la dernière baisse. */
  let aEtablir = true;
  let derniereFaite: string | null = null;
  let partDerniereFaite: number | null = null;
  let absenceComptee = false;
  let faciles = 0;

  const compterAbsence = (date: string) => {
    if (derniereFaite === null || absenceComptee || !absence(derniereFaite, date)) return;
    plafond = APRES_ABSENCE * Math.min(plafond, partDerniereFaite ?? plafond);
    absenceComptee = reduit = aEtablir = true;
    faciles = 0;
  };

  for (const seance of historique) {
    compterAbsence(seance.dateLocale);
    const part = mesurer(seance);
    const terminee = seance.statut === 'terminee';
    if (part !== null) connu = true;
    if (seance.ressenti === 'trop_dur') {
      plafond = APRES_TROP_DUR * Math.min(plafond, part ?? plafond);
      reduit = aEtablir = true;
    } else if (part !== null) {
      if (aEtablir) plafond = Math.min(plafond, part);
      else if (terminee) plafond = Math.max(plafond, part);
      if (terminee) aEtablir = false;
    }
    faciles = facile(seance) ? faciles + 1 : 0;
    if (terminee) {
      derniereFaite = seance.dateLocale;
      partDerniereFaite = part;
      absenceComptee = false;
    }
  }
  compterAbsence(dateLocale);
  plafond = Math.max(PART_PLANCHER, plafond);

  // Deux « trop facile » par hausse : la suivante attend deux nouvelles séances au nouveau volume.
  const deux = historique.slice(-2);
  const derniere = deux.at(-1);
  const partDerniere = derniere ? mesurer(derniere) : null;
  const permise =
    faciles >= 2 && faciles % 2 === 0 && derniere && partDerniere !== null &&
    deux.every((s) => mesurer(s) !== null && effortFait(s) >= EFFORT_FAIT_MIN) &&
    profil.avisMedical !== 'conseille' &&
    genesRecentes(historique, dateLocale).length === 0 &&
    profil.minutesParSeance * 60 <= ALLONGEMENT_MAX * dureeTotale(derniere.seance.etapes);
  return {
    plafond, connu, reduit,
    hausse: permise
      ? {
          plafond: Math.max(plafond, HAUSSE * partDerniere),
          niveauMax: Math.max(...deux.map((s) => niveauPrincipal(s.seance.etapes, catalogue))),
        }
      : null,
  };
}

/** Pour une séance modifiée en cours de route. */
export function respecteProgression(
  etapes: readonly Etape[], { plafond, connu, hausse }: Progression, catalogue: readonly Exercice[],
): boolean {
  const part = partEffort(etapes);
  return !connu || part <= plafond
    || (hausse !== null && part <= hausse.plafond && niveauPrincipal(etapes, catalogue) <= hausse.niveauMax);
}

const FACILES_POUR_MONTER = 4;
const DURES_POUR_DESCENDRE = 2;

/**
 * Monter : 4 « trop facile » de suite, vraiment faites, sans absence ni gêne récente ni avis conseillé.
 * Descendre : 2 « trop dur » de suite. Le multiple exact évite de redemander à chaque séance après un refus.
 * Seules comptent les séances faites depuis le dernier changement de niveau : un accord n'est jamais
 * suivi aussitôt d'une nouvelle proposition.
 */
export const proposerNiveau: ProposerNiveau = (profil, tout, dateLocale) => {
  const historique = tout.slice(
    tout.findLastIndex(({ seance: { niveau } }) => niveau !== undefined && niveau !== profil.niveau) + 1,
  );
  const serie = (accepte: (s: SeanceRealisee) => boolean) =>
    historique.length - 1 - historique.findLastIndex((s) => !accepte(s));

  const dures = serie((s) => s.ressenti === 'trop_dur');
  if (dures > 0) {
    return dures % DURES_POUR_DESCENDRE === 0 && profil.niveau > 1 ? ((profil.niveau - 1) as Niveau) : null;
  }
  const faciles = serie(facile);
  if (faciles === 0 || faciles % FACILES_POUR_MONTER !== 0) return null;
  const dernieres = historique.slice(-FACILES_POUR_MONTER);
  const dates = [...dernieres.map((s) => s.dateLocale), dateLocale];
  const permis =
    profil.niveau < 3 &&
    profil.avisMedical !== 'conseille' &&
    genesRecentes(tout, dateLocale).length === 0 &&
    dernieres.every((s) => mesurer(s) !== null && effortFait(s) >= EFFORT_FAIT_MIN) &&
    dates.every((date, i) => i === 0 || !absence(dates[i - 1]!, date));
  return permis ? ((profil.niveau + 1) as Niveau) : null;
};
