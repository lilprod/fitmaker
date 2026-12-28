import type { ReactNode } from 'react';
import type { Animation } from '../../contrats';
import { Silhouette } from '../silhouette/Silhouette';
import { Sol } from './Sol';
import styles from './Terrain.module.css';

export interface ProprietesTerrain {
  titre: string;
  sousTitre?: ReactNode;
  animation?: Animation;
  /** Nom de l'exercice montré. Vide : dessin décoratif. */
  libelleAnimation?: string;
  /** Le grand nombre sur lequel la silhouette tient debout. */
  valeur?: ReactNode;
  unite?: string;
  details?: readonly string[];
  /** L'action principale, puis les secondaires. */
  children?: ReactNode;
}

/** Grande scène colorée d'« Aujourd'hui » et de la fin de séance. */
export function Terrain({
  titre, sousTitre, animation, libelleAnimation = '', valeur, unite, details = [], children,
}: ProprietesTerrain) {
  return (
    <section className={styles.terrain} data-ambiance="terrain">
      <h1>{titre}</h1>
      {sousTitre && <p className={styles.sousTitre}>{sousTitre}</p>}
      {animation && (
        <>
          <div className={styles.scene}>
            <div>
              <Silhouette animation={animation} libelle={libelleAnimation} unSeulTour />
            </div>
          </div>
          <div className={styles.sol}>
            <Sol />
          </div>
        </>
      )}
      {valeur !== undefined && (
        <div className={styles.mesure}>
          <span className={styles.valeur}>{valeur}</span>
          <span className={styles.unite}>
            {unite}
            {details.map((d) => (
              <small key={d}>{d}</small>
            ))}
          </span>
        </div>
      )}
      {children && <div className={styles.actions}>{children}</div>}
    </section>
  );
}

/** Deux actions discrètes côte à côte. */
export function ActionsSecondaires({ children }: { children: ReactNode }) {
  return <div className={styles.secondaires}>{children}</div>;
}
