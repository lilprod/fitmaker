import { useNavigate } from 'react-router';
import { Onglets, type Onglet } from '../ui';
import { useRetour } from './navigation';

/** Exercices et Suivi arriveront avec leurs écrans (phase 3). */
const ONGLETS: readonly Onglet[] = [
  { id: 'jour', libelle: 'Aujourd’hui', icone: 'aujourdhui', href: '/' },
  { id: 'reglages', libelle: 'Réglages', icone: 'reglages', href: '/reglages' },
];

export function Barre({ actif }: { actif: 'jour' | 'reglages' }) {
  const naviguer = useNavigate();
  const retour = useRetour();
  return (
    <Onglets
      onglets={ONGLETS}
      actif={actif}
      onNaviguer={(onglet, e) => {
        // Nouvel onglet du navigateur : on laisse faire.
        if (e.ctrlKey || e.metaKey || e.shiftKey) return;
        e.preventDefault();
        if (onglet.id === actif) return;
        // « Aujourd'hui » est la racine : y revenir n'empile pas un écran de plus.
        if (onglet.id === 'jour') retour('/');
        else void naviguer(onglet.href);
      }}
    />
  );
}
