import type { Preferences } from '../contrats';

/** Applique le thème et l'apparence à toute la page. À appeler au démarrage, puis à chaque choix. */
export function appliquerTheme({ theme, apparence }: Pick<Preferences, 'theme' | 'apparence'>, racine = document.documentElement) {
  racine.dataset.theme = theme;
  if (apparence === 'systeme') delete racine.dataset.apparence;
  else racine.dataset.apparence = apparence;
}
