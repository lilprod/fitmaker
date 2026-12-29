import styles from './lecteur.module.css';

/**
 * Voile transparent d'un court instant, après un bouton qui change ce qu'il y a sous le doigt : le
 * second appui d'un double appui n'y relance rien. Il se retire seul (CSS) et laisse le clavier libre.
 */
export const Retenue = () => <div className={styles.retenue} data-retenue aria-hidden="true" />;
