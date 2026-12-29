/**
 * Annonces parlées (speechSynthesis). Seule une voix française installée sur l'appareil sert : une
 * voix distante enverrait le texte au dehors. Sans elle, rien n'est dit ; les sons et le texte restent.
 */
import { useEffect, useEffectEvent, useRef, useSyncExternalStore } from 'react';
import type { EtatLecteur, Exercice } from '../contrats';
import { phrasesVoix } from './vue';

/** Le bip de début d'étape passe d'abord. */
const DELAI_MS = 600;
/** Le compte à rebours commence à 3 s : plus près de la fin, on ne commence plus à parler. */
const TROP_TARD_MS = 4000;

/** Absente de certains navigateurs, malgré son type. */
const synthese = (): SpeechSynthesis | null =>
  (globalThis as { speechSynthesis?: SpeechSynthesis }).speechSynthesis ?? null;

export function voixFrancaise(): SpeechSynthesisVoice | null {
  try {
    const locales = synthese()?.getVoices().filter((v) => v.localService && /^fr(?![a-z])/i.test(v.lang)) ?? [];
    return locales.find((v) => /^fr[-_]FR/i.test(v.lang)) ?? locales[0] ?? null;
  } catch {
    return null;
  }
}

// Certains navigateurs ne chargent la liste des voix qu'après une première demande.
voixFrancaise();

function prononcer(texte: string, voix: SpeechSynthesisVoice, volume = 1): void {
  const parole = new SpeechSynthesisUtterance(texte);
  parole.voice = voix;
  parole.lang = voix.lang;
  parole.volume = volume;
  synthese()?.speak(parole);
}

let debloquee = false;

/** iOS n'autorise la voix qu'après une première parole, même muette, dite pendant un geste. */
export function debloquerVoix(): void {
  const voix = voixFrancaise();
  if (debloquee || !voix || navigator.userActivation?.isActive === false) return;
  try {
    prononcer(' ', voix, 0);
    debloquee = true;
  } catch {
    // Pas de voix : les sons et le texte suffisent.
  }
}

export function taire(): void {
  try {
    synthese()?.cancel();
  } catch {
    // Idem.
  }
}

/**
 * Dit les phrases, à la place de ce qui se disait, ou `aLaSuite` : la voix ne se superpose jamais à
 * elle-même.
 */
function dire(phrases: readonly string[], aLaSuite = false): boolean {
  const voix = voixFrancaise();
  if (!voix) return false;
  try {
    if (!aLaSuite) taire();
    synthese()?.resume(); // restée en pause après un passage en arrière-plan, elle ne dirait plus rien
    // Une parole par phrase : certains navigateurs coupent les longues.
    for (const phrase of phrases) prononcer(phrase, voix);
    return true;
  } catch {
    return false;
  }
}

/**
 * Dit chaque étape pendant que la séance tourne, puis chaque consigne quand elle arrive à l'écran,
 * une seule fois. Se tait à la pause, à l'étape suivante et en quittant ; au retour d'une pause, ne
 * redit que le nom et le côté.
 */
export function useAnnonceVocale(etat: EtatLecteur, catalogue: readonly Exercice[], active: boolean): void {
  const annoncee = useRef('');
  const consignesDites = useRef(new Set<string>());
  const enCours = etat.statut === 'en_cours';
  const { entete, consigne, dureeMs } = phrasesVoix(etat, catalogue);
  // Le nom en fait partie : un exercice remplacé à la même place est annoncé en entier.
  const cle = `${etat.indexEtape} ${entete.join(' ')}`;

  const peutParler = () =>
    document.visibilityState === 'visible' && (dureeMs === null || dureeMs - etat.ecouleEtapeMs > TROP_TARD_MS);

  const annoncer = useEffectEvent(() => {
    if (!peutParler()) return;
    if (annoncee.current === cle) return void dire(entete);
    if (!dire(consigne ? [...entete, consigne] : entete)) return;
    annoncee.current = cle;
    consignesDites.current = new Set([consigne]);
  });
  const poursuivre = useEffectEvent(() => {
    if (!consigne || annoncee.current !== cle || consignesDites.current.has(consigne) || !peutParler()) return;
    if (dire([consigne], true)) consignesDites.current.add(consigne);
  });

  useEffect(() => {
    if (!active || !enCours) return;
    const attente = setTimeout(() => annoncer(), DELAI_MS);
    return () => {
      clearTimeout(attente);
      taire();
    };
  }, [active, enCours, cle]);
  useEffect(() => {
    if (active && enCours) poursuivre();
  }, [active, enCours, consigne]);
}

const ecouterVoix = (avertir: () => void) => {
  const s = synthese();
  s?.addEventListener?.('voiceschanged', avertir);
  return () => s?.removeEventListener?.('voiceschanged', avertir);
};

/** La liste des voix peut arriver après l'ouverture de l'écran. */
export const useVoixDisponible = (): boolean => useSyncExternalStore(ecouterVoix, () => voixFrancaise() !== null);
