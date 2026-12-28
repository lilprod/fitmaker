import type { ButtonHTMLAttributes, Ref } from 'react';
import { classes } from './classes';
import { Icone, type NomIcone } from './Icone';
import styles from './Bouton.module.css';

export interface ProprietesBouton extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** `principal` : une seule fois par écran. `lien` : action discrète. */
  variante?: 'principal' | 'secondaire' | 'lien';
  icone?: NomIcone;
  /** Action en cours : le bouton garde sa place et son focus, mais ne répond plus. */
  occupe?: boolean;
  ref?: Ref<HTMLButtonElement>;
}

export function Bouton({
  variante = 'principal', icone, occupe = false, className, children, onClick, type = 'button', ...reste
}: ProprietesBouton) {
  return (
    <button
      {...reste}
      type={type}
      className={classes(styles.bouton, styles[variante], className)}
      aria-disabled={occupe || undefined}
      aria-busy={occupe || undefined}
      onClick={(e) => {
        if (occupe) e.preventDefault();
        else onClick?.(e);
      }}
    >
      {icone && <Icone nom={icone} />}
      <span>{children}</span>
    </button>
  );
}

export interface ProprietesBoutonIcone extends ButtonHTMLAttributes<HTMLButtonElement> {
  icone: NomIcone;
  /** Obligatoire : c'est le seul texte du bouton. */
  libelle: string;
}

/** Bouton carré sans texte visible, pour quitter, revenir ou couper le son. */
export function BoutonIcone({ icone, libelle, className, type = 'button', ...reste }: ProprietesBoutonIcone) {
  return (
    <button {...reste} type={type} aria-label={libelle} className={classes(styles.carre, className)}>
      <Icone nom={icone} />
    </button>
  );
}
