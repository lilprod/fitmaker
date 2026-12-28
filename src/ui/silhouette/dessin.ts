/** Décor et cadrage. Le personnage se dessine dans `personnage.ts`. */
import type { Animation, Decor, Point, Pose } from '../../contrats';
import { dureeTotale, poseA } from './geometrie';
import { SOL } from './formes';
import { ENVERGURE } from './objet';
import { flecher, orteil, type Fleche } from './personnage';

const n = (v: number) => v.toFixed(1);

const EPAISSEUR_MUR = 5;
const ASSISE = 11;
const DOSSIER = 25;

export function tracerDecor(d: Decor): string {
  if (d.type === 'mur') {
    const x = d.cote === 'droite' ? d.x : d.x - EPAISSEUR_MUR;
    // Très haut : le cadre du dessin coupe le mur, il paraît continuer.
    return `M${n(x)} -300h${EPAISSEUR_MUR}V${SOL}h${-EPAISSEUR_MUR}Z`;
  }
  const g = d.x - ASSISE;
  const largeur = 2 * ASSISE;
  const pied = 2.6;
  const h = SOL - d.hauteur;
  const montant = d.dossier === 'gauche' ? g : g + largeur - pied;
  return (
    `M${n(g)} ${n(d.hauteur)}h${largeur}v3.4h${-largeur}Z` +
    `M${n(g)} ${n(d.hauteur)}h${pied}v${n(h)}h${-pied}Z` +
    `M${n(g + largeur - pied)} ${n(d.hauteur)}h${pied}v${n(h)}h${-pied}Z` +
    `M${n(montant)} ${n(d.hauteur - DOSSIER)}h${pied}v${DOSSIER}h${-pied}Z`
  );
}

export interface Cadre {
  x: number;
  y: number;
  largeur: number;
  hauteur: number;
}

function cadrerPoses(a: Animation, poses: readonly Pose[], fleches: readonly Fleche[] = []): Cadre {
  let [x0, x1, y0] = [Infinity, -Infinity, Infinity];
  const voir = (x: number, y: number, r: number) => {
    x0 = Math.min(x0, x - r);
    x1 = Math.max(x1, x + r);
    y0 = Math.min(y0, y - r);
  };
  const mainEtObjet = a.objet?.type === 'halteres' ? ENVERGURE / 2 + 2.6 : 6.4;
  for (const p of poses) {
    for (const [cle, point] of Object.entries(p) as [string, Point][]) {
      voir(point[0], point[1], /^main/.test(cle) ? mainEtObjet : /^coude/.test(cle) ? 6.4 : cle === 'tete' ? 9.6 : 8.6);
    }
    for (const c of ['G', 'D'] as const) {
      const o = orteil(p[`genou${c}`], p[`pied${c}`], a.vue, 0);
      voir(o[0], o[1], 4);
    }
  }
  for (const { points } of fleches) for (const [x, y] of points) voir(x, y, 4.5);
  if (a.decor?.type === 'chaise') {
    voir(a.decor.x - ASSISE, a.decor.hauteur - DOSSIER, 1);
    voir(a.decor.x + ASSISE, a.decor.hauteur - DOSSIER, 1);
  } else if (a.decor) {
    voir(a.decor.x + (a.decor.cote === 'droite' ? EPAISSEUR_MUR : -EPAISSEUR_MUR), SOL, 0.7);
  }
  return { x: x0, y: y0, largeur: x1 - x0, hauteur: SOL - y0 };
}

/** Plus petit cadre qui contient tout le mouvement et le décor, posé sur le sol. */
export function cadrer(a: Animation): Cadre {
  const total = dureeTotale(a);
  const PAS = 24;
  return cadrerPoses(
    a,
    a.images.length === 1 ? [a.images[0]!.pose] : Array.from({ length: PAS }, (_, i) => poseA(a, (total * i) / PAS)),
  );
}

export interface Planche {
  /** Coin haut gauche en (0, 0). */
  largeur: number;
  hauteur: number;
  /** Où décaler chaque pose, et l'axe autour duquel la retourner en miroir. */
  cases: readonly { dx: number; dy: number; axe: number }[];
  /** Sol des rangées qui ne reposent pas sur le bas du cadre. */
  sols: readonly number[];
  /** Mouvement qui mène de la pose précédente à chaque pose. */
  fleches: readonly (readonly Fleche[])[];
}

const ECART = 5;
const ENTRE_RANGEES = 9;
/** Largeur sur hauteur de la place offerte en général : sert à choisir une ou deux rangées. */
const PROPORTION = 2;

/** Range des poses côte à côte. Trop larges (au sol, par exemple), elles passent sur deux rangées. */
export function disposer(a: Animation, poses: readonly Pose[]): Planche {
  const fleches = poses.map((p, i) => (i === 0 ? [] : flecher(poses[i - 1]!, p, a.vue, poses[0], a.objet)));
  const cadres = poses.map((p, i) => cadrerPoses(a, [p], fleches[i]));
  const haut = Math.max(...cadres.map((c) => c.hauteur));
  const essai = (parRangee: number) => {
    const rangees: number[][] = [];
    cadres.forEach((_, i) => {
      if (i % parRangee === 0) rangees.push([]);
      rangees[rangees.length - 1]!.push(i);
    });
    const larg = (r: number[]) => r.reduce((s, i) => s + cadres[i]!.largeur, ECART * (r.length - 1));
    const largeur = Math.max(...rangees.map(larg));
    const hauteur = rangees.length * haut + (rangees.length - 1) * ENTRE_RANGEES;
    return { rangees, larg, largeur, hauteur, echelle: Math.min(PROPORTION / largeur, 1 / hauteur) };
  };
  const une = essai(poses.length);
  const deux = essai(Math.ceil(poses.length / 2));
  const choix = poses.length > 2 && deux.echelle > une.echelle * 1.15 ? deux : une;

  const cases: { dx: number; dy: number; axe: number }[] = [];
  const sols: number[] = [];
  choix.rangees.forEach((r, k) => {
    const sol = (k + 1) * haut + k * ENTRE_RANGEES;
    if (k < choix.rangees.length - 1) sols.push(sol);
    let x = (choix.largeur - choix.larg(r)) / 2;
    for (const i of r) {
      const c = cadres[i]!;
      cases[i] = { dx: x - c.x, dy: sol - SOL, axe: 2 * c.x + c.largeur };
      x += c.largeur + ECART;
    }
  });
  return { largeur: choix.largeur, hauteur: choix.hauteur, cases, sols, fleches };
}
