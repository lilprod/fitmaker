import { useMemo, type CSSProperties, type ReactNode } from 'react';
import type { DateLocale, Suivi } from '../../contrats';
import { PICTO_BOUGER, PICTO_CARDIO, PICTO_FIN, PICTO_MOBILITE, PICTO_RENFORCEMENT } from '../pictogrammes';
import { Vignette } from '../silhouette/Silhouette';
import { classes } from './classes';
import styles from './Suivi.module.css';

const pluriel = (n: number, mot: string) => `${n}\u00a0${mot}${n > 1 ? 's' : ''}`;
/** Date locale sans passer par UTC : « 2026-12-07 » reste le 7 partout. */
const enDate = (d: DateLocale) => {
  const [a, m, j] = d.split('-').map(Number);
  return new Date(a!, m! - 1, j);
};
const ecrire = (d: DateLocale, format: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('fr-FR', format).format(enDate(d));

/* ───── Semaine en cours ───── */

const FIGURES = [PICTO_FIN, PICTO_RENFORCEMENT, PICTO_CARDIO, PICTO_MOBILITE, PICTO_BOUGER];
const FIGURES_MAX = 7;

export interface ProprietesSemaineEnCours extends Pick<Suivi, 'semaine'> {
  titre?: string;
  children?: ReactNode;
}

/**
 * Une place au sol par séance prévue ; à chaque séance faite, un personnage s'y pose.
 * Les places libres restent neutres : rien n'est « manqué ».
 */
export function SemaineEnCours({ semaine, titre = 'Suivi', children }: ProprietesSemaineEnCours) {
  const { seances, objectif, minutesActives } = semaine;
  const places = Math.min(Math.max(objectif, seances), FIGURES_MAX);
  return (
    <section className={styles.semaine} data-ambiance="terrain">
      <h1>{titre}</h1>
      <div className={styles.places} aria-hidden="true">
        {Array.from({ length: places }, (_, i) => (
          <span key={i} data-etat={i < seances ? 'fait' : 'libre'}>
            <span>{i < seances && <Vignette animation={FIGURES[i % FIGURES.length]!} />}</span>
          </span>
        ))}
      </div>
      {seances > 0 ? (
        <div className={styles.mesure}>
          <span className={styles.valeur}>{seances}</span>
          <p className={styles.unite}>
            {seances > 1 ? 'séances' : 'séance'} {seances < objectif && `sur ${objectif}`}
            <small>cette semaine{seances >= objectif && ', objectif atteint'}</small>
            <small>{pluriel(minutesActives, 'minute')} en mouvement</small>
          </p>
        </div>
      ) : (
        <p className={styles.ouverte}>
          {pluriel(objectif, 'séance')} prévues cette semaine
          <small>{minutesActives > 0 ? `Déjà ${pluriel(minutesActives, 'minute')} en mouvement.` : 'Commence le jour qui t’arrange.'}</small>
        </p>
      )}
      {children}
    </section>
  );
}

/* ───── Douze dernières semaines ───── */

type Semaines = Suivi['parSemaine'];

const enHeures = (minutes: number) =>
  minutes < 60 ? pluriel(minutes, 'minute') : `${Math.floor(minutes / 60)}\u00a0h${minutes % 60 ? `\u00a0${String(minutes % 60).padStart(2, '0')}` : ''}`;

/** Mois écrit sous sa première semaine, sauf s'il touche le suivant. */
function moisVisibles(semaines: Semaines): (string | null)[] {
  const debuts = semaines.map(({ lundi }, i) => i === 0 || lundi.slice(0, 7) !== semaines[i - 1]!.lundi.slice(0, 7));
  return semaines.map(({ lundi }, i) => (debuts[i] && !debuts[i + 1] ? ecrire(lundi, { month: 'short' }) : null));
}

/**
 * Un bloc par séance, posé sur la ligne de sol : le nombre se compte, sans couleur ni échelle à lire.
 * Pas de ligne d'objectif : une semaine calme est une semaine comme une autre. Le dessin est ignoré
 * des lecteurs d'écran ; la phrase et le tableau disent la même chose, minutes comprises.
 */
export function GraphiqueSemaines({ parSemaine }: Pick<Suivi, 'parSemaine'>) {
  const mois = useMemo(() => moisVisibles(parSemaine), [parSemaine]);
  const derniere = parSemaine.length - 1;
  const max = Math.max(4, ...parSemaine.map((s) => s.seances));
  const seances = parSemaine.reduce((s, x) => s + x.seances, 0);
  const minutes = parSemaine.reduce((s, x) => s + x.minutesActives, 0);
  return (
    <figure className={styles.graphique}>
      <figcaption>
        <strong>{pluriel(seances, 'séance')}</strong> et {enHeures(minutes)} en mouvement.
      </figcaption>
      <div className={styles.dessin} aria-hidden="true">
        <p className={styles.legende}>
          {parSemaine[derniere]?.seances ? (
            <>
              <i /> Cette semaine
            </>
          ) : (
            '\u00a0'
          )}
        </p>
        <div className={styles.colonnes} style={{ '--max': max } as CSSProperties}>
          {parSemaine.map((s, i) => (
            <div key={s.lundi} className={classes(styles.colonne, i === derniere && styles.encours)}>
              {s.seances > 0 && <b>{s.seances}</b>}
              {Array.from({ length: s.seances }, (_, k) => (
                <i key={k} />
              ))}
            </div>
          ))}
        </div>
        <div className={styles.mois}>
          {mois.map((m, i) => (
            <span key={i}>{m}</span>
          ))}
        </div>
      </div>
      <details className={styles.chiffres}>
        <summary>Voir les chiffres</summary>
        <table>
          <caption className="hors-ecran">Séances et minutes par semaine, de la plus récente à la plus ancienne</caption>
          <thead>
            <tr>
              <th scope="col">Semaine du</th>
              <th scope="col">Séances</th>
              <th scope="col">Minutes</th>
            </tr>
          </thead>
          <tbody>
            {[...parSemaine].reverse().map((s, i) => (
              <tr key={s.lundi}>
                <th scope="row">
                  {ecrire(s.lundi, { day: 'numeric', month: 'short' })}
                  {i === 0 && <small> en cours</small>}
                </th>
                {s.seances === 0 && s.minutesActives === 0 && i > 0 ? (
                  <td colSpan={2}>Repos</td>
                ) : (
                  <>
                    <td>{s.seances}</td>
                    <td>{s.minutesActives}</td>
                  </>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

/* ───── Repères ───── */

/** Un ou deux nombres qui font plaisir. Ne pas passer un repère à zéro : l'omettre. */
export function Reperes({ reperes }: { reperes: readonly { valeur: number; libelle: string }[] }) {
  return (
    <dl className={styles.reperes}>
      {reperes.map((r) => (
        <div key={r.libelle}>
          <dd>{r.valeur}</dd>
          <dt>{r.libelle}</dt>
        </div>
      ))}
    </dl>
  );
}
