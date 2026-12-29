import { useEffect, useRef, type CSSProperties, type MouseEvent, type ReactNode } from 'react';
import { PICTO_BOUGER } from '../pictogrammes';
import { Vignette } from '../silhouette/Silhouette';
import { BoutonIcone } from './Bouton';
import { classes } from './classes';
import { Ecran } from './Ecran';
import { Sol } from './Sol';
import styles from './Question.module.css';

export interface ProprietesEcranQuestion {
  question: string;
  aide?: ReactNode;
  /** À partir de 1. Absents : écran isolé, hors du questionnaire. */
  rang?: number;
  total?: number;
  /** Absent sur la première question. */
  onRetour?: () => void;
  /** Bouton « Continuer », seulement pour les réponses multiples. */
  pied?: ReactNode;
  /**
   * Texte à lire avant de répondre (santé) : `pied` vient après `children`, dans le défilement, et ne
   * recouvre donc jamais rien. Le dessin laisse sa place au texte.
   */
  aLire?: boolean;
  children: ReactNode;
}

/** Une question par écran. La silhouette avance sur la ligne de sol, de question en question. */
export function EcranQuestion({ question, aide, rang, total, onRetour, pied, aLire = false, children }: ProprietesEcranQuestion) {
  const part = rang && total ? rang / total : 1;
  const titre = useRef<HTMLHeadingElement>(null);
  const affichee = useRef(question);
  const vientDeChanger = useRef(false);
  // Nouvelle question : le focus va au titre. Il est ainsi lu, et le bouton suivant n'est pas validé par erreur.
  useEffect(() => {
    if (affichee.current === question) return;
    affichee.current = question;
    vientDeChanger.current = true;
    titre.current?.focus({ preventScroll: true });
    // Depuis le haut : donner le focus au titre pourrait cacher le début d'un texte à lire (jsdom n'a pas scrollIntoView).
    titre.current?.closest('header')?.scrollIntoView?.({ block: 'start' });
  }, [question]);
  // Double appui : le second geste visait la question d'avant, il ne répond pas à celle-ci.
  const filtrer = (e: MouseEvent) => {
    if (vientDeChanger.current && e.detail > 1) e.stopPropagation();
    else vientDeChanger.current = false;
  };
  return (
    <Ecran pied={!aLire && pied} onClickCapture={filtrer}>
      <div className={classes(aLire && styles.aLire)}>
        <header className={styles.tete} data-ambiance="terrain">
          <div className={styles.barre}>
            {onRetour ? <BoutonIcone icone="retour" libelle={rang ? 'Question précédente' : 'Retour'} onClick={onRetour} /> : <span />}
            {rang && (
              <p>
                Question {rang} sur {total}
              </p>
            )}
          </div>
          <h1 ref={titre} tabIndex={-1}>
            {question}
          </h1>
          {aide && <div className={styles.aide}>{aide}</div>}
          {!aLire && (
            <div className={styles.marcheur} style={{ '--part': part } as CSSProperties}>
              <div>
                <Vignette animation={PICTO_BOUGER} />
              </div>
            </div>
          )}
          <div className={styles.sol}>
            <Sol part={part} />
          </div>
        </header>
        <div className={styles.reponses}>
          {children}
          {aLire && <div className={styles.suite}>{pied}</div>}
        </div>
      </div>
    </Ecran>
  );
}
