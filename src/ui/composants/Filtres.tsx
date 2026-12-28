import { useState } from 'react';
import { Bouton } from './Bouton';
import { Choix, type Option } from './Choix';
import { Dialogue } from './Dialogue';
import { Icone } from './Icone';
import styles from './Filtres.module.css';

export interface GroupeFiltre {
  id: string;
  /** « Partie du corps ». */
  titre: string;
  options: readonly Option<string>[];
  valeurs: readonly string[];
}

export interface ProprietesFiltres {
  groupes: readonly GroupeFiltre[];
  /** Exercices qui correspondent, mis à jour à chaque choix. */
  resultats: number;
  onChanger: (id: string, valeurs: readonly string[]) => void;
  onToutRetirer: () => void;
  /** Démonstration : fenêtre déjà ouverte. */
  ouvertAuDepart?: boolean;
}

const compter = (n: number) => `${n}\u00a0${n > 1 ? 'exercices' : 'exercice'}`;

function Groupes({ groupes, onChanger }: Pick<ProprietesFiltres, 'groupes' | 'onChanger'>) {
  return groupes.map((g) => (
    <div key={g.id} className={styles.groupe}>
      <h3 aria-hidden="true">{g.titre}</h3>
      <Choix multiple disposition="grille" legende={g.titre} options={g.options} valeurs={g.valeurs} onChanger={(v) => onChanger(g.id, v)} />
    </div>
  ));
}

/**
 * Filtres de la bibliothèque. Téléphone : un bouton, les filtres actifs à retirer d'un geste, le choix dans une
 * fenêtre. À partir de 900 px : tout reste ouvert dans la colonne de gauche.
 */
export function Filtres({ groupes, resultats, onChanger, onToutRetirer, ouvertAuDepart = false }: ProprietesFiltres) {
  const [ouvert, setOuvert] = useState(ouvertAuDepart);
  const actifs = groupes.flatMap((g) =>
    g.options.filter((o) => g.valeurs.includes(o.valeur)).map((o) => ({ groupe: g, option: o })),
  );
  return (
    <div className={styles.filtres}>
      <div className={styles.barre}>
        <Bouton variante="secondaire" icone="filtrer" onClick={() => setOuvert(true)}>
          Filtrer
        </Bouton>
        {actifs.length > 0 && (
          <ul className={styles.actifs} aria-label="Filtres actifs">
            {actifs.map(({ groupe, option }) => (
              <li key={`${groupe.id}-${option.valeur}`}>
                <button
                  type="button"
                  className={styles.actif}
                  aria-label={`Retirer le filtre ${option.titre}`}
                  onClick={() => onChanger(groupe.id, groupe.valeurs.filter((v) => v !== option.valeur))}
                >
                  <span>{option.titre}</span>
                  <Icone nom="fermer" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <p className={styles.compte} role="status">
        {compter(resultats)}
      </p>
      {actifs.length > 0 && (
        <div className={styles.retirer}>
          <Bouton variante="lien" onClick={onToutRetirer}>
            Tout retirer
          </Bouton>
        </div>
      )}
      <div className={styles.panneau}>
        <Groupes groupes={groupes} onChanger={onChanger} />
      </div>
      <Dialogue ouvert={ouvert} titre="Filtrer" onFermer={() => setOuvert(false)}>
        <Groupes groupes={groupes} onChanger={onChanger} />
        <div className={styles.valider}>
          <Bouton onClick={() => setOuvert(false)}>{resultats > 0 ? `Voir ${compter(resultats)}` : 'Aucun exercice'}</Bouton>
        </div>
      </Dialogue>
    </div>
  );
}
