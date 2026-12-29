/** À chaque écran : son titre de page (WCAG 2.4.2) et le focus, qui sinon resterait nulle part. */
import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router';
import { CATALOGUE } from '../contenu';

const TITRES: Record<string, string> = {
  '/': 'Aujourd’hui',
  '/seance': 'Séance',
  '/exercices': 'Exercices',
  '/suivi': 'Suivi',
  '/reglages': 'Réglages',
  '/reglages/sante': 'Santé',
  '/reglages/securite': 'Questions de sécurité',
};

/** Les écrans lisent le dépôt avant d'afficher leur titre : au-delà, on n'attend plus. */
const ATTENTE_MS = 3000;

function titreDe(chemin: string): string {
  const [, racine, suite] = chemin.split('/');
  if (racine === 'bienvenue') return suite === 'avis' ? 'Avis professionnel' : `Question ${suite} sur 8`;
  if (racine === 'fin') return 'Fin de séance';
  if (racine === 'exercices' && suite) return CATALOGUE.find((e) => e.id === suite)?.nom ?? 'Exercices';
  return TITRES[chemin] ?? '';
}

export function useEcranOuvert() {
  const { pathname } = useLocation();
  const precedent = useRef(pathname);

  useEffect(() => {
    const titre = titreDe(pathname);
    document.title = titre ? `${titre} · FitMaker` : 'FitMaker';
  }, [pathname]);

  useEffect(() => {
    // Au premier affichage, le navigateur place lui-même le focus au début de la page.
    if (precedent.current === pathname) return;
    precedent.current = pathname;
    const placer = () => {
      const titre = document.querySelector<HTMLElement>('main h1, h1');
      const actif = document.activeElement;
      if (!titre || actif === titre || actif?.closest('dialog')) return;
      titre.tabIndex = -1;
      titre.focus({ preventScroll: true });
    };
    // Le titre peut arriver, ou être remplacé, après la lecture des données.
    const guetteur = new MutationObserver(() => {
      if (document.activeElement === document.body) placer();
    });
    const arreter = () => guetteur.disconnect();
    placer();
    guetteur.observe(document.body, { childList: true, subtree: true });
    const minuterie = setTimeout(arreter, ATTENTE_MS);
    // Dès que la personne agit, le focus est à elle.
    window.addEventListener('pointerdown', arreter);
    window.addEventListener('keydown', arreter);
    return () => {
      arreter();
      clearTimeout(minuterie);
      window.removeEventListener('pointerdown', arreter);
      window.removeEventListener('keydown', arreter);
    };
  }, [pathname]);
}
