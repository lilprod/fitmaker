/** Catalogue d'exercices de FitMaker. Non relu par un professionnel (SANTE_SECURITE.md, section 6). */
import type { Exercice } from '../contrats';
import { CARDIO } from './exercices/cardio';
import { DOUX } from './exercices/doux';
import { ECHAUFFEMENT } from './exercices/echauffement';
import { ETIREMENTS } from './exercices/etirements';
import { FENTES_ET_HANCHES } from './exercices/fentes-et-hanches';
import { GAINAGE } from './exercices/gainage';
import { MATERIEL } from './exercices/materiel';
import { MOBILITE } from './exercices/mobilite';
import { POMPES } from './exercices/pompes';
import { PRINCIPAL } from './exercices/principal';
import { RETOUR_AU_CALME } from './exercices/retour-au-calme';
import { SANS_LES_BRAS } from './exercices/sans-les-bras';
import { SQUATS } from './exercices/squats';
import { TIRAGE } from './exercices/tirage';

export const CATALOGUE: readonly Exercice[] = [
  ...ECHAUFFEMENT,
  ...PRINCIPAL,
  ...SANS_LES_BRAS,
  ...RETOUR_AU_CALME,
  ...DOUX,
  ...POMPES,
  ...SQUATS,
  ...FENTES_ET_HANCHES,
  ...GAINAGE,
  ...CARDIO,
  ...TIRAGE,
  ...MATERIEL,
  ...MOBILITE,
  ...ETIREMENTS,
];
