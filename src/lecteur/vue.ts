/** De l'état du lecteur à ce que <CadreSeance> affiche. Sans effet de bord. */
import type { EtatLecteur, Etape, Exercice } from '../contrats';
import { PICTO_FIN, PICTO_REPOS, type ProprietesCadreSeance } from '../ui';

type EtapeExercice = Extract<Etape, { type: 'exercice' }>;
const estExercice = (e: Etape): e is EtapeExercice => e.type === 'exercice';

export function fiche(catalogue: readonly Exercice[], id: string): Exercice {
  const trouve = catalogue.find((e) => e.id === id);
  if (!trouve) throw new Error(`Exercice absent du catalogue : ${id}`);
  return trouve;
}

/** L'exercice en cours ; pendant un repos, celui qui vient. */
function etapeMontree(etapes: readonly Etape[], index: number): EtapeExercice {
  return etapes.slice(index).find(estExercice) ?? etapes.slice(0, index).findLast(estExercice)!;
}

/** Un passage : une série, les deux côtés comptant pour un. */
function progression(etapes: readonly Etape[], index: number): { faits: number; total: number } {
  const secondCote = (i: number) => {
    const etape = etapes[i];
    const avant = etapes[i - 1];
    return (
      etape?.type === 'exercice' && etape.cote === 'droite' &&
      avant?.type === 'exercice' && avant.cote === 'gauche' && avant.exerciceId === etape.exerciceId
    );
  };
  const debuts = etapes.map((e, i) => e.type === 'exercice' && !secondCote(i));
  const avant = debuts.slice(0, index).filter(Boolean).length;
  return { faits: secondCote(index) ? avant - 1 : avant, total: debuts.filter(Boolean).length };
}

/** La séance s'ouvre sur un repos : le temps de s'installer. Les anciennes séances n'en ont pas. */
export const estPreparation = (etat: EtatLecteur): boolean =>
  etat.indexEtape === 0 && etat.seance.etapes[0]?.type === 'repos';

const PREPARATION = { titre: 'Prépare-toi', consigne: 'Pose ton téléphone bien en vue.' };

/**
 * Ce que la voix dit à cette étape : pendant l'effort le nom, le côté et les consignes, sinon ce qui
 * vient. `rappel` sert au retour d'une pause, `dureeMs` vaut null pour des répétitions.
 */
export function phrasesVoix(etat: EtatLecteur, catalogue: readonly Exercice[]) {
  const { etapes } = etat.seance;
  const index = Math.min(etat.indexEtape, etapes.length - 1);
  const etape = etapes[index]!;
  const montree = etapeMontree(etapes, index);
  const { nom, consignes } = fiche(catalogue, montree.exerciceId);
  const cote = montree.cote ? [`Côté ${montree.cote}.`] : [];
  const exercice = [`${nom}.`, ...cote];
  if (etape.type === 'repos') {
    const debut = estPreparation(etat) ? PREPARATION.titre : 'Repos';
    const toutes = [`${debut}.`, `Ensuite\u00a0: ${nom}.`, ...cote];
    return { toutes, rappel: toutes, dureeMs: etape.secondes * 1000 };
  }
  const dureeMs = etape.cible.type === 'duree' ? etape.cible.secondes * 1000 : null;
  return { toutes: [...exercice, ...consignes], rappel: exercice, dureeMs };
}

export type Vue = Pick<
  ProprietesCadreSeance,
  | 'etat' | 'pendantRepos' | 'exercice' | 'cote' | 'consigne' | 'titreRepos' | 'consigneRepos' | 'mesure' | 'serie'
  | 'progression' | 'ensuite'
> & {
  /** Une phrase par étape pour les lecteurs d'écran : aucune seconde qui défile. */
  annonce: string;
};

export function vueSeance(etat: EtatLecteur, catalogue: readonly Exercice[]): Vue {
  const { etapes } = etat.seance;
  const index = Math.min(etat.indexEtape, etapes.length - 1);
  const etape = etapes[index]!;
  const montree = etapeMontree(etapes, index);
  const exercice = fiche(catalogue, montree.exerciceId);
  const repos = etape.type === 'repos';
  const enPause = etat.statut === 'pause';
  const cible = etape.type === 'repos' ? null : etape.cible;

  const secondes = etape.type === 'repos' ? etape.secondes : cible!.type === 'duree' ? cible!.secondes : null;
  const reste = secondes === null ? 0 : Math.max(0, secondes - etat.ecouleEtapeMs / 1000);
  const mesure: Vue['mesure'] =
    secondes === null
      ? { type: 'repetitions', nombre: cible!.type === 'repetitions' ? cible!.nombre : 0 }
      : { type: 'temps', secondes: reste, part: reste / secondes };

  // La consigne change d'une série à l'autre et à mi-temps : toutes finissent par être lues.
  const secondeMoitie = mesure.type === 'temps' && mesure.part <= 0.5;
  const consigne = exercice.consignes[(montree.serie - 1 + (secondeMoitie ? 1 : 0)) % exercice.consignes.length];

  const serie = `série ${montree.serie} sur ${montree.series}`;
  const apres = etapes[index + 1];
  let ensuite: Vue['ensuite'];
  if (!apres) ensuite = { nom: 'La fin', animation: PICTO_FIN };
  else if (apres.type === 'repos') ensuite = { nom: `Repos, ${apres.secondes}\u00a0s`, animation: PICTO_REPOS };
  else {
    const suivant = fiche(catalogue, apres.exerciceId);
    ensuite = { nom: suivant.nom, animation: suivant.animation };
  }

  const cote = montree.cote ? ` Côté ${montree.cote}.` : '';
  const quantite = cible?.type === 'repetitions' ? `${cible.nombre} fois` : `${secondes} secondes`;
  const preparation = estPreparation(etat);
  const annonce = enPause
    ? 'Séance en pause.'
    : preparation
      ? `${PREPARATION.titre}, ${secondes} secondes. ${PREPARATION.consigne} Ensuite\u00a0: ${exercice.nom}.${cote}`
    : repos
      ? `Repos, ${secondes} secondes. Ensuite\u00a0: ${exercice.nom}.${cote}`
      : `${exercice.nom}, ${quantite}.${cote} ${serie[0]!.toUpperCase()}${serie.slice(1)}. ${exercice.consignes[0] ?? ''}`;

  return {
    etat: enPause ? 'pause' : repos ? 'repos' : 'effort',
    pendantRepos: repos,
    exercice: { nom: exercice.nom, animation: exercice.animation },
    cote: montree.cote,
    consigne: consigne ?? '',
    ...(preparation && { titreRepos: PREPARATION.titre, consigneRepos: PREPARATION.consigne }),
    mesure,
    serie: repos ? `Bientôt la ${serie}` : `S${serie.slice(1)}`,
    progression: progression(etapes, index),
    ensuite,
    annonce,
  };
}
