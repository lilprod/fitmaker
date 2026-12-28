/** Ce que tous les écrans partagent : le dépôt et les préférences. */
import { createContext, use } from 'react';
import type { Depot, Preferences } from '../contrats';
import { ErreurDepot } from '../donnees';

export interface Application {
  depot: Depot;
  preferences: Preferences;
  /** Applique tout de suite, puis enregistre. */
  changerPreferences: (preferences: Preferences) => void;
  erreurPreferences: string | null;
  /** Après un import : relit et applique le thème et les réglages du dépôt. */
  rechargerPreferences: () => Promise<void>;
}

export const ContexteApplication = createContext<Application | null>(null);

export function useApplication(): Application {
  const application = use(ContexteApplication);
  if (!application) throw new Error('ContexteApplication absent');
  return application;
}

export function messageErreur(erreur: unknown): string {
  return (erreur instanceof ErreurDepot ? erreur : new ErreurDepot('inconnue', erreur)).message;
}
