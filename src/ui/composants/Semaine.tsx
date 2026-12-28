import { Segments } from './Sol';
import styles from './Semaine.module.css';

/** « 2 séances sur 3 cette semaine ». Dépasser l'objectif est neutre, ne pas l'atteindre aussi. */
export function Semaine({ seances, objectif }: { seances: number; objectif: number }) {
  return (
    <div className={styles.semaine}>
      <p>
        <strong>
          {seances} {seances > 1 ? 'séances' : 'séance'}
        </strong>{' '}
        {seances >= objectif ? 'cette semaine : objectif atteint' : `sur ${objectif} cette semaine`}
      </p>
      <Segments faits={seances} total={Math.max(objectif, seances)} />
    </div>
  );
}
