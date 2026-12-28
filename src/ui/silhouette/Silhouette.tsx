import { useEffect, useMemo, useRef, useSyncExternalStore, type ReactNode, type Ref } from 'react';
import type { Animation, Pose, ProprietesSilhouette } from '../../contrats';
import { classes } from '../composants/classes';
import { cadrer, disposer, tracerDecor } from './dessin';
import { dureeTotale, imageParlante, poseA, posesCles } from './geometrie';
import { habiller, type Fleche } from './personnage';
import styles from './Silhouette.module.css';

const requete = () => window.matchMedia('(prefers-reduced-motion: reduce)');
function abonner(rappel: () => void) {
  const m = requete();
  m.addEventListener('change', rappel);
  return () => m.removeEventListener('change', rappel);
}
const useMouvementReduit = () => useSyncExternalStore(abonner, () => requete().matches, () => false);

const f = (v: number) => v.toFixed(1);

/** Le liseré clair détache le personnage de n'importe quel fond ; le chignon a le sien, car il est facultatif. */
function tracer(pose: Pose, { vue, objet }: Animation): { classe: string | undefined; d: string }[] {
  const pieces = habiller(pose, vue, objet);
  const lisere = pieces.filter((p) => !['trait', 'oeil', 'chignon'].includes(p.matiere)).map((p) => p.d).join('');
  const chignon = pieces.find((p) => p.matiere === 'chignon')?.d ?? '';
  return [
    { classe: classes(styles.lisere, styles.chignon), d: chignon },
    { classe: styles.lisere, d: lisere },
    ...pieces.map((p) => ({ classe: classes(styles.piece, styles[p.matiere]), d: p.d })),
  ];
}

/** Toujours les mêmes formes dans le même ordre : `redessiner` s'appuie dessus. */
const Corps = ({ pose, animation, ref }: { pose: Pose; animation: Animation; ref?: Ref<SVGGElement> | undefined }) => (
  <g ref={ref}>
    {tracer(pose, animation).map(({ classe, d }, i) => (
      <path key={i} className={classe} d={d} />
    ))}
  </g>
);

/** Met à jour un <Corps> sans repasser par React : 60 images par seconde pendant toute la séance. */
function redessiner(groupe: SVGGElement, pose: Pose, animation: Animation) {
  tracer(pose, animation).forEach(({ d }, i) => groupe.children[i]?.setAttribute('d', d));
}

const Fleches = ({ fleches }: { fleches: readonly Fleche[] }) =>
  fleches.map(({ tige, pointe }, i) => (
    <g key={i} className={styles.fleche}>
      <path d={tige + pointe} />
      <path d={tige} />
      <path d={pointe} />
    </g>
  ));

const Decor = ({ animation }: { animation: Animation }) =>
  animation.decor ? <path className={styles.decor} d={tracerDecor(animation.decor)} /> : null;

interface ProprietesCadre {
  vueBoite: string;
  libelle: string;
  contour?: boolean | undefined;
  children: ReactNode;
}
/** Remplit son parent, pieds sur le bord bas. */
const Cadre = ({ vueBoite, libelle, contour, children }: ProprietesCadre) => (
  <svg
    className={classes(styles.dessin, contour && styles.contour)}
    viewBox={vueBoite}
    preserveAspectRatio="xMidYMax meet"
    {...(libelle ? { role: 'img', 'aria-label': libelle } : { 'aria-hidden': true })}
  >
    {children}
  </svg>
);

interface ProprietesPlanche extends Pick<ProprietesSilhouette, 'animation' | 'libelle'> {
  miroir?: boolean | undefined;
  contour?: boolean | undefined;
}

/** Poses clés immobiles, côte à côte. Sert à <PosesCles> et au mouvement réduit. */
function Planche({ animation, miroir, contour, libelle }: ProprietesPlanche) {
  const poses = useMemo(() => posesCles(animation), [animation]);
  const { largeur, hauteur, cases, sols, fleches } = useMemo(() => disposer(animation, poses), [animation, poses]);
  return (
    <Cadre vueBoite={`0 0 ${f(largeur)} ${f(hauteur)}`} libelle={libelle} contour={contour}>
      {sols.map((y) => (
        <path key={y} className={styles.sol} d={`M0 ${f(y)}H${f(largeur)}`} />
      ))}
      {poses.map((pose, i) => {
        const { dx, dy, axe } = cases[i]!;
        return (
          <g
            key={i}
            data-pose={i + 1}
            transform={`translate(${f(dx)} ${f(dy)})${miroir ? ` translate(${f(axe)} 0) scale(-1 1)` : ''}`}
          >
            <Decor animation={animation} />
            <Corps pose={pose} animation={animation} />
            <Fleches fleches={fleches[i]!} />
          </g>
        );
      })}
    </Cadre>
  );
}

interface Proprietes extends ProprietesSilhouette {
  /** Joue le mouvement une seule fois, puis s'arrête sur la pose la plus parlante. */
  unSeulTour?: boolean;
  /** Arrête le mouvement où il en est, en gardant les couleurs (`enPause` passe au trait). */
  fige?: boolean;
}

/**
 * Démonstration animée d'un exercice. Remplit son parent et pose les pieds sur son bord bas.
 * `libelle` vide : dessin décoratif, ignoré des lecteurs d'écran.
 */
export function Silhouette(props: Proprietes) {
  return useMouvementReduit() ? (
    <Planche {...props} contour={props.enPause} />
  ) : (
    <Animee {...props} />
  );
}

function Animee({ animation, miroir, enPause, libelle, unSeulTour, fige }: Proprietes) {
  const groupe = useRef<SVGGElement>(null);
  const temps = useRef(0);

  useEffect(() => {
    temps.current = 0;
    if (groupe.current) redessiner(groupe.current, poseA(animation, 0), animation);
  }, [animation]);

  useEffect(() => {
    const g = groupe.current;
    if (!g || enPause || fige || animation.images.length < 2) return;
    const versParlante = animation.images.slice(0, imageParlante(animation)).reduce((s, i) => s + i.dureeMs, 0);
    const fin = unSeulTour ? dureeTotale(animation) + versParlante : Infinity;
    let avant: number | null = null;
    let demande = 0;
    const image = (maintenant: number) => {
      // Pas plus de 64 ms par image : après un passage en arrière-plan, on reprend sans saut.
      temps.current = Math.min(fin, temps.current + Math.min(64, maintenant - (avant ?? maintenant)));
      avant = maintenant;
      redessiner(g, poseA(animation, temps.current), animation);
      if (temps.current < fin) demande = requestAnimationFrame(image);
    };
    demande = requestAnimationFrame(image);
    return () => cancelAnimationFrame(demande);
  }, [animation, enPause, fige, unSeulTour]);

  return <Fixe animation={animation} pose={animation.images[0]!.pose} miroir={miroir} contour={enPause} libelle={libelle} ref={groupe} />;
}

interface ProprietesFixe extends ProprietesPlanche {
  pose: Pose;
  ref?: Ref<SVGGElement>;
}
/** Une pose, dans le cadre du mouvement entier : rien ne bouge autour quand elle s'anime. */
function Fixe({ animation, pose, miroir, contour, libelle, ref }: ProprietesFixe) {
  const { x, y, largeur, hauteur } = useMemo(() => cadrer(animation), [animation]);
  return (
    <Cadre vueBoite={`${f(x)} ${f(y)} ${f(largeur)} ${f(hauteur)}`} libelle={libelle} contour={contour}>
      <g transform={miroir ? `translate(${f(2 * x + largeur)} 0) scale(-1 1)` : undefined}>
        <Decor animation={animation} />
        <Corps pose={pose} animation={animation} ref={ref} />
      </g>
    </Cadre>
  );
}

/** Petite silhouette immobile, dans la pose la plus parlante. Décorative : le nom est écrit à côté. */
export function Vignette({ animation, miroir }: Pick<ProprietesSilhouette, 'animation' | 'miroir'>) {
  return <Fixe animation={animation} pose={animation.images[imageParlante(animation)]!.pose} miroir={miroir} libelle="" />;
}

export interface ProprietesPosesCles {
  animation: Animation;
  /** Nom de l'exercice, affiché au-dessus. Absent s'il est déjà écrit à côté. */
  nom?: string;
  /** Avant le nom : « Ensuite ». */
  intitule?: string;
  /** Exercice unilatéral : écrit le côté et retourne le dessin pour la gauche. */
  cote?: 'gauche' | 'droite' | null;
  /** Par défaut, vrai pour le côté gauche. */
  miroir?: boolean;
  enPause?: boolean;
}

/** Un exercice pose par pose, immobile et dans l'ordre : ce qu'il faut préparer pendant un repos. */
export function PosesCles({ animation, nom, intitule, cote, miroir = cote === 'gauche', enPause }: ProprietesPosesCles) {
  return (
    <figure className={styles.planche}>
      {nom && (
        <figcaption>
          {intitule && <span>{intitule} </span>}
          <b>{nom}</b>
          {cote && <span> côté {cote}</span>}
        </figcaption>
      )}
      <div>
        <Planche animation={animation} miroir={miroir} contour={enPause} libelle="" />
      </div>
    </figure>
  );
}
