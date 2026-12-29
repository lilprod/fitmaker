/**
 * Le bouton retour du téléphone ferme la fenêtre ouverte au lieu de quitter la séance. Tant qu'une
 * fenêtre est ouverte, une entrée de plus est ajoutée à l'historique du navigateur : même adresse et
 * même état (le routeur y tient son rang), plus une marque. La fermer autrement retire l'entrée.
 *
 * Ces allers-retours sont cachés au routeur : sinon l'écran de séance se relirait à chaque fenêtre
 * fermée, comme après une navigation.
 *
 * Chrome sur Android ne passe pas par l'historique : il envoie « cancel » à la fenêtre, comme Échap.
 * Les deux chemins appellent `surRetour`.
 */
import { useEffect, useEffectEvent, useRef } from 'react';

const MARQUE = 'fenetreDeSeance';
/** Secours : sans réponse du navigateur au retrait, la suite ne doit pas rester bloquée. */
const DELAI_MS = 1000;

/** L'écran du routeur sur lequel on est : l'entrée ajoutée a le même que celle d'en dessous. */
const ecranCourant = (): string => {
  const etat = window.history.state as { idx?: number; key?: string } | null;
  return `${etat?.idx}/${etat?.key}`;
};

/**
 * Inscrit au chargement du module, donc avant le routeur : sur `window`, Chrome appelle les écouteurs
 * dans l'ordre d'inscription, capture ou non, et seul le premier peut cacher un « popstate » aux autres.
 * Le lecteur doit rester importé avec l'application, pas à la demande.
 */
let intercepter: ((e: Event) => void) | null = null;
window.addEventListener('popstate', (e) => intercepter?.(e));

const marquee = (): boolean => (window.history.state as { [MARQUE]?: boolean } | null)?.[MARQUE] === true;

/**
 * Rend `quandLibre(suite)` : appelle `suite` une fois l'entrée ajoutée retirée. À utiliser avant de
 * naviguer, pour que la navigation ne croise pas le retrait.
 */
export function useRetourFerme(ouvert: boolean, surRetour: () => void): (suite: () => void) => void {
  const voulu = useRef(false);
  const retrait = useRef<{ suites: (() => void)[]; secours: ReturnType<typeof setTimeout> } | null>(null);
  const echap = useRef(false);
  /** Celui de l'entrée ajoutée : un retour qui mène ailleurs est une vraie navigation. */
  const ecran = useRef('');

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
      ecran.current = ecranCourant();
      window.history.pushState({ ...(window.history.state as object | null), [MARQUE]: true }, '');
    } else if (!voulu.current && marquee()) {
      ecran.current = ecranCourant();
      retrait.current = { suites: [], secours: setTimeout(terminer, DELAI_MS) };
      window.history.back();
    }
  }

  const auDeplacement = useEffectEvent((e: Event) => {
    if (ecranCourant() !== ecran.current) return terminer(); // le routeur s'en occupe
    e.stopImmediatePropagation();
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
    const deplacement = (e: Event) => auDeplacement(e);
    const refus = () => auRefus();
    intercepter = deplacement;
    // « cancel » ne remonte pas : on l'attrape à la descente, avant la fenêtre.
    window.addEventListener('cancel', refus, true);
    window.addEventListener('keydown', touche, true);
    return () => {
      intercepter = null;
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
