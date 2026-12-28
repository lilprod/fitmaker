import type { DemanderStockagePersistant } from '../contrats';

export const demanderStockagePersistant: DemanderStockagePersistant = async () => {
  try {
    const stockage = globalThis.navigator?.storage;
    if (!stockage?.persist) return 'indisponible';
    if (await stockage.persisted?.()) return 'accorde';
    return (await stockage.persist()) ? 'accorde' : 'refuse';
  } catch {
    return 'indisponible';
  }
};
