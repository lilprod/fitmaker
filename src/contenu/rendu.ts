/**
 * Rendu SVG simple, réservé à la planche de contrôle. L'application utilise le composant
 * Silhouette ; seules les conventions de `Pose` sont communes.
 */
import type { Animation, Point, Pose } from '../contrats';
import { polaire } from './squelette';

type Cote = 'G' | 'D';
interface Trait {
  points: readonly Point[];
  epaisseur: number;
  classe: 'devant' | 'derriere' | 'fond';
}

const angle = (a: Point, b: Point) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
const longueur = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** `piedG` et `piedD` désignent la cheville : le pied s'en déduit. */
function orteil(pose: Pose, cote: Cote, vue: Animation['vue']): Point {
  const cheville = pose[`pied${cote}`];
  if (vue === 'face') return [cheville[0] + (cote === 'G' ? -3.5 : 3.5), cheville[1] + 0.5];
  const tibia = angle(pose[`genou${cote}`], cheville);
  const couche = Math.abs(Math.cos((tibia * Math.PI) / 180)) > 0.8;
  if (cheville[1] >= 86) return polaire(cheville, couche ? tibia : 0, 6);
  return polaire(cheville, tibia - 90, 6);
}

function traits(pose: Pose, vue: Animation['vue']): readonly Trait[] {
  const jambe = (c: Cote, classe: Trait['classe']): Trait[] => [
    { points: [pose[`hanche${c}`], pose[`genou${c}`]], epaisseur: 7.5, classe },
    { points: [pose[`genou${c}`], pose[`pied${c}`]], epaisseur: 5.2, classe },
    { points: [pose[`pied${c}`], orteil(pose, c, vue)], epaisseur: 3.6, classe },
  ];
  const bras = (c: Cote, classe: Trait['classe']): Trait[] => {
    const points = [pose[`epaule${c}`], pose[`coude${c}`], pose[`main${c}`]];
    return [
      { points, epaisseur: 6.8, classe: 'fond' },
      { points, epaisseur: 5, classe },
    ];
  };
  const loin = vue === 'profil' ? 'derriere' : 'devant';
  const tronc: Trait[] = [
    { points: [pose.cou, ...(pose.dos ? [pose.dos] : []), pose.bassin], epaisseur: 11.5, classe: 'devant' },
  ];
  if (vue === 'face') {
    tronc.push(
      { points: [pose.epauleG, pose.epauleD], epaisseur: 6, classe: 'devant' },
      { points: [pose.hancheG, pose.hancheD], epaisseur: 6, classe: 'devant' },
    );
  }
  const jambes = [...jambe('G', loin), ...jambe('D', 'devant')];
  // De face, les deux bras passent devant le tronc : sinon une main sur le ventre disparaît.
  return vue === 'face'
    ? [...jambes, ...tronc, ...bras('G', loin), ...bras('D', 'devant')]
    : [...bras('G', loin), ...jambes, ...tronc, ...bras('D', 'devant')];
}

const n = (v: number) => v.toFixed(1);
const chemin = (points: readonly Point[]) => 'M' + points.map(([x, y]) => `${n(x)} ${n(y)}`).join('L');

/** Interpole en faisant tourner les segments, pour qu'ils gardent leur longueur. */
function interpoler(p: Pose, q: Pose, t: number): Pose {
  const melanger = (a: number, b: number) => a + (b - a) * t;
  const bassin: Point = [melanger(p.bassin[0], q.bassin[0]), melanger(p.bassin[1], q.bassin[1])];
  const r = { bassin } as Record<keyof Pose, Point>;
  const chaines = [
    ['bassin', 'cou', 'tete'],
    ['cou', 'epauleG', 'coudeG', 'mainG'],
    ['cou', 'epauleD', 'coudeD', 'mainD'],
    ['bassin', 'hancheG', 'genouG', 'piedG'],
    ['bassin', 'hancheD', 'genouD', 'piedD'],
  ] as const;
  for (const chaine of chaines) {
    for (let i = 1; i < chaine.length; i++) {
      const parent = chaine[i - 1]!;
      const enfant = chaine[i]!;
      const depart = angle(p[parent]!, p[enfant]!);
      const ecart = ((((angle(q[parent]!, q[enfant]!) - depart) % 360) + 540) % 360) - 180;
      r[enfant] = polaire(
        r[parent],
        depart + ecart * t,
        melanger(longueur(p[parent]!, p[enfant]!), longueur(q[parent]!, q[enfant]!)),
      );
    }
  }
  return r as Pose;
}

const SOL = '<line class="sol" x1="-8" y1="93" x2="108" y2="93"/>';
const CADRE = 'viewBox="-8 -5 116 101"';

/** Une pose immobile. */
export function svgPose(pose: Pose, vue: Animation['vue'], libelle: string): string {
  const corps = traits(pose, vue)
    .map((t) => `<path class="${t.classe}" stroke-width="${t.epaisseur}" d="${chemin(t.points)}"/>`)
    .join('');
  return `<svg ${CADRE} role="img" aria-label="${libelle}">${SOL}${corps}<circle class="tete" cx="${n(pose.tete[0])}" cy="${n(pose.tete[1])}" r="6.2"/></svg>`;
}

/** L'animation en boucle, en SVG seul (aucun script). */
export function svgAnime({ images, vue }: Animation, libelle: string): string {
  const PAS = 8;
  const total = images.reduce((s, i) => s + i.dureeMs, 0);
  const temps: number[] = [];
  const poses: Pose[] = [];
  let ecoule = 0;
  images.forEach((depart, i) => {
    const arrivee = images[(i + 1) % images.length]!;
    for (let k = 0; k < PAS; k++) {
      temps.push((ecoule + (depart.dureeMs * k) / PAS) / total);
      poses.push(interpoler(depart.pose, arrivee.pose, k / PAS));
    }
    ecoule += depart.dureeMs;
  });
  temps.push(1);
  poses.push(images[0]!.pose);

  const animer = (attribut: string, valeurs: readonly string[]) =>
    `<animate attributeName="${attribut}" dur="${total}ms" repeatCount="indefinite" keyTimes="${temps.map((t) => t.toFixed(4)).join(';')}" values="${valeurs.join(';')}"/>`;
  const suites = poses.map((p) => traits(p, vue));
  const corps = suites[0]!
    .map((t, i) => {
      const valeurs = suites.map((s) => chemin(s[i]!.points));
      return `<path class="${t.classe}" stroke-width="${t.epaisseur}" d="${valeurs[0]}">${animer('d', valeurs)}</path>`;
    })
    .join('');
  const tete = `<circle class="tete" r="6.2" cx="${n(poses[0]!.tete[0])}" cy="${n(poses[0]!.tete[1])}">${animer('cx', poses.map((p) => n(p.tete[0])))}${animer('cy', poses.map((p) => n(p.tete[1])))}</circle>`;
  return `<svg ${CADRE} role="img" aria-label="${libelle}, animation">${SOL}${corps}${tete}</svg>`;
}
