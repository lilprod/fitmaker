import type { ReactNode } from 'react';
import type { Animation } from '../../contrats';
import { Vignette } from '../silhouette/Silhouette';
import styles from './EtatVide.module.css';
import { Sol } from './Sol';

export interface ProprietesEtatVide {
  /** En général un pictogramme : PICTO_BOUGER, PICTO_REPOS. */
  animation: Animation;
  titre: string;
  children?: ReactNode;
  /** Ce qui remplit cet endroit : un seul bouton. */
  action?: ReactNode;
}

/** Rien à montrer pour l'instant : on dit ce qui viendra là et comment. */
export function EtatVide({ animation, titre, children, action }: ProprietesEtatVide) {
  return (
    <div className={styles.vide}>
      <div className={styles.scene}>
        <Vignette animation={animation} />
      </div>
      <Sol />
      <p className={styles.titre}>{titre}</p>
      {children && <div>{children}</div>}
      {action && <div className={styles.action}>{action}</div>}
    </div>
  );
}
