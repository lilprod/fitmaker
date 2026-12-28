/** Point d'entrée du moteur. Le reste de l'application n'importe rien d'autre dans ce dossier. */
export { ecourterSeance } from './ecourter';
export { genererSeance } from './generateur';
export { creerLecteur, reduireLecteur } from './lecteur';
export { proposerNiveau } from './progression';
export { zonesExcluesParGenes } from './regles';
export { ajouterGene, exerciceConcerne, remplacerExercice } from './remplacement';
export { verifierSeance, type Violation } from './verificateur';
