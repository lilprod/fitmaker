import type {
  Cible, EntreeGenerateur, Etape, Exercice, Mouvement, Phase, RemplacerExercice, Seance, ZoneSensible,
} from '../contrats';
import { creerAleatoire, trierPar } from './aleatoire';
import {
  type EtapeExercice, ajusterRepos, creerPassage, dureePassage, dureeTotale, garantir, numeroterSeries,
} from './etapes';
import { calculerProgression, respecteProgression } from './progression';
import { alternanceRespectee, calculerLimites, estAutorise } from './regles';

type Motif = Parameters<RemplacerExercice>[2];
/** Morceau de séance : un repos, ou un passage (une étape, ou gauche puis droite). */
type Morceau = Extract<Etape, { type: 'repos' }> | { type: 'passage'; etapes: readonly EtapeExercice[] };
/** Un exercice à remplacer dans une phase donnée. */
interface Place { cle: string; origine: Exercice; phase: Phase }

const TOLERANCE = 0.05;
/** Nombre de solutions complètes comparées quand aucune ne garde la durée prévue. */
const SOLUTIONS_COMPAREES = 200;

const cleDe = (e: EtapeExercice) => `${e.phase}/${e.exerciceId}`;

export function decouper(etapes: readonly Etape[]): Morceau[] {
  const morceaux: Morceau[] = [];
  for (const etape of etapes) {
    const dernier = morceaux.at(-1);
    if (etape.type === 'repos') morceaux.push(etape);
    else if (
      etape.cote === 'droite' && dernier?.type === 'passage' && dernier.etapes[0]!.exerciceId === etape.exerciceId
    ) {
      morceaux[morceaux.length - 1] = { type: 'passage', etapes: [...dernier.etapes, etape] };
    } else morceaux.push({ type: 'passage', etapes: [etape] });
  }
  // Un côté gauche isolé vient d'un remplacement au second côté, suivi d'un retour en arrière.
  return morceaux.map((m) =>
    m.type === 'passage' && m.etapes.length === 1 && m.etapes[0]!.cote === 'gauche'
      ? { type: 'passage', etapes: [m.etapes[0]!, { ...m.etapes[0]!, cote: 'droite' }] }
      : m,
  );
}

/**
 * Part du temps du passage remplacé que son remplaçant peut prendre. Null, le cas courant : tout ce temps,
 * sans réduire la cible de plus de moitié. Les suivantes servent quand le volume permis est dépassé.
 */
const SERRAGES = [null, 1, 0.75, 0.5] as const;
type Serrage = (typeof SERRAGES)[number];

function reduireCible(cible: Cible, facteur: number, serrage: Serrage): Cible {
  const f = serrage === null ? Math.max(0.5, facteur) : facteur;
  const arrondir = serrage === null ? Math.round : Math.floor;
  return cible.type === 'duree'
    ? { type: 'duree', secondes: Math.max(5, arrondir((cible.secondes * f) / 5) * 5) }
    : { ...cible, nombre: Math.max(1, arrondir(cible.nombre * f)) };
}

function substituer(
  passage: readonly EtapeExercice[], phase: Phase, remplacant: Exercice, serrage: Serrage,
): EtapeExercice[] {
  const prevu = dureeTotale(passage);
  const normal = dureePassage(remplacant);
  if (phase === 'principal') {
    const permis = prevu * (serrage ?? 1);
    const cible = normal > permis ? reduireCible(remplacant.cible, permis / normal, serrage) : remplacant.cible;
    return creerPassage(remplacant, phase, cible);
  }
  // Échauffement et retour au calme ne raccourcissent jamais (R6) : on répète si besoin.
  return Array.from({ length: Math.ceil(prevu / normal) }, () => creerPassage(remplacant, phase)).flat();
}

/** Répartit l'écart de durée sur les repos à venir ; le repos en cours ne change pas. */
function rattraperDuree(etapes: readonly Etape[], indexEtape: number, visee: number): Etape[] {
  const aVenir = etapes.filter((e, i) => e.type === 'repos' && i > indexEtape).length;
  const ecart = visee - dureeTotale(etapes);
  if (aVenir === 0 || ecart === 0) return [...etapes];
  return etapes.map((e, i) =>
    e.type === 'repos' && i > indexEtape ? { ...e, secondes: ajusterRepos(e.secondes + ecart / aVenir) } : e,
  );
}

/**
 * Ajoute une gêne à l'entrée : exercice exclu (R8) et zone ménagée jusqu'à la fin (R1).
 * À appeler aussi après chaque gêne signalée, pour que le remplacement suivant s'en souvienne.
 */
export function ajouterGene(
  entree: EntreeGenerateur, seance: Seance, exerciceId: string, zone: ZoneSensible,
): EntreeGenerateur {
  return {
    ...entree,
    profil: { ...entree.profil, zonesSensibles: [...entree.profil.zonesSensibles, zone] },
    historique: [
      ...entree.historique,
      {
        id: `${seance.id}-gene`, seance, dateLocale: entree.dateLocale, statut: 'abandonnee',
        actifSecondes: 0, resultats: [], ressenti: null, genes: [{ zone, exerciceId }],
      },
    ],
  };
}

/** L'exercice en cours ; pendant un repos, celui qui vient d'être fait, sinon le suivant. */
export function exerciceConcerne(seance: Seance, indexEtape: number): string {
  const estExercice = (e: Etape): e is EtapeExercice => e.type === 'exercice';
  const trouve =
    seance.etapes.slice(0, indexEtape + 1).findLast(estExercice) ?? seance.etapes.slice(indexEtape).find(estExercice);
  if (!seance.etapes[indexEtape] || !trouve) throw new RangeError(`Aucun exercice à l'étape ${indexEtape}`);
  return trouve.exerciceId;
}

/** Variantes de plus en plus faciles, de la plus proche à la plus simple. */
function chaineFacile(origine: Exercice, fiches: ReadonlyMap<string, Exercice>): string[] {
  const chaine: string[] = [];
  let id = origine.plusFacileId;
  while (id !== null && !chaine.includes(id)) {
    chaine.push(id);
    id = fiches.get(id)?.plusFacileId ?? null;
  }
  return chaine;
}

function classerCandidats(
  { origine, phase }: Place, motif: Motif, permis: readonly Exercice[],
  fiches: ReadonlyMap<string, Exercice>, presents: ReadonlySet<string>, hasard: () => number,
): Exercice[] {
  const chaine = motif.type === 'trop_dur' ? chaineFacile(origine, fiches) : [];
  return trierPar(
    permis.filter((e) => e.phases.includes(phase) && e.niveau <= origine.niveau),
    (e) => {
      const rang = chaine.indexOf(e.id);
      if (rang >= 0) return rang - chaine.length;
      return (
        (presents.has(e.id) ? 4 : 0) +
        (e.mouvement === origine.mouvement ? 0 : 2) +
        (motif.type === 'trop_dur' && e.niveau === origine.niveau ? 1 : 0) +
        hasard()
      );
    },
  );
}

export const remplacerExercice: RemplacerExercice = (seance, indexEtape, motif, entree) => {
  const concerne = exerciceConcerne(seance, indexEtape);
  const nouvelle = motif.type === 'gene' ? ajouterGene(entree, seance, concerne, motif.zone) : entree;
  const base = calculerLimites(nouvelle);
  const limites = { ...base, exercicesExclus: new Set([...base.exercicesExclus, concerne]) };

  const fiches = new Map(entree.catalogue.map((e) => [e.id, e]));
  const ficheDe = (id: string): Exercice => {
    const fiche = fiches.get(id);
    if (!fiche) throw new Error(`Exercice absent du catalogue : ${id}`);
    return fiche;
  };

  /** Plus d'effort à venir : la séance a pu être écourtée avant la fin de l'échauffement. */
  const resteCalme = seance.etapes.slice(indexEtape).every((e) => e.phase === 'retour_au_calme');
  const debut = seance.etapes.slice(0, indexEtape);
  const suite = decouper(seance.etapes.slice(indexEtape));
  const presents = new Set(seance.etapes.map((e) => (e.type === 'exercice' ? e.exerciceId : '')));

  // L'exercice concerné, et tout exercice à venir que la nouvelle gêne interdit.
  const places = new Map<string, Place>();
  for (const morceau of suite) {
    if (morceau.type === 'repos') continue;
    const etape = morceau.etapes[0]!;
    const origine = ficheDe(etape.exerciceId);
    if (!estAutorise(origine, limites)) places.set(cleDe(etape), { cle: cleDe(etape), origine, phase: etape.phase });
  }
  if (places.size === 0) return { ok: true, seance };

  const hasard = creerAleatoire(seance.graine + indexEtape + 1);
  const permis = entree.catalogue.filter((e) => estAutorise(e, limites));
  const aFaire = [...places.values()].map((place) => ({
    ...place, candidats: classerCandidats(place, motif, permis, fiches, presents, hasard),
  }));

  const mouvementsDebut = decouper(debut).flatMap((m) =>
    m.type === 'passage' && m.etapes[0]!.phase === 'principal' ? [ficheDe(m.etapes[0]!.exerciceId).mouvement] : [],
  );
  const alterne = (choix: ReadonlyMap<string, Exercice>): boolean => {
    const aVenir = suite.flatMap((m): (Mouvement | null)[] => {
      if (m.type === 'repos' || m.etapes[0]!.phase !== 'principal') return [];
      const cle = cleDe(m.etapes[0]!);
      if (places.has(cle)) return [choix.get(cle)?.mouvement ?? null];
      return [ficheDe(m.etapes[0]!.exerciceId).mouvement];
    });
    return alternanceRespectee([...mouvementsDebut, ...aVenir]);
  };
  const construire = (choix: ReadonlyMap<string, Exercice>, serrage: Serrage): Seance => {
    const aVenir = suite.flatMap((m): readonly Etape[] => {
      if (m.type === 'repos') return [m];
      const premiere = m.etapes[0]!;
      const remplacant = choix.get(cleDe(premiere));
      return remplacant ? substituer(m.etapes, premiere.phase, remplacant, serrage) : m.etapes;
    });
    const etapes = rattraperDuree(
      numeroterSeries([...debut, ...aVenir], indexEtape), indexEtape, seance.dureeEstimeeSecondes,
    );
    return { ...seance, etapes, dureeEstimeeSecondes: dureeTotale(etapes) };
  };

  // Essais successifs : la première solution qui garde la durée, sinon la plus proche.
  let meilleure: Seance | null = null;
  let comparees = 0;
  const ecartDe = (s: Seance) => Math.abs(s.dureeEstimeeSecondes - seance.dureeEstimeeSecondes);
  const progression = calculerProgression(nouvelle, seance.id, limites.niveauMax);
  /** Vrai quand la recherche peut s'arrêter. */
  const chercher = (rang: number, choix: ReadonlyMap<string, Exercice>): boolean => {
    const place = aFaire[rang];
    if (!place) {
      comparees++;
      // Au-delà du volume permis (progression), le remplaçant est réduit davantage.
      let essai: Seance | undefined;
      for (const serrage of SERRAGES) {
        essai = construire(choix, serrage);
        if (respecteProgression(essai.etapes, progression, entree.catalogue)) break;
        essai = undefined;
      }
      if (essai && (!meilleure || ecartDe(essai) < ecartDe(meilleure))) meilleure = essai;
      return comparees >= SOLUTIONS_COMPAREES
        || (meilleure !== null && ecartDe(meilleure) <= TOLERANCE * seance.dureeEstimeeSecondes);
    }
    const pris = new Set([...choix.values()].map((e) => e.id));
    return trierPar(place.candidats, (e) => (pris.has(e.id) ? 1 : 0)).some((candidat) => {
      const suivant = new Map(choix).set(place.cle, candidat);
      return alterne(suivant) && chercher(rang + 1, suivant);
    });
  };
  chercher(0, new Map());

  if (!meilleure) {
    return {
      ok: false,
      raison: 'catalogue_insuffisant',
      mouvementsManquants: [...new Set(aFaire.map((p) => p.origine.mouvement))],
    };
  }
  return { ok: true, seance: garantir(meilleure, nouvelle, indexEtape, resteCalme) };
};
