/** Catalogue d'exercices de FitMaker. Non relu par un professionnel (SANTE_SECURITE.md, section 6). */
import type { Exercice } from '../contrats';
import { ECHAUFFEMENT } from './exercices/echauffement';
import { PRINCIPAL } from './exercices/principal';
import { RETOUR_AU_CALME } from './exercices/retour-au-calme';

export const CATALOGUE: readonly Exercice[] = [...ECHAUFFEMENT, ...PRINCIPAL, ...RETOUR_AU_CALME];
