import { useEffect, useId, useRef, type ReactNode } from 'react';
import { BoutonIcone } from './Bouton';
import { noterPointeur, retenirDoubleAppui } from './doubleAppui';
import styles from './Dialogue.module.css';

export interface ProprietesDialogue {
  ouvert: boolean;
  titre: string;
  /** Échap, croix ou retour : ne doit jamais déclencher l'action la plus lourde. */
  onFermer: () => void;
  children: ReactNode;
}

/** Fenêtre modale native : focus retenu et rendu, Échap, arrière-plan inerte. */
export function Dialogue({ ouvert, titre, onFermer, children }: ProprietesDialogue) {
  const ref = useRef<HTMLDialogElement>(null);
  const idTitre = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d || !ouvert) return;
    // showModal n'existe pas dans jsdom : l'attribut suffit aux tests.
    if (d.showModal) d.showModal();
    else d.setAttribute('open', '');
    return () => {
      if (d.close) d.close();
      else d.removeAttribute('open');
    };
  }, [ouvert]);
  return (
    <dialog
      ref={ref}
      className={styles.dialogue}
      data-ambiance="carte"
      aria-labelledby={idTitre}
      onPointerDownCapture={noterPointeur}
      onClickCapture={(e) => void retenirDoubleAppui(e, e.currentTarget)}
      onCancel={(e) => {
        e.preventDefault();
        onFermer();
      }}
    >
      {ouvert && (
        <>
          <div className={styles.tete} data-adapte>
            <h2 id={idTitre}>{titre}</h2>
            <BoutonIcone icone="fermer" libelle="Fermer" onClick={onFermer} />
          </div>
          <div className={styles.contenu} data-adapte>{children}</div>
        </>
      )}
    </dialog>
  );
}
