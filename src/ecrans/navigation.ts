import { useCallback } from 'react';
import { useNavigate } from 'react-router';

/** Rang de l'écran dans l'historique du navigateur, tenu par le routeur. */
export const rangHistorique = (): number => (window.history.state as { idx?: number } | null)?.idx ?? 0;

/** Comme le bouton retour ; sans écran précédent dans l'application, va à `repli`. */
export function useRetour() {
  const naviguer = useNavigate();
  return useCallback(
    (repli: string) => {
      if (rangHistorique() > 0) void naviguer(-1);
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
