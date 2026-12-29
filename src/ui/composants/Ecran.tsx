import { useEffect, useRef, type MouseEvent, type MouseEventHandler, type ReactNode } from 'react';
import { classes } from './classes';
import { noterPointeur, retenirDoubleAppui } from './doubleAppui';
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
  /** Pour intercepter un appui avant les boutons de l'écran. Un double appui venu de l'écran d'avant n'arrive pas jusqu'ici. */
  onClickCapture?: MouseEventHandler;
}

/** Une colonne qui défile sans rien à actionner dedans doit quand même pouvoir défiler au clavier. */
function rendreDefilables(contenu: HTMLElement) {
  for (const colonne of contenu.children as HTMLCollectionOf<HTMLElement>) {
    const defile = colonne.scrollHeight > colonne.clientHeight + 1 && getComputedStyle(colonne).overflowY === 'auto';
    if (defile && !colonne.querySelector('button, a, input, summary')) colonne.tabIndex = 0;
    else colonne.removeAttribute('tabindex');
  }
}

/** Cadre de tous les écrans hors séance : défilement, marges, encoches, tailles adaptées. */
export function Ecran({ children, pied, onglets, colonnes, onClickCapture }: ProprietesEcran) {
  const contenu = useRef<HTMLElement>(null);
  const instance = useRef({});
  useEffect(() => {
    const main = contenu.current;
    if (!main || !colonnes || colonnes === 'ensemble') return;
    const ajuster = () => rendreDefilables(main);
    ajuster();
    window.addEventListener('resize', ajuster);
    return () => window.removeEventListener('resize', ajuster);
  });
  const filtrer = (e: MouseEvent) => {
    if (!retenirDoubleAppui(e, instance.current)) onClickCapture?.(e);
  };
  return (
    <div
      className={styles.ecran}
      data-ambiance="page"
      onPointerDownCapture={noterPointeur}
      onClickCapture={filtrer}
    >
      <div className={styles.cadre} data-adapte>
        <main ref={contenu} className={classes(styles.contenu, colonnes && (colonnes === 'ensemble' ? styles.ensemble : styles.colonnes), colonnes === 'panneau' && styles.panneau)}>{children}</main>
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
