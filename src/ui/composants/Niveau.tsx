import type { Niveau } from '../../contrats';
import { PICTO_MOBILITE } from '../pictogrammes';
import { Vignette } from '../silhouette/Silhouette';
import { Bouton } from './Bouton';
import styles from './Niveau.module.css';
import { NOMS_NIVEAUX } from './niveaux';

export interface ProprietesPropositionNiveau {
  actuel: Niveau;
  /** Ce que renvoie `ProposerNiveau`, jamais null ici. */
  propose: Niveau;
  onAccepter: () => void;
  onRefuser: () => void;
  /** Enregistrement en cours. */
  occupe?: boolean;
}

/** Demande l'accord avant de changer de niveau. Monter et descendre se proposent sur le même ton. */
export function PropositionNiveau({ actuel, propose, onAccepter, onRefuser, occupe = false }: ProprietesPropositionNiveau) {
  const monte = propose > actuel;
  return (
    <section className={styles.proposition} data-ambiance="carte" aria-label="Changer de niveau">
      <div className={styles.marches} aria-hidden="true">
        {([1, 2, 3] as const).map((n) => (
          <div key={n} data-etat={n === actuel ? 'actuel' : n === propose ? 'propose' : undefined}>
            {n === actuel && (
              <div>
                <Vignette animation={PICTO_MOBILITE} />
              </div>
            )}
            <p>{NOMS_NIVEAUX[n]}</p>
          </div>
        ))}
      </div>
      <h2>{monte ? 'Envie d’un peu plus' : 'Envie de séances plus douces'}&nbsp;?</h2>
      <p>
        {monte
          ? 'Tu trouves tes séances faciles en ce moment. Le niveau suivant apporte de nouveaux exercices.'
          : 'Tes dernières séances t’ont beaucoup demandé. Des séances plus douces aident à garder le rythme.'}{' '}
        Tu pourras changer d’avis dans les réglages.
      </p>
      <div className={styles.actions}>
        <Bouton variante="secondaire" occupe={occupe} onClick={onAccepter}>
          Passer au niveau {NOMS_NIVEAUX[propose]}
        </Bouton>
        <Bouton variante="lien" disabled={occupe} onClick={onRefuser}>
          Rester au niveau {NOMS_NIVEAUX[actuel]}
        </Bouton>
      </div>
    </section>
  );
}
