import type { MouseEvent, PointerEvent } from 'react';

/** Second geste d'un double appui : délai et écart au plus. */
const DOUBLE_APPUI = { ms: 500, px: 32 };
// `pointeur` est lu à l'appui : selon les navigateurs, `click` ne le dit pas.
const dernierAppui: { ecran: object | null; x: number; y: number; t: number; pointeur: string } = {
  ecran: null, x: 0, y: 0, t: 0, pointeur: '',
};

/**
 * Vrai si ce geste est le second d'un double appui commencé sur l'écran d'avant, ou dans une fenêtre qui
 * vient de se fermer ou de s'ouvrir : il visait un bouton qui n'est plus là. Le clavier et les lecteurs
 * d'écran (`detail` à 0) ne sont jamais retenus.
 */
function viseAutreChose(e: MouseEvent, instance: object) {
  if (e.detail === 0) return false;
  const { clientX: x, clientY: y, timeStamp: t } = e;
  const ecran = (e.target instanceof Element && e.target.closest('dialog')) || instance;
  // Le navigateur compte lui-même les clics de souris, pas toujours ceux du doigt.
  const second = e.detail > 1
    || (dernierAppui.pointeur !== 'mouse' && t - dernierAppui.t < DOUBLE_APPUI.ms && Math.hypot(x - dernierAppui.x, y - dernierAppui.y) < DOUBLE_APPUI.px);
  const retenu = second && dernierAppui.ecran !== null && dernierAppui.ecran !== ecran;
  // Un seul appui est retenu : la personne qui insiste sur le nouveau bouton doit être entendue.
  Object.assign(dernierAppui, { x, y, t, ecran });
  return retenu;
}

export function noterPointeur(e: PointerEvent) {
  dernierAppui.pointeur = e.pointerType;
}

/** À brancher en capture sur les écrans et les fenêtres. Vrai si l'appui a été arrêté. */
export function retenirDoubleAppui(e: MouseEvent, instance: object): boolean {
  if (!viseAutreChose(e, instance)) return false;
  e.preventDefault();
  e.stopPropagation();
  return true;
}
