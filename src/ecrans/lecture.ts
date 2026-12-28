import { useCallback, useEffect, useState } from 'react';
import type { DateLocale } from '../contrats';
import { dateLocaleDe } from '../donnees';
import { messageErreur } from './application';

export type Lecture<T> =
  | { etat: 'chargement' }
  | { etat: 'erreur'; message: string }
  | { etat: 'pret'; donnees: T };

/** Lit dans le dépôt à l'affichage. `lire` doit être stable (useCallback). */
export function useLecture<T>(lire: () => Promise<T>) {
  const [lecture, setLecture] = useState<Lecture<T>>({ etat: 'chargement' });
  const [essai, setEssai] = useState(0);
  useEffect(() => {
    let abandonne = false;
    lire().then(
      (donnees) => !abandonne && setLecture({ etat: 'pret', donnees }),
      (erreur: unknown) => !abandonne && setLecture({ etat: 'erreur', message: messageErreur(erreur) }),
    );
    return () => {
      abandonne = true;
    };
  }, [lire, essai]);
  const recharger = useCallback(() => setEssai((n) => n + 1), []);
  return { lecture, recharger };
}

/** La date change si l'application reste ouverte après minuit. */
export function useAujourdhui(): DateLocale {
  const [date, setDate] = useState(() => dateLocaleDe(new Date()));
  useEffect(() => {
    const revoir = () => setDate(dateLocaleDe(new Date()));
    document.addEventListener('visibilitychange', revoir);
    return () => document.removeEventListener('visibilitychange', revoir);
  }, []);
  return date;
}
