import { useId, type ReactNode } from 'react';
import { Icone } from './Icone';
import styles from './Reglages.module.css';

/** Lignes <LigneReglage> et <Interrupteur>. */
export const ListeReglages = ({ children }: { children: ReactNode }) => <ul className={styles.liste}>{children}</ul>;

export interface ProprietesLigneReglage {
  titre: string;
  /** Réglage actuel : « 15 minutes ». */
  valeur: string;
  onModifier: () => void;
}

/** Un réglage et sa valeur ; la ligne entière ouvre de quoi le changer. */
export function LigneReglage({ titre, valeur, onModifier }: ProprietesLigneReglage) {
  return (
    <li>
      <button type="button" className={styles.ligne} onClick={onModifier}>
        <span className={styles.texte}>
          <span className={styles.titre}>{titre}</span> <span className={styles.valeur}>{valeur}</span>
        </span>
        <Icone nom="suivant" />
      </button>
    </li>
  );
}

export interface ProprietesInterrupteur {
  titre: string;
  detail?: string;
  actif: boolean;
  onChanger: (actif: boolean) => void;
  /** Impossible sur cet appareil : l'interrupteur se grise et `detail` dit pourquoi. */
  indisponible?: boolean;
}

/** Réglage oui ou non, appliqué au toucher. Le mot « Oui » ou « Non » double la position. */
export function Interrupteur({ titre, detail, actif, onChanger, indisponible = false }: ProprietesInterrupteur) {
  const id = useId();
  return (
    <li>
      <button
        type="button"
        role="switch"
        aria-checked={actif}
        aria-labelledby={`${id}-titre`}
        aria-describedby={detail ? `${id}-detail` : undefined}
        className={styles.ligne}
        disabled={indisponible}
        onClick={() => onChanger(!actif)}
      >
        <span className={styles.texte}>
          <span id={`${id}-titre`} className={styles.titre}>
            {titre}
          </span>{' '}
          {detail && (
            <span id={`${id}-detail`} className={styles.valeur}>
              {detail}
            </span>
          )}
        </span>
        <span className={styles.etat} aria-hidden="true">
          {actif ? 'Oui' : 'Non'}
          <i />
        </span>
      </button>
    </li>
  );
}
