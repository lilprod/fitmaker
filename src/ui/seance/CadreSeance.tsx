import type { ReactNode } from 'react';
import type { Animation } from '../../contrats';
import { BoutonIcone } from '../composants/Bouton';
import { classes } from '../composants/classes';
import { Icone, type NomIcone } from '../composants/Icone';
import { Segments, Sol } from '../composants/Sol';
import { PosesCles, Silhouette, Vignette } from '../silhouette/Silhouette';
import styles from './CadreSeance.module.css';

/** Ce que mesure le grand nombre. */
export type Mesure =
  /** `part` : ce qui reste, de 1 à 0. Règle la longueur du sol. */
  | { type: 'temps'; secondes: number; part: number }
  | { type: 'repetitions'; nombre: number };

export interface ProprietesCadreSeance {
  /** `pause` l'emporte : en pause pendant un repos, passer `pause` et `pendantRepos`. */
  etat: 'effort' | 'repos' | 'pause';
  pendantRepos?: boolean;
  /**
   * Effort : exercice en cours. Repos : exercice à venir, montré pose par pose, même si c'est
   * une nouvelle série du même.
   */
  exercice: { nom: string; animation: Animation };
  /** Côté travaillé par `exercice`. */
  cote?: 'gauche' | 'droite' | null;
  /** Pendant l'effort seulement. */
  consigne?: string;
  /** Repos seulement : remplace le titre « Repos » (« Prépare-toi »). */
  titreRepos?: string;
  /** Repos seulement : phrase sous le titre. */
  consigneRepos?: string;
  mesure: Mesure;
  /** Effort : « Série 2 sur 3 ». Repos : la série à venir. */
  serie: string;
  /** Exercices terminés et total, pour les segments du haut. */
  progression: { faits: number; total: number };
  /** Pendant l'effort : ce qui vient après. Pendant un repos, `exercice` le dit déjà. */
  ensuite?: { nom: string; animation?: Animation };
  sonActif: boolean;
  /** Prend la place de la consigne pendant quelques secondes. Le lecteur gère la durée. */
  message?: string | null;
  /** Texte lu par les lecteurs d'écran à chaque étape, jamais chaque seconde. */
  annonce?: string;
  onPause: () => void;
  onReprendre: () => void;
  /** Fin des répétitions. Requis si `mesure.type` vaut `repetitions`. */
  onValider?: () => void;
  /** Absent : le bouton disparaît, comme pour « Trop dur ». */
  onGene?: () => void;
  /** Absent : le bouton disparaît et les autres s'élargissent. */
  onTropDur?: () => void;
  onPasser: () => void;
  onQuitter: () => void;
  onSon: () => void;
  /** Fenêtres <DialogueQuitter>, <DialogueGene>. */
  children?: ReactNode;
}

interface ProprietesAction {
  icone: NomIcone;
  libelle: string;
  onClick: (() => void) | undefined;
  fort?: boolean;
}
const Action = ({ icone, libelle, onClick, fort }: ProprietesAction) => (
  <button type="button" className={classes(styles.action, fort && styles.fort)} onClick={onClick}>
    <Icone nom={icone} />
    <span>{libelle}</span>
  </button>
);

const longueur = (nom: string) => (nom.length > 24 ? styles.tresLong : nom.length > 12 ? styles.long : undefined);

/** Écran de séance, sans aucune logique : il montre ce qu'on lui donne et rapporte les gestes. */
export function CadreSeance(p: ProprietesCadreSeance) {
  const enPause = p.etat === 'pause';
  const repos = p.etat === 'repos' || (enPause && !!p.pendantRepos);
  const temps = p.mesure.type === 'temps';
  const aFaire = !temps && !repos;
  const titreRepos = p.titreRepos ?? 'Repos';
  const titre = enPause ? 'Pause' : repos ? titreRepos : p.exercice.nom;
  const nombre = p.mesure.type === 'temps' ? Math.max(0, Math.ceil(p.mesure.secondes)) : p.mesure.nombre;
  const phrase = enPause
    ? `${repos ? titreRepos : p.exercice.nom}\u00a0: reprends quand tu veux.`
    : repos
      ? p.consigneRepos
      : p.consigne;

  return (
    <div className={styles.ecran} data-ambiance={p.etat}>
      <main className={styles.piste} data-adapte>
        <div className={styles.haut}>
          <BoutonIcone icone="fermer" libelle="Quitter la séance" onClick={p.onQuitter} />
          <div>
            <p>{p.serie}</p>
            <Segments faits={p.progression.faits} total={p.progression.total} enCours />
            <span className="hors-ecran">
              Exercice {Math.min(p.progression.faits + 1, p.progression.total)} sur {p.progression.total}
            </span>
          </div>
          <BoutonIcone
            icone={p.sonActif ? 'son' : 'muet'}
            libelle="Sons, voix et vibrations"
            aria-haspopup="dialog"
            onClick={p.onSon}
          />
        </div>

        <div className={styles.texte}>
          <h1 className={classes(styles.nom, longueur(titre))}>{titre}</h1>
          {p.message ? (
            <p className={styles.message}>{p.message}</p>
          ) : (
            phrase && (
              <p className={styles.consigne}>
                {p.cote && !enPause && !repos && <strong>Côté {p.cote}. </strong>}
                {phrase}
              </p>
            )
          )}
        </div>

        <div className={styles.scene}>
          {repos ? (
            <PosesCles
              intitule="Ensuite"
              nom={p.exercice.nom}
              animation={p.exercice.animation}
              cote={p.cote ?? null}
              enPause={enPause}
            />
          ) : (
            <div>
              <Silhouette
                animation={p.exercice.animation}
                miroir={p.cote === 'gauche'}
                enPause={enPause}
                libelle={p.exercice.nom}
              />
            </div>
          )}
        </div>
        <div className={styles.sol}>
          <Sol epais part={p.mesure.type === 'temps' ? p.mesure.part : 1} />
        </div>

        <div className={styles.temps}>
          <p className={styles.mesure} role={temps ? 'timer' : undefined} aria-live="off">
            <span className={styles.compte}>{nombre}</span>
            <span className={temps ? 'hors-ecran' : styles.fois}>{temps ? ' secondes restantes' : ' fois'}</span>
          </p>
          {p.ensuite && !repos && (
            <div className={styles.ensuite}>
              {p.ensuite.animation && (
                <div>
                  <Vignette animation={p.ensuite.animation} />
                </div>
              )}
              <p>
                Ensuite <b>{p.ensuite.nom}</b>
              </p>
            </div>
          )}
        </div>

        <div className={styles.gestes}>
          <div>
            {enPause ? (
              <Action key="pause" fort icone="lecture" libelle="Reprendre" onClick={p.onReprendre} />
            ) : (
              <>
                {aFaire && <Action key="valider" fort icone="valide" libelle="C’est fait" onClick={p.onValider} />}
                <Action key="pause" fort={!aFaire} icone="pause" libelle="Pause" onClick={p.onPause} />
              </>
            )}
          </div>
          <div>
            {p.onGene && <Action icone="alerte" libelle="J’ai mal" onClick={p.onGene} />}
            {p.onTropDur && <Action icone="plusFacile" libelle="Trop dur" onClick={p.onTropDur} />}
            <Action icone="passer" libelle="Passer" onClick={p.onPasser} />
          </div>
        </div>
      </main>
      <p className="hors-ecran" role="status">
        {p.message || p.annonce}
      </p>
      {p.children}
    </div>
  );
}
