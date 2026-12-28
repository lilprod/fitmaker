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
