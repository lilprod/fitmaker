import type { ReactNode } from 'react';
import { classes } from './classes';
import { Icone } from './Icone';
import styles from './Choix.module.css';

export interface Option<V extends string | number> {
  valeur: V;
  titre: string;
  detail?: string;
  /** Petit dessin à gauche, en général une <Vignette>. */
  dessin?: ReactNode;
}

interface Commun<V extends string | number> {
  /** Question à laquelle répond le groupe, lue par les lecteurs d'écran. */
  legende: string;
  options: readonly Option<V>[];
  /** `grille` : réponses courtes. `ligne` : 2 ou 3 mots, sur une rangée. `chiffres` : grands nombres. */
  disposition?: 'liste' | 'grille' | 'ligne' | 'chiffres';
}
interface Unique<V extends string | number> extends Commun<V> {
  multiple?: false;
  valeur: V | null;
  /** Appelé dès que la personne touche une réponse : on peut enchaîner sans bouton « Continuer ». */
  onChoisir: (valeur: V) => void;
}
interface Multiple<V extends string | number> extends Commun<V> {
  multiple: true;
  valeurs: readonly V[];
  onChanger: (valeurs: readonly V[]) => void;
}

export type ProprietesChoix<V extends string | number> = Unique<V> | Multiple<V>;

/** Réponses en grandes cases. Une seule (elle répond au toucher) ou plusieurs. */
export function Choix<V extends string | number>(props: ProprietesChoix<V>) {
  const { legende, options, disposition = 'liste' } = props;
  const choisie = (v: V) => (props.multiple ? props.valeurs.includes(v) : props.valeur === v);
  const toucher = (v: V) => {
    if (!props.multiple) props.onChoisir(v);
    else props.onChanger(choisie(v) ? props.valeurs.filter((x) => x !== v) : [...props.valeurs, v]);
  };
  return (
    <div role="group" aria-label={legende} className={classes(styles.groupe, styles[disposition])}>
      {options.map((o) => (
        <button
          key={o.valeur}
          type="button"
          className={styles.option}
          {...(props.multiple
            ? { role: 'checkbox', 'aria-checked': choisie(o.valeur) }
            : { 'aria-pressed': choisie(o.valeur) })}
          onClick={() => toucher(o.valeur)}
        >
          {o.dessin && <span className={styles.dessin}>{o.dessin}</span>}
          <span className={styles.texte}>
            <span className={styles.titre}>{o.titre}</span>
            {o.detail && <span className={styles.detail}>{o.detail}</span>}
          </span>
          {disposition !== 'chiffres' && (
            <span className={classes(styles.marque, props.multiple && styles.case)}>
              {choisie(o.valeur) && <Icone nom="valide" />}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
