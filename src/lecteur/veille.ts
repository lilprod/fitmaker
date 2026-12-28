/**
 * Garde l'écran allumé. Le verrou se perd dès que l'application passe en arrière-plan : il est
 * redemandé au retour, puis à chaque appui s'il a été repris par le système.
 */
import { useEffect, useEffectEvent, useRef } from 'react';

export function useVeille(active: boolean, onIndisponible: () => void): void {
  const prevenu = useRef(false);
  const indisponible = useEffectEvent(() => {
    if (prevenu.current) return;
    prevenu.current = true;
    onIndisponible();
  });

  useEffect(() => {
    if (!active) return;
    let verrou: WakeLockSentinel | null = null;
    let enCours = false;
    let abandon = false;
    const rendre = (v: WakeLockSentinel) => void v.release().catch(() => {});
    const demander = async () => {
      if (abandon || enCours || document.visibilityState !== 'visible' || (verrou && !verrou.released)) return;
      enCours = true;
      try {
        // Absent sur d'anciens navigateurs, malgré son type.
        if (!('wakeLock' in navigator)) throw new Error('Verrou d’écran absent');
        const obtenu = await navigator.wakeLock.request('screen');
        if (abandon) rendre(obtenu);
        else verrou = obtenu;
      } catch {
        // Un refus pendant un passage en arrière-plan n'est pas une panne.
        if (!abandon && document.visibilityState === 'visible') indisponible();
      } finally {
        enCours = false;
      }
    };
    const redemander = () => void demander();
    redemander();
    document.addEventListener('visibilitychange', redemander);
    window.addEventListener('pointerdown', redemander);
    return () => {
      abandon = true;
      document.removeEventListener('visibilitychange', redemander);
      window.removeEventListener('pointerdown', redemander);
      if (verrou) rendre(verrou);
    };
  }, [active]);
}
