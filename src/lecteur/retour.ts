/**
 * Le bouton retour du téléphone ferme la fenêtre ouverte au lieu de quitter la séance. Tant qu'une
 * fenêtre est ouverte, une entrée de plus est ajoutée à l'historique du navigateur : même adresse et
 * même état (le routeur y tient son rang), plus une marque. La fermer autrement retire l'entrée.
 *
 * Chrome sur Android ne passe pas par l'historique : il envoie « cancel » à la fenêtre, comme Échap.
 * Les deux chemins appellent `surRetour`.
 */
import { useEffect, useEffectEvent, useRef } from 'react';

const MARQUE = 'fenetreDeSeance';
/** Secours : sans réponse du navigateur au retrait, la suite ne doit pas rester bloquée. */
const DELAI_MS = 1000;

const marquee = (): boolean => (window.history.state as { [MARQUE]?: boolean } | null)?.[MARQUE] === true;

/**
 * Rend `quandLibre(suite)` : appelle `suite` une fois l'entrée ajoutée retirée. À utiliser avant de
 * naviguer, pour que la navigation ne croise pas le retrait.
 */
export function useRetourFerme(ouvert: boolean, surRetour: () => void): (suite: () => void) => void {
  const voulu = useRef(false);
  const retrait = useRef<{ suites: (() => void)[]; secours: ReturnType<typeof setTimeout> } | null>(null);
  const echap = useRef(false);

  function terminer() {
    const enCours = retrait.current;
    if (!enCours) return;
    retrait.current = null;
    clearTimeout(enCours.secours);
    for (const suite of enCours.suites) suite();
  }

  /** Accorde l'historique à ce qui est voulu. */
  function ajuster() {
    if (retrait.current) return; // sa réponse relancera l'accord
    if (voulu.current && !marquee()) {
      window.history.pushState({ ...(window.history.state as object | null), [MARQUE]: true }, '');
    } else if (!voulu.current && marquee()) {
      retrait.current = { suites: [], secours: setTimeout(terminer, DELAI_MS) };
      window.history.back();
    }
  }

  const auDeplacement = useEffectEvent(() => {
    if (retrait.current) {
      // La fenêtre a pu être rouverte entre-temps : d'abord l'accord, puis les suites.
      const { suites, secours } = retrait.current;
      clearTimeout(secours);
      retrait.current = null;
      ajuster();
      for (const suite of suites) suite();
      return;
    }
    if (voulu.current && !marquee()) {
      voulu.current = false;
      surRetour();
    } else ajuster(); // « suivant » vers une entrée périmée
  });
  const auRefus = useEffectEvent(() => {
    if (!echap.current) surRetour();
    echap.current = false;
  });

  useEffect(() => {
    const touche = (e: KeyboardEvent) => {
      echap.current = e.key === 'Escape';
    };
    const deplacement = () => auDeplacement();
    const refus = () => auRefus();
    window.addEventListener('popstate', deplacement);
    // « cancel » ne remonte pas : on l'attrape à la descente, avant la fenêtre.
    window.addEventListener('cancel', refus, true);
    window.addEventListener('keydown', touche, true);
    return () => {
      window.removeEventListener('popstate', deplacement);
      window.removeEventListener('cancel', refus, true);
      window.removeEventListener('keydown', touche, true);
    };
  }, []);

  const accorder = useEffectEvent((nouveau: boolean) => {
    voulu.current = nouveau;
    echap.current = false; // l'Échap qui a ouvert la fenêtre ne compte pas
    // Au premier passage, retire aussi l'entrée restée après un rechargement fenêtre ouverte.
    ajuster();
  });
  useEffect(() => accorder(ouvert), [ouvert]);

  return (suite) => {
    voulu.current = false;
    ajuster();
    if (retrait.current) retrait.current.suites.push(suite);
    else suite();
  };
}
