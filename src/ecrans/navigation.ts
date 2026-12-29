import { useCallback } from 'react';
import { useNavigate } from 'react-router';

/** Rang de l'écran dans l'historique du navigateur, tenu par le routeur. */
export const rangHistorique = (): number => (window.history.state as { idx?: number } | null)?.idx ?? 0;

/** Retour demandé mais pas encore fait : sur un appareil lent, un double appui en ferait deux. */
let retourEnRoute = false;

function lancerRetour(revenir: () => void) {
  if (retourEnRoute) return;
  retourEnRoute = true;
  const finir = () => {
    clearTimeout(secours);
    window.removeEventListener('popstate', finir);
    retourEnRoute = false;
  };
  // Le navigateur peut ne jamais répondre : le bouton ne doit pas rester inerte.
  const secours = setTimeout(finir, 1000);
  window.addEventListener('popstate', finir);
  revenir();
}

/** Comme le bouton retour ; sans écran précédent dans l'application, va à `repli`. */
export function useRetour() {
  const naviguer = useNavigate();
  return useCallback(
    (repli: string) => {
      if (rangHistorique() > 0) lancerRetour(() => void naviguer(-1));
      else void naviguer(repli, { replace: true });
    },
    [naviguer],
  );
}

/**
 * Changer d'onglet n'empile pas : « Aujourd'hui » est la racine, les autres onglets se tiennent un cran
 * au-dessus. Le bouton retour ramène donc toujours à « Aujourd'hui ».
 */
export function useOnglet() {
  const naviguer = useNavigate();
  return useCallback(
    (href: string) => {
      const cran = href === '/' ? 0 : 1;
      const rang = rangHistorique();
      if (rang > cran) {
        const arriver = () => queueMicrotask(() => void naviguer(href, { replace: true }));
        window.addEventListener('popstate', arriver, { once: true });
        window.history.go(cran - rang);
      } else {
        void naviguer(href, { replace: href === '/' || rang === 1 });
      }
    },
    [naviguer],
  );
}

/**
 * Après un effacement : revient à la première page de l'application, puis la recharge. Rien de ce qui
 * était en mémoire ne survit, et le bouton retour n'a plus d'ancienne page où aller.
 */
export function repartirDeZero() {
  const recharger = () => window.location.replace(import.meta.env.BASE_URL);
  const rang = rangHistorique();
  if (rang === 0) return recharger();
  window.addEventListener('popstate', recharger, { once: true });
  window.history.go(-rang);
}
