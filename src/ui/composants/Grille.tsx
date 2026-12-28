import type { ReactNode } from 'react';
import type { Animation } from '../../contrats';
import { Vignette } from '../silhouette/Silhouette';
import styles from './Grille.module.css';

export interface ProprietesTuileExercice {
  nom: string;
  /** « Débutant », « Régulier, chaise »… */
  detail: string;
  animation: Animation;
  onOuvrir: () => void;
}

/** Un exercice de la bibliothèque : le personnage debout sur le sol, le nom dessous. */
export function TuileExercice({ nom, detail, animation, onOuvrir }: ProprietesTuileExercice) {
  return (
    <li>
      <button type="button" className={styles.tuile} onClick={onOuvrir}>
        <span className={styles.scene}>
          <Vignette animation={animation} />
        </span>
        <span className={styles.nom}>{nom}</span>{' '}
        <span className={styles.detail}>{detail}</span>
      </button>
    </li>
  );
}

/** Rangée d'exercices sur une même ligne de sol. `titre` : le groupe, « Jambes ». */
export function GrilleExercices({ titre, children }: { titre: string; children: ReactNode }) {
  return (
    <section className={styles.groupe}>
      <h2>{titre}</h2>
      <ul>{children}</ul>
    </section>
  );
}
