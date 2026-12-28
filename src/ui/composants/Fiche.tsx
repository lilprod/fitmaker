import { useState, type ReactNode } from 'react';
import type { Animation } from '../../contrats';
import { PosesCles, Silhouette } from '../silhouette/Silhouette';
import { BoutonIcone } from './Bouton';
import { Ecran, Section } from './Ecran';
import { LigneExercice, ListeExercices } from './Exercices';
import styles from './Fiche.module.css';
import { Icone } from './Icone';
import { Sol } from './Sol';

export interface Variante {
  nom: string;
  animation: Animation;
  onOuvrir: () => void;
}

export interface ProprietesFicheExercice {
  nom: string;
  animation: Animation;
  /** « 3 × 8 fois », « Débutant », « Une chaise ». Deux à quatre, du plus utile au moins utile. */
  reperes: readonly { titre: string; valeur: string }[];
  consignes: readonly string[];
  respiration: string;
  erreurs: readonly string[];
  plusFacile?: Variante | null;
  plusDifficile?: Variante | null;
  /** <Message> au-dessus des consignes, par exemple si l'exercice charge une zone à ménager. */
  avis?: ReactNode;
  onRetour: () => void;
  onglets?: ReactNode;
}

/** Fiche détaillée d'un exercice : le mouvement d'abord, puis comment le faire. */
export function FicheExercice(p: ProprietesFicheExercice) {
  const [arrete, setArrete] = useState(false);
  const bouge = p.animation.images.length > 1;
  return (
    <Ecran colonnes onglets={p.onglets}>
      <header className={styles.tete} data-ambiance="terrain">
        <div className={styles.barre}>
          <BoutonIcone icone="retour" libelle="Retour aux exercices" onClick={p.onRetour} />
          {bouge && (
            <BoutonIcone
              icone={arrete ? 'lecture' : 'pause'}
              libelle={arrete ? 'Relancer la démonstration' : 'Arrêter la démonstration'}
              className={styles.animer}
              onClick={() => setArrete(!arrete)}
            />
          )}
        </div>
        <h1>{p.nom}</h1>
        <div className={styles.scene}>
          <div>
            <Silhouette animation={p.animation} libelle={`Démonstration\u00a0: ${p.nom}`} fige={arrete} />
          </div>
        </div>
        <div className={styles.sol}>
          <Sol />
        </div>
        <dl className={styles.reperes}>
          {p.reperes.map((r) => (
            <div key={r.titre}>
              <dt>{r.titre}</dt>
              <dd>{r.valeur}</dd>
            </div>
          ))}
        </dl>
      </header>
      <div>
        {p.avis && <Section>{p.avis}</Section>}
        <Section titre="Comment faire">
          {bouge && (
            <div className={styles.poses}>
              <PosesCles animation={p.animation} />
            </div>
          )}
          <ol className={styles.consignes}>
            {p.consignes.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ol>
          <p>
            <strong>Respiration.</strong> {p.respiration}
          </p>
        </Section>
        {p.erreurs.length > 0 && (
          <Section titre="À éviter">
            <ul className={styles.erreurs}>
              {p.erreurs.map((e) => (
                <li key={e}>
                  <Icone nom="fermer" />
                  <span>{e}</span>
                </li>
              ))}
            </ul>
          </Section>
        )}
        {(p.plusFacile || p.plusDifficile) && (
          <Section titre="Autres versions">
            <ListeExercices>
              {p.plusFacile && <LigneExercice {...p.plusFacile} dose="Plus facile" />}
              {p.plusDifficile && <LigneExercice {...p.plusDifficile} dose="Plus difficile" />}
            </ListeExercices>
          </Section>
        )}
      </div>
    </Ecran>
  );
}
