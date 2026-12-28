/**
 * Raccourcis de la séance : Espace, Entrée, flèche droite, Échap. Aucune lettre ni chiffre (WCAG
 * 2.1.4). Sur un bouton, Espace et Entrée gardent leur effet habituel.
 */
import { useEffect, useEffectEvent } from 'react';

export interface Raccourcis {
  /** Espace : pause ou reprise. */
  pause: () => void;
  /** Entrée : « C'est fait ». */
  valider: () => void;
  /** Flèche droite. */
  passer: () => void;
  /** Échap : la fenêtre « Quitter », qui demande confirmation. */
  quitter: () => void;
}

const ACTIVABLE = 'button, a, input, select, textarea, summary, [role="button"], [role="checkbox"]';

/** `actif` : faux tant qu'une fenêtre est ouverte, elle a son propre clavier. */
export function useClavier(actif: boolean, raccourcis: Raccourcis): void {
  const appui = useEffectEvent((e: KeyboardEvent) => {
    if (!actif || e.defaultPrevented || e.repeat) return;
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    const surBouton = e.target instanceof Element && e.target.closest(ACTIVABLE) !== null;
    const geste =
      e.key === 'Escape' ? raccourcis.quitter
        : e.key === 'ArrowRight' ? raccourcis.passer
          : surBouton ? null
            : e.key === ' ' ? raccourcis.pause
              : e.key === 'Enter' ? raccourcis.valider
                : null;
    if (!geste) return;
    // Sans cela, l'Échap qui ouvre « Quitter » la refermerait aussitôt, et Espace ferait défiler.
    e.preventDefault();
    geste();
  });
  useEffect(() => {
    const ecouter = (e: KeyboardEvent) => appui(e);
    window.addEventListener('keydown', ecouter);
    return () => window.removeEventListener('keydown', ecouter);
  }, []);
}
