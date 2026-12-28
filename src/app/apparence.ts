/**
 * Copie du thème et de l'apparence hors d'IndexedDB : sa lecture est immédiate, le bon thème est
 * posé avant le premier rendu. La référence reste le dépôt. Effacée avec les données.
 */
import type { Preferences } from '../contrats';
import { appliquerTheme } from '../ui';

const CLE = 'fitmaker.apparence';
type Apparence = Pick<Preferences, 'theme' | 'apparence'>;

export function lireApparenceMemorisee(): Apparence | null {
  try {
    const lu = JSON.parse(localStorage.getItem(CLE) ?? 'null') as Partial<Apparence> | null;
    if (!lu) return null;
    return {
      theme: lu.theme === 'elan' ? 'elan' : 'gymnase',
      apparence: lu.apparence === 'clair' || lu.apparence === 'sombre' ? lu.apparence : 'systeme',
    };
  } catch {
    // Stockage bloqué : le dépôt le signalera à l'écran, ici il n'y a rien à perdre.
    return null;
  }
}

/** Avec les données : la copie s'efface aussi. */
export function oublierApparence() {
  try {
    localStorage.removeItem(CLE);
  } catch {
    // Voir lireApparenceMemorisee.
  }
}

/** La barre du navigateur suit la couleur du terrain. */
export function accorderBarre() {
  const balise = document.querySelector('meta[name="theme-color"]');
  if (!balise) return;
  const sonde = document.createElement('div');
  sonde.dataset.ambiance = 'terrain';
  document.body.append(sonde);
  const couleur = getComputedStyle(sonde).backgroundColor;
  sonde.remove();
  if (couleur) balise.setAttribute('content', couleur);
}

export function appliquerApparence({ theme, apparence }: Apparence) {
  appliquerTheme({ theme, apparence });
  accorderBarre();
  try {
    localStorage.setItem(CLE, JSON.stringify({ theme, apparence }));
  } catch {
    // Voir lireApparenceMemorisee.
  }
}
