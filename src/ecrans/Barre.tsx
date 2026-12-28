import { useLocation } from 'react-router';
import { Onglets, type Onglet } from '../ui';
import { useOnglet } from './navigation';

const ONGLETS: readonly Onglet[] = [
  { id: 'jour', libelle: 'Aujourd’hui', icone: 'aujourdhui', href: '/' },
  { id: 'exercices', libelle: 'Exercices', icone: 'exercices', href: '/exercices' },
  { id: 'suivi', libelle: 'Suivi', icone: 'suivi', href: '/suivi' },
  { id: 'reglages', libelle: 'Réglages', icone: 'reglages', href: '/reglages' },
];

export function Barre({ actif }: { actif: 'jour' | 'exercices' | 'suivi' | 'reglages' }) {
  const allerOnglet = useOnglet();
  const { pathname } = useLocation();
  return (
    <Onglets
      onglets={ONGLETS}
      actif={actif}
      onNaviguer={(onglet, e) => {
        // Nouvel onglet du navigateur : on laisse faire.
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        // Depuis une page intérieure (fiche, santé), l'onglet actif ramène à sa racine.
        if (onglet.href !== pathname) allerOnglet(onglet.href);
      }}
    />
  );
}
