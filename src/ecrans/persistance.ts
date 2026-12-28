import { useEffect } from 'react';
import type { SeanceRealisee } from '../contrats';
import { demanderStockagePersistant } from '../donnees';
import { persistanceDejaDemandee, retenir } from './seanceDuJour';

/** Une seule demande, après la première séance terminée. Personne n'attend la réponse. */
export function usePersistance(historique: readonly SeanceRealisee[]) {
  const terminee = historique.some((s) => s.statut === 'terminee');
  useEffect(() => {
    if (!terminee || persistanceDejaDemandee()) return;
    retenir({ persistanceDemandee: true });
    void demanderStockagePersistant();
  }, [terminee]);
}
