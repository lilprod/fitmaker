import type { ReactNode } from 'react';
import { classes } from './classes';
import { Icone, type NomIcone } from './Icone';
import styles from './Message.module.css';

const ICONES = {
  info: 'info', attention: 'alerte', succes: 'valide', horsLigne: 'horsLigne',
} as const satisfies Record<string, NomIcone>;

export interface ProprietesMessage {
  ton?: keyof typeof ICONES;
  titre?: string;
  children?: ReactNode;
  /** Un ou deux boutons : ce que la personne peut faire. */
  actions?: ReactNode;
  /** Vrai si le message apparaît en cours d'usage : il est alors annoncé. */
  annoncer?: boolean;
}

/** Information, erreur, liste vide, hors ligne : ce qui se passe, puis quoi faire. */
export function Message({ ton = 'info', titre, children, actions, annoncer }: ProprietesMessage) {
  const role = annoncer ? (ton === 'attention' ? 'alert' : 'status') : undefined;
  return (
    <div className={classes(styles.message, ton === 'attention' && styles.attention)} role={role}>
      <Icone nom={ICONES[ton]} />
      <div className={styles.corps}>
        {titre && <p className={styles.titre}>{titre}</p>}
        {children && <div>{children}</div>}
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>
    </div>
  );
}

/** Attente. Rien ne bouge : une phrase et la forme de ce qui arrive. */
export function Chargement({ libelle = 'Chargement' }: { libelle?: string }) {
  return (
    <div className={styles.chargement} role="status">
      <p className={styles.titre}>{libelle}…</p>
      <div aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
    </div>
  );
}
