/**
 * Catalogue d'essai des tests du lecteur : figé ici, pour qu'un ajout dans `src/contenu` ne les
 * change pas. Seules comptent les zones, les mouvements, les phases et les cibles.
 */
import type { Cible, Exercice, Mouvement, Phase, ZoneSensible } from '../contrats';
import { EXERCICES_FACTICES } from '../exemples';

const duree = (secondes: number): Cible => ({ type: 'duree', secondes });
const fois = (nombre: number, secondesParRepetition: number): Cible => ({
  type: 'repetitions', nombre, secondesParRepetition,
});

function fiche(
  id: string, nom: string, mouvement: Mouvement, cible: Cible,
  { zones, ...suite }: { phases: Phase[]; zones: ZoneSensible[]; unilateral?: boolean; plusFacileId?: string },
): Exercice {
  return {
    id, nom, mouvement, cible,
    zonesSollicitees: zones,
    niveau: 1,
    impact: 'sans_saut',
    materiel: [],
    unilateral: false,
    consignes: [`Premier repère de ${id}.`, 'Garde le dos droit.'],
    erreursFrequentes: ['Aller trop vite.'],
    respiration: 'Respire normalement.',
    plusFacileId: null,
    plusDifficileId: null,
    animation: EXERCICES_FACTICES[0]!.animation,
    ...suite,
  };
}

export const CATALOGUE_ESSAI: readonly Exercice[] = [
  fiche('marche-sur-place', 'Marche sur place', 'cardio', duree(60), {
    phases: ['echauffement', 'principal'], zones: ['genou', 'hanche', 'cheville'],
  }),
  fiche('montees-de-bras', 'Montées de bras', 'mobilite', duree(45), {
    phases: ['echauffement'], zones: ['epaule'],
  }),
  fiche('inclinaisons-sur-les-cotes', 'Inclinaisons sur les côtés', 'mobilite', duree(60), {
    phases: ['echauffement', 'principal'], zones: ['dos'],
  }),
  fiche('boxe-dans-le-vide', 'Boxe dans le vide', 'cardio', duree(45), {
    phases: ['echauffement', 'principal'], zones: ['epaule'],
  }),
  fiche('demi-squat', 'Demi-squat', 'squat', fois(8, 4), {
    phases: ['principal'], zones: ['genou', 'hanche', 'cheville'],
  }),
  fiche('petite-fente-arriere', 'Petite fente arrière', 'fente', fois(6, 4), {
    phases: ['principal'], zones: ['genou', 'hanche', 'cheville'], unilateral: true,
  }),
  fiche('buste-penche-dos-droit', 'Buste penché, dos droit', 'charniere_hanche', fois(8, 4), {
    phases: ['echauffement', 'principal'], zones: ['dos', 'hanche'],
  }),
  fiche('pont-fessier', 'Pont fessier', 'charniere_hanche', fois(8, 4), {
    phases: ['principal'], zones: ['dos', 'hanche', 'genou', 'nuque'],
  }),
  fiche('poussee-vers-le-ciel', 'Poussée vers le ciel', 'pousser', fois(10, 3), {
    phases: ['principal'], zones: ['epaule'],
  }),
  fiche('pompes-sur-les-genoux', 'Pompes sur les genoux', 'pousser', fois(5, 4), {
    phases: ['principal'], zones: ['epaule', 'poignet', 'genou', 'dos', 'nuque'], plusFacileId: 'poussee-vers-le-ciel',
  }),
  fiche('tirage-des-coudes', 'Tirage des coudes', 'tirer', fois(10, 3), {
    phases: ['echauffement', 'principal'], zones: ['epaule'],
  }),
  fiche('bras-jambe-opposes', 'Bras et jambe opposés', 'gainage', duree(30), {
    phases: ['principal'], zones: ['dos', 'hanche', 'epaule'],
  }),
  fiche('planche-sur-les-genoux', 'Planche sur les genoux', 'gainage', duree(15), {
    phases: ['principal'], zones: ['epaule', 'dos', 'genou', 'nuque'], plusFacileId: 'bras-jambe-opposes',
  }),
  fiche('ventre-serre-debout', 'Ventre serré, debout', 'gainage', duree(20), {
    phases: ['principal'], zones: [],
  }),
  fiche('petit-releve-du-buste', 'Petit relevé du buste', 'gainage', fois(8, 4), {
    phases: ['principal'], zones: ['dos', 'nuque'], plusFacileId: 'ventre-serre-debout',
  }),
  fiche('poitrine-levee-sur-le-ventre', 'Poitrine levée, sur le ventre', 'gainage', fois(8, 4), {
    phases: ['principal'], zones: ['dos', 'nuque'],
  }),
  fiche('jambe-levee-sur-le-ventre', 'Jambe levée, sur le ventre', 'charniere_hanche', fois(8, 3), {
    phases: ['principal'], zones: ['hanche', 'dos'], unilateral: true,
  }),
  fiche('dos-rond-dos-droit', 'Dos rond, dos droit', 'mobilite', fois(8, 4), {
    phases: ['echauffement', 'principal'], zones: ['dos', 'nuque'],
  }),
  fiche('ouverture-de-poitrine', 'Ouverture de poitrine', 'etirement', duree(30), {
    phases: ['retour_au_calme'], zones: ['epaule'],
  }),
  fiche('etirement-arriere-de-cuisse', 'Étirement arrière de la cuisse', 'etirement', duree(30), {
    phases: ['retour_au_calme'], zones: ['dos', 'hanche', 'genou'], unilateral: true,
  }),
  fiche('respiration-calme', 'Respiration calme', 'etirement', duree(60), {
    phases: ['retour_au_calme'], zones: [],
  }),
  fiche('plier-les-coudes', 'Plier les coudes', 'mobilite', duree(40), {
    phases: ['echauffement', 'principal'], zones: [],
  }),
  fiche('relachement-debout', 'Relâchement debout', 'etirement', duree(45), {
    phases: ['retour_au_calme'], zones: [],
  }),
  fiche('etirement-de-la-nuque', 'Étirement doux de la nuque', 'etirement', duree(40), {
    phases: ['retour_au_calme'], zones: ['nuque'],
  }),
];
