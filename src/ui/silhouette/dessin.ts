import type { Animation, Decor, Point, Pose } from '../../contrats';
import { angle, distance, melerPoints, poseA, dureeTotale, type Vue } from './geometrie';

/** Sol du repère. Rien ne se dessine dessous. */
export const SOL = 92;
const R = {
  tete: 6.2, buste: 7.2, bassin: 6.4, cuisse: 6.3, genou: 4.5, cheville: 2.7,
  epaule: 4.1, coude: 3.2, main: 2.6, talon: 2.5, orteil: 1.7,
  epauleFace: 4.6, hancheFace: 5.2,
} as const;
const JOUR = 1.5;
const PIED = 7;

const n = (v: number) => v.toFixed(1);
const xy = (p: Point) => `${n(p[0])} ${n(p[1])}`;
const poser = (p: Point, r: number): Point => [p[0], Math.min(p[1], SOL - r)];

/** Membre effilé : enveloppe de deux cercles, toujours tracée dans le sens horaire. */
function fuseau(a: Point, b: Point, r1: number, r2: number): string {
  const d = distance(a, b);
  if (d <= Math.abs(r1 - r2) + 0.01) {
    const [o, r] = r1 >= r2 ? [a, r1] : [b, r2];
    return `M${n(o[0] - r)} ${n(o[1])}a${r} ${r} 0 1 1 ${n(2 * r)} 0a${r} ${r} 0 1 1 ${n(-2 * r)} 0Z`;
  }
  const w = angle(a, b);
  const k = Math.acos((r1 - r2) / d);
  const pt = (o: Point, r: number, x: number) => xy([o[0] + r * Math.cos(x), o[1] + r * Math.sin(x)]);
  const grand = (x: number) => (x > Math.PI ? 1 : 0);
  return (
    `M${pt(a, r1, w + k)}A${r1} ${r1} 0 ${grand(2 * Math.PI - 2 * k)} 1 ${pt(a, r1, w - k)}` +
    `L${pt(b, r2, w - k)}A${r2} ${r2} 0 ${grand(2 * k)} 1 ${pt(b, r2, w + k)}Z`
  );
}

/** Bout du pied, déduit de la cheville : le contrat ne le donne pas. */
function orteil(genou: Point, cheville: Point, vue: Vue, dehors: number): Point {
  if (vue === 'face') return [cheville[0] + dehors * 2.4, Math.min(cheville[1] + 1.4, SOL - R.orteil)];
  const w = angle(genou, cheville);
  const auSol = cheville[1] > 86;
  if (Math.abs(Math.cos(w)) > 0.8) {
    // Tibia couché : pied allongé dans son prolongement, ou dressé sur les orteils (planche).
    return cheville[1] > 87.5
      ? [cheville[0] + PIED * Math.cos(w), Math.min(cheville[1] + PIED * Math.sin(w) * 0.4, SOL - R.orteil)]
      : [cheville[0] + PIED * 0.25, Math.min(cheville[1] + PIED * 0.75, SOL - R.orteil)];
  }
  const v = auSol ? 0 : w - Math.PI / 2;
  return [cheville[0] + PIED * Math.cos(v), Math.min(cheville[1] + PIED * Math.sin(v), SOL - R.orteil)];
}

function jambe(p: Pose, c: 'G' | 'D', vue: Vue): string {
  const hanche = poser(p[`hanche${c}`], R.bassin);
  const genou = poser(p[`genou${c}`], R.genou);
  const pied = poser(p[`pied${c}`], R.talon);
  const dehors = p[`hanche${c}`][0] >= p.bassin[0] ? 1 : -1;
  const r = vue === 'face' ? R.hancheFace : R.cuisse;
  return (
    fuseau(hanche, genou, r, R.genou) +
    fuseau(genou, pied, R.genou, R.cheville) +
    fuseau(pied, orteil(genou, pied, vue, dehors), R.talon, R.orteil)
  );
}

const bras = (p: Pose, c: 'G' | 'D') =>
  fuseau(poser(p[`epaule${c}`], R.epaule), poser(p[`coude${c}`], R.coude), R.epaule, R.coude) +
  fuseau(poser(p[`coude${c}`], R.coude), poser(p[`main${c}`], R.main), R.coude, R.main);

function buste(p: Pose, vue: Vue): string {
  if (vue === 'face') {
    const [eg, ed] = [p.epauleG, p.epauleD];
    const [hg, hd] = [poser(p.hancheG, R.hancheFace), poser(p.hancheD, R.hancheFace)];
    const coins = [eg, ed, hd, hg];
    const aire = coins.reduce((s, a, i) => {
      const b = coins[(i + 1) % 4]!;
      return s + a[0] * b[1] - b[0] * a[1];
    }, 0);
    // Même sens que les fuseaux, sinon les formes se soustraient au lieu de s'ajouter.
    if (aire < 0) coins.reverse();
    return (
      `M${coins.map(xy).join('L')}Z` +
      fuseau(eg, ed, R.epauleFace, R.epauleFace) +
      fuseau(eg, hg, R.epauleFace, R.hancheFace) +
      fuseau(ed, hd, R.epauleFace, R.hancheFace) +
      fuseau(hg, hd, R.hancheFace, R.hancheFace)
    );
  }
  const bassin = poser(p.bassin, R.bassin);
  // Le buste commence assez bas pour laisser un jour sous la tête, quelles que soient les proportions.
  const manque = R.tete + R.buste + JOUR - distance(p.tete, p.cou);
  const long = distance(p.cou, p.bassin) || 1;
  const debut = Math.min(0.4, Math.max(0.12, manque / long));
  const haut = poser(melerPoints(p.cou, p.bassin, debut), R.buste);
  if (!p.dos) return fuseau(haut, bassin, R.buste, R.bassin);
  const dos = poser(p.dos, R.buste);
  const appui: Point = [2 * dos[0] - (haut[0] + bassin[0]) / 2, 2 * dos[1] - (haut[1] + bassin[1]) / 2];
  const sur = (t: number) => melerPoints(melerPoints(haut, appui, t), melerPoints(appui, bassin, t), t);
  const rayon = (t: number) => R.buste + (R.bassin - R.buste) * t;
  const PAS = 8;
  return Array.from({ length: PAS }, (_, i) =>
    fuseau(sur(i / PAS), sur((i + 1) / PAS), rayon(i / PAS), rayon((i + 1) / PAS)),
  ).join('');
}

/**
 * De face, un bras levé prolonge l'épaule : on referme le jour qui le détacherait du buste.
 * Il s'ouvre peu à peu quand le bras redescend, sans à-coup.
 */
function raccord(p: Pose, c: 'G' | 'D'): string {
  const [e, coude] = [p[`epaule${c}`], p[`coude${c}`]];
  const leve = Math.min(1, Math.max(0, (e[1] - coude[1]) / 5));
  if (leve === 0) return '';
  const r = (R.epaule + 0.9) * leve;
  const dedans = Math.sign(p.cou[0] - e[0]);
  return fuseau(e, [e[0] + dedans * 3, e[1] + 2], r, r);
}

export interface Trace {
  /** Membres du second plan (profil seulement). */
  loin: string;
  corps: string;
  bras: string;
  raccord: string;
  tete: Point;
}

/** De profil, le côté droit est au premier plan (contrat). De face, les deux côtés se valent. */
export function tracer(p: Pose, vue: Vue): Trace {
  const tete = poser(p.tete, R.tete);
  return vue === 'face'
    ? { loin: '', corps: jambe(p, 'G', vue) + jambe(p, 'D', vue) + buste(p, vue), bras: bras(p, 'G') + bras(p, 'D'), raccord: raccord(p, 'G') + raccord(p, 'D'), tete }
    : { loin: jambe(p, 'G', vue) + bras(p, 'G'), corps: jambe(p, 'D', vue) + buste(p, vue), bras: bras(p, 'D'), raccord: '', tete };
}
export const RAYON_TETE = R.tete;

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

function cadrerPoses(a: Animation, poses: readonly Pose[]): Cadre {
  let [x0, x1, y0] = [Infinity, -Infinity, Infinity];
  const voir = (x: number, y: number, r: number) => {
    x0 = Math.min(x0, x - r);
    x1 = Math.max(x1, x + r);
    y0 = Math.min(y0, y - r);
  };
  for (const p of poses) {
    for (const [cle, point] of Object.entries(p) as [string, Point][]) {
      voir(point[0], point[1], /^(main|coude)/.test(cle) ? 4 : 7.6);
    }
    for (const c of ['G', 'D'] as const) {
      const o = orteil(p[`genou${c}`], p[`pied${c}`], a.vue, 0);
      voir(o[0], o[1], 2.6);
    }
  }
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
}

const ECART = 5;
const ENTRE_RANGEES = 9;
/** Largeur sur hauteur de la place offerte en général : sert à choisir une ou deux rangées. */
const PROPORTION = 2;

/** Range des poses côte à côte. Trop larges (au sol, par exemple), elles passent sur deux rangées. */
export function disposer(a: Animation, poses: readonly Pose[]): Planche {
  const cadres = poses.map((p) => cadrerPoses(a, [p]));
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
  return { largeur: choix.largeur, hauteur: choix.hauteur, cases, sols };
}
