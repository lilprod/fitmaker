import type { MouseEvent, MouseEventHandler, ReactNode } from 'react';
import { classes } from './classes';
import { Icone, type NomIcone } from './Icone';
import styles from './Ecran.module.css';

export interface ProprietesEcran {
  children: ReactNode;
  /** Zone fixe en bas : l'action principale, à portée de pouce. */
  pied?: ReactNode;
  /** <Onglets>, sur les écrans de premier niveau. */
  onglets?: ReactNode;
  /**
   * Deux colonnes à partir de 900 px, chacune défile seule. `panneau` : la première, étroite, sert de filtre.
   * `ensemble` : un titre puis deux blocs côte à côte, qui défilent ensemble.
   */
  colonnes?: boolean | 'panneau' | 'ensemble';
  /** Pour intercepter un appui avant les boutons de l'écran. */
  onClickCapture?: MouseEventHandler;
}

/** Cadre de tous les écrans hors séance : défilement, marges, encoches, tailles adaptées. */
export function Ecran({ children, pied, onglets, colonnes, onClickCapture }: ProprietesEcran) {
  return (
    <div className={styles.ecran} data-ambiance="page" onClickCapture={onClickCapture}>
      <div className={styles.cadre} data-adapte>
        <main className={classes(styles.contenu, colonnes && (colonnes === 'ensemble' ? styles.ensemble : styles.colonnes), colonnes === 'panneau' && styles.panneau)}>{children}</main>
        {pied && <div className={styles.pied}>{pied}</div>}
        {onglets}
      </div>
    </div>
  );
}

/** Bloc de contenu avec ses marges et, si besoin, son titre. */
export function Section({ titre, children }: { titre?: string; children: ReactNode }) {
  return (
    <section className={styles.section}>
      {titre && <h2>{titre}</h2>}
      {children}
    </section>
  );
}

export interface Onglet {
  id: string;
  libelle: string;
  icone: NomIcone;
  href: string;
}

export interface ProprietesOnglets {
  onglets: readonly Onglet[];
  /** `id` de l'onglet affiché. */
  actif: string;
  /** Pour le routeur : appeler `preventDefault()` puis naviguer. */
  onNaviguer?: (onglet: Onglet, evenement: MouseEvent<HTMLAnchorElement>) => void;
}

export function Onglets({ onglets, actif, onNaviguer }: ProprietesOnglets) {
  return (
    <nav className={styles.onglets} data-ambiance="carte" aria-label="Navigation principale">
      {onglets.map((o) => (
        <a
          key={o.id}
          href={o.href}
          aria-current={o.id === actif ? 'page' : undefined}
          onClick={(e) => onNaviguer?.(o, e)}
        >
          <Icone nom={o.icone} />
          <span>{o.libelle}</span>
        </a>
      ))}
    </nav>
  );
}
