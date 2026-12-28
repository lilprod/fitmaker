import type { ReactNode } from 'react';
import type { Animation } from '../../contrats';
import { Vignette } from '../silhouette/Silhouette';
import styles from './Exercices.module.css';

export interface ProprietesLigneExercice {
  nom: string;
  /** « 3 × 40 s », « 10 fois par côté »… */
  dose: string;
  animation: Animation;
  /** Avec `onOuvrir`, la ligne entière est un bouton. */
  onOuvrir?: () => void;
}

export function LigneExercice({ nom, dose, animation, onOuvrir }: ProprietesLigneExercice) {
  const contenu = (
    <>
      <span className={styles.vignette}>
        <Vignette animation={animation} />
      </span>
      <span className={styles.nom}>{nom}</span>
      <span className={styles.dose}>{dose}</span>
    </>
  );
  return (
    <li>
      {onOuvrir ? (
        <button type="button" className={styles.ligne} onClick={onOuvrir}>
          {contenu}
        </button>
      ) : (
        <div className={styles.ligne}>{contenu}</div>
      )}
    </li>
  );
}

export function ListeExercices({ titre, children }: { /** « Échauffement »… */ titre?: string; children: ReactNode }) {
  return (
    <div className={styles.liste}>
      {titre && <h3>{titre}</h3>}
      <ul>{children}</ul>
    </div>
  );
}
