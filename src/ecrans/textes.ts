import type { Exercice, Materiel, Mouvement, Objectif, ZoneSensible } from '../contrats';
import { CATALOGUE } from '../contenu';

export const OBJECTIFS: Record<Objectif, string> = {
  bouger_plus: 'Bouger plus',
  renforcement: 'Renforcement',
  cardio: 'Souffle',
  mobilite: 'Souplesse',
};

export const MATERIEL: Record<Materiel, string> = {
  tapis: 'un tapis',
  chaise: 'une chaise',
  mur: 'un mur',
  elastique: 'un élastique',
  halteres: 'des haltères',
};

/** Noms courts : filtres, repères. */
const MATERIEL_COURT: Record<Materiel, string> = {
  tapis: 'Tapis',
  chaise: 'Chaise',
  mur: 'Mur',
  elastique: 'Élastique',
  halteres: 'Haltères',
};

export const nomsMateriel = (materiel: readonly Materiel[]) => materiel.map((m) => MATERIEL_COURT[m]).join(', ');

export const ZONES: Record<ZoneSensible, string> = {
  nuque: 'Nuque',
  epaule: 'Épaule',
  poignet: 'Poignet',
  dos: 'Dos',
  hanche: 'Hanche',
  genou: 'Genou',
  cheville: 'Cheville',
};

export const MOUVEMENTS: Record<Mouvement, string> = {
  squat: 'les flexions de jambes',
  fente: 'les fentes',
  charniere_hanche: 'l’arrière des cuisses et les fessiers',
  pousser: 'les poussées des bras',
  tirer: 'les tirages',
  gainage: 'le gainage',
  cardio: 'le souffle',
  mobilite: 'la mobilité',
  etirement: 'les étirements',
};

export function enumerer(mots: readonly string[]): string {
  if (mots.length < 2) return mots.join('');
  return `${mots.slice(0, -1).join(', ')} et ${mots.at(-1)}`;
}

export function ficheDe(id: string): Exercice {
  const fiche = CATALOGUE.find((e) => e.id === id);
  if (!fiche) throw new Error(`Exercice absent du catalogue : ${id}`);
  return fiche;
}
