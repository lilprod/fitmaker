import { Onglets, type Onglet } from '../index';

const ONGLETS: readonly Onglet[] = [
  { id: 'jour', libelle: 'Aujourd’hui', icone: 'aujourdhui', href: '#jour' },
  { id: 'exercices', libelle: 'Exercices', icone: 'exercices', href: '#exercices' },
  { id: 'suivi', libelle: 'Suivi', icone: 'suivi', href: '#suivi' },
  { id: 'reglages', libelle: 'Réglages', icone: 'reglages', href: '#reglages' },
];

/** Navigation des maquettes : quatre entrées, toujours dans cet ordre. */
export const Barre = ({ actif }: { actif: 'jour' | 'exercices' | 'suivi' | 'reglages' }) => <Onglets onglets={ONGLETS} actif={actif} />;
