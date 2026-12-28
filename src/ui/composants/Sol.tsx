import type { CSSProperties } from 'react';
import { classes } from './classes';
import styles from './Sol.module.css';

const largeur = (part: number) => ({ '--part': Math.min(1, Math.max(0, part)) }) as CSSProperties;

/**
 * Ligne de sol, signature de la direction : la silhouette est posée dessus et sa longueur dit
 * où l'on en est (temps restant, avancement). Décorative : l'information est toujours écrite aussi.
 */
export function Sol({ part = 1, epais = false }: { /** De 0 à 1. */ part?: number; epais?: boolean }) {
  return (
    <div className={classes(styles.sol, epais && styles.epais)} aria-hidden="true">
      <i style={largeur(part)} />
    </div>
  );
}

/** Avancement en segments (exercices, séances de la semaine). Au-delà de 12, une barre continue. */
export function Segments({ faits, total, enCours = false }: { faits: number; total: number; enCours?: boolean }) {
  if (total > 12) {
    return (
      <div className={styles.continue} aria-hidden="true">
        <i style={largeur((faits + (enCours ? 0.5 : 0)) / total)} />
      </div>
    );
  }
  return (
    <div className={styles.segments} aria-hidden="true">
      {Array.from({ length: Math.max(total, 0) }, (_, i) => (
        <i key={i} data-etat={i < faits ? 'fait' : i === faits && enCours ? 'encours' : 'afaire'} />
      ))}
    </div>
  );
}
