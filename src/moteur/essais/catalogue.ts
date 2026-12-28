/**
 * CATALOGUE SYNTHÉTIQUE, réservé aux tests du moteur : aucune valeur sportive.
 * Assez varié pour que chaque règle ait des exercices à écarter et d'autres à garder.
 */
import type {
  Cible, EntreeGenerateur, Exercice, Materiel, Mouvement, Phase, Profil, SeanceRealisee, ZoneSensible,
} from '../../contrats';
import { DEBOUT } from '../../exemples/poses';

type Options = Partial<Pick<Exercice, 'niveau' | 'impact' | 'materiel' | 'unilateral' | 'plusFacileId' | 'plusDifficileId'>>;

export function exercice(
  id: string, mouvement: Mouvement, phases: readonly Phase[], zones: readonly ZoneSensible[],
  cible: Cible, options: Options = {},
): Exercice {
  return {
    id, nom: id, mouvement, phases, cible, zonesSollicitees: zones,
    niveau: 1, impact: 'sans_saut', materiel: [], unilateral: false, plusFacileId: null, plusDifficileId: null,
    consignes: ['Bouge.', 'Respire.'], erreursFrequentes: [], respiration: 'Respire.',
    animation: { vue: 'face', images: [{ pose: DEBOUT, dureeMs: 1000 }] },
    ...options,
  };
}

export const s = (secondes: number): Cible => ({ type: 'duree', secondes });
export const r = (nombre: number, secondesParRepetition = 3): Cible => ({ type: 'repetitions', nombre, secondesParRepetition });

const E: readonly Phase[] = ['echauffement'];
const EP: readonly Phase[] = ['echauffement', 'principal'];
const P: readonly Phase[] = ['principal'];
const R: readonly Phase[] = ['retour_au_calme'];
const PR: readonly Phase[] = ['principal', 'retour_au_calme'];
const n2 = { niveau: 2 } as const;
const n3 = { niveau: 3 } as const;
const saut = { impact: 'saut' } as const;
const deuxCotes = { unilateral: true } as const;
const avec = (...materiel: Materiel[]) => ({ materiel });

export const CATALOGUE: readonly Exercice[] = [
  // Échauffement
  exercice('marche', 'cardio', EP, ['cheville'], s(60)),
  exercice('marche-bras', 'cardio', E, ['epaule'], s(45)),
  exercice('respiration-debout', 'mobilite', E, [], s(30)),
  exercice('cercles-epaules', 'mobilite', E, ['epaule', 'nuque'], s(30)),
  exercice('bascule-bassin', 'mobilite', EP, ['dos'], r(10)),
  exercice('cercles-hanche', 'mobilite', E, ['hanche'], s(20), deuxCotes),
  // Squat
  exercice('squat-demi', 'squat', P, ['genou'], r(8), { plusDifficileId: 'squat' }),
  exercice('squat', 'squat', P, ['genou', 'cheville'], r(12), { ...n2, plusFacileId: 'squat-demi', plusDifficileId: 'squat-saute' }),
  exercice('squat-saute', 'squat', P, ['genou', 'cheville'], r(10), { ...n3, ...saut, plusFacileId: 'squat' }),
  exercice('squat-chaise', 'squat', P, ['genou'], r(10, 4), avec('chaise')),
  exercice('chaise-au-mur', 'squat', P, ['hanche'], s(30), avec('mur')),
  exercice('squat-halteres', 'squat', P, ['genou', 'dos'], r(12), { ...n2, ...avec('halteres') }),
  // Fente
  exercice('fente-courte', 'fente', P, ['genou'], r(6), deuxCotes),
  exercice('fente-arriere', 'fente', P, ['genou', 'hanche'], r(8), { ...n2, ...deuxCotes, plusFacileId: 'fente-courte' }),
  exercice('fente-sautee', 'fente', P, ['genou', 'hanche', 'cheville'], r(10, 2), { ...n3, ...saut, plusFacileId: 'fente-arriere' }),
  // Charnière de hanche
  exercice('pont', 'charniere_hanche', P, ['dos'], r(12)),
  exercice('bonjour', 'charniere_hanche', P, ['hanche'], r(10)),
  exercice('pont-une-jambe', 'charniere_hanche', P, ['dos', 'hanche'], r(8), { ...n2, ...deuxCotes, plusFacileId: 'pont' }),
  exercice('souleve-halteres', 'charniere_hanche', P, ['dos'], r(10, 4), { ...n3, ...avec('halteres'), plusFacileId: 'bonjour' }),
  // Pousser
  exercice('pompe-mur', 'pousser', P, ['poignet'], r(10), avec('mur')),
  exercice('pompe-genoux', 'pousser', P, ['epaule', 'poignet'], r(8), avec('tapis')),
  exercice('pousser-debout', 'pousser', P, ['epaule'], r(12)),
  exercice('pompe', 'pousser', P, ['epaule', 'poignet'], r(8), { ...n2, plusFacileId: 'pompe-genoux' }),
  exercice('pompe-pieds-hauts', 'pousser', P, ['epaule', 'poignet'], r(8), { ...n3, ...avec('chaise'), plusFacileId: 'pompe' }),
  // Tirer
  exercice('tirage-elastique', 'tirer', P, ['epaule'], r(12), avec('elastique')),
  exercice('rowing-halteres', 'tirer', P, ['dos'], r(10), { ...n2, ...avec('halteres'), ...deuxCotes }),
  exercice('serrer-omoplates', 'tirer', P, ['nuque'], s(30)),
  // Gainage
  exercice('planche-genoux', 'gainage', P, ['epaule'], s(20), avec('tapis')),
  exercice('gainage-debout', 'gainage', P, [], s(30)),
  exercice('planche', 'gainage', P, ['epaule', 'dos'], s(30), { ...n2, plusFacileId: 'planche-genoux' }),
  exercice('planche-laterale', 'gainage', P, ['epaule'], s(25), { ...n3, ...deuxCotes, plusFacileId: 'planche' }),
  // Cardio
  exercice('pas-lateraux', 'cardio', P, ['hanche'], s(40)),
  exercice('boxe-dans-le-vide', 'cardio', P, ['epaule', 'poignet'], s(40)),
  exercice('montees-genoux', 'cardio', P, ['hanche', 'cheville'], s(40), { ...n2, plusFacileId: 'pas-lateraux' }),
  exercice('jumping-jacks', 'cardio', P, ['cheville', 'genou'], s(30), saut),
  exercice('burpees', 'cardio', P, ['poignet', 'genou', 'dos'], r(8, 5), { ...n3, ...saut, plusFacileId: 'montees-genoux' }),
  // Mobilité
  exercice('rotation-buste', 'mobilite', PR, ['dos'], s(30)),
  exercice('ouverture-poitrine', 'mobilite', PR, ['epaule'], s(30)),
  exercice('balancier-jambe', 'mobilite', P, ['hanche'], r(8, 2), deuxCotes),
  // Étirement et retour au calme
  exercice('etirement-mollet', 'etirement', R, ['cheville'], s(30), { ...deuxCotes, ...avec('mur') }),
  exercice('etirement-cuisse', 'etirement', R, ['genou'], s(25), deuxCotes),
  exercice('etirement-cou', 'etirement', R, ['nuque'], s(20), deuxCotes),
  exercice('etirement-dos', 'etirement', PR, ['dos'], s(40)),
  exercice('respiration-lente', 'etirement', R, [], s(45)),
];

export const ZONES: readonly ZoneSensible[] = ['nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville'];
export const MATERIELS: readonly Materiel[] = ['tapis', 'chaise', 'mur', 'elastique', 'halteres'];

/** Aucune zone, chaque zone seule, puis chaque paire : 29 cas. */
export const COMBINAISONS_ZONES: readonly (readonly ZoneSensible[])[] = [
  [], ...ZONES.map((z) => [z]), ...ZONES.flatMap((a, i) => ZONES.slice(i + 1).map((b) => [a, b])),
];
/** Toutes les façons d'être équipé : 32 cas. */
export const COMBINAISONS_MATERIEL: readonly (readonly Materiel[])[] = Array.from({ length: 32 }, (_, bits) =>
  MATERIELS.filter((_m, i) => (bits >> i) & 1),
);

export const PROFIL: Profil = {
  niveau: 2, objectif: 'bouger_plus', minutesParSeance: 20, seancesParSemaine: 3,
  materiel: MATERIELS, zonesSensibles: [], sansSaut: false, avisMedical: 'non_necessaire',
};
export const AUJOURDHUI = '2026-12-28';

export function entree(profil: Partial<Profil> = {}, reste: Partial<Omit<EntreeGenerateur, 'profil'>> = {}): EntreeGenerateur {
  return {
    profil: { ...PROFIL, ...profil }, catalogue: CATALOGUE, historique: [], dateLocale: AUJOURDHUI, graine: 1, ...reste,
  };
}

/** Séance passée dont seules la date et les gênes comptent ici. */
export function passee(dateLocale: string, ...genes: SeanceRealisee['genes']): SeanceRealisee {
  return {
    id: `passee-${dateLocale}`, dateLocale, statut: 'terminee', actifSecondes: 600, resultats: [], ressenti: null, genes,
    seance: { id: 'x', dateLocale, graine: 0, objectif: 'bouger_plus', etapes: [], dureeEstimeeSecondes: 0 },
  };
}
