import type { Theme } from '../../contrats';
import { PICTO_RENFORCEMENT } from '../pictogrammes';
import { Vignette } from '../silhouette/Silhouette';
import styles from './ChoixTheme.module.css';
import { Icone } from './Icone';
import { Sol } from './Sol';

const THEMES: readonly { theme: Theme; nom: string; teintes: string }[] = [
  { theme: 'gymnase', nom: 'Gymnase', teintes: 'Jaune, marine et bleu' },
  { theme: 'elan', nom: 'Élan', teintes: 'Rose, vert et framboise' },
];

export interface ProprietesChoixTheme {
  valeur: Theme;
  /** Appelé au toucher : appliquer tout de suite, l'écran entier sert d'aperçu. */
  onChoisir: (theme: Theme) => void;
}

/** Choix du thème, avec un aperçu de l'effort et du repos dans l'apparence en cours. */
export function ChoixTheme({ valeur, onChoisir }: ProprietesChoixTheme) {
  return (
    <div role="group" aria-label="Thème" className={styles.themes}>
      {THEMES.map(({ theme, nom, teintes }) => (
        <button
          key={theme}
          type="button"
          className={styles.theme}
          aria-pressed={valeur === theme}
          onClick={() => onChoisir(theme)}
        >
          <span className={styles.apercu} data-theme={theme} aria-hidden="true">
            {(['effort', 'repos'] as const).map((ambiance) => (
              <span key={ambiance} data-ambiance={ambiance}>
                <span className={styles.corps}>
                  <Vignette animation={PICTO_RENFORCEMENT} />
                </span>
                <Sol part={ambiance === 'effort' ? 0.7 : 0.4} />
                <span className={styles.nombre}>{ambiance === 'effort' ? 24 : 12}</span>
              </span>
            ))}
          </span>
          <span className={styles.legende}>
            <span className={styles.texte}>
              <span className={styles.nom}>{nom}</span>
              <span className={styles.teintes}>{teintes}</span>
            </span>
            <span className={styles.marque}>{valeur === theme && <Icone nom="valide" />}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
