/**
 * Habille une `Pose` : un personnage en tee-shirt, short et baskets, du plus lointain au plus proche.
 * Unités du repère 100 × 100. Chaque pièce est un seul tracé : son contour ne montre pas les raccords.
 */
import type { Point, Pose } from '../../contrats';
import { angle, distance, interpoler, melerPoints, type Vue } from './geometrie';

/** Sol du repère. Rien ne se dessine dessous. */
export const SOL = 92;
export const RAYON_TETE = 6.2;
const R = { buste: 6.8, bassin: 6.3, genou: 4, cheville: 2.7, epaule: 3.9, coude: 3, main: 2.3, orteil: 1.7 } as const;
const PIED = 7;

/** Rôle d'une pièce : sa couleur vient de la feuille de style. */
export type Matiere =
  | 'peau' | 'peauLoin' | 'haut' | 'hautLoin' | 'couture' | 'bas' | 'basLoin'
  | 'chaussure' | 'chaussureLoin' | 'semelle' | 'cheveux' | 'chignon' | 'trait' | 'oeil';
export interface Piece {
  matiere: Matiere;
  d: string;
}

const n = (v: number) => v.toFixed(1);
const xy = (p: Point) => `${n(p[0])} ${n(p[1])}`;
const poser = (p: Point, r: number): Point => [p[0], Math.min(p[1], SOL - r)];
const unite = (a: Point, b: Point): Point => {
  const d = distance(a, b) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
/** Côté « devant » d'un segment qui descend, quand la personne regarde à droite. */
const devant = (d: Point): Point => [d[1], -d[0]];
const placer = (o: Point, x: number, u: Point, y: number, v: Point): Point => [
  o[0] + x * u[0] + y * v[0],
  o[1] + x * u[1] + y * v[1],
];

/** Même sens pour toutes les formes, sinon elles se soustraient au lieu de s'ajouter. */
function orienter(points: Point[]): Point[] {
  const aire = points.reduce((s, a, i) => {
    const b = points[(i + 1) % points.length]!;
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
  return aire < 0 ? points.reverse() : points;
}

/** Courbe fermée passant par tous les points. */
function souple(bruts: Point[], tension = 6): string {
  const p = orienter(bruts);
  const N = p.length;
  let d = `M${xy(p[0]!)}`;
  for (let i = 0; i < N; i++) {
    const [a, b, c, e] = [p[(i + N - 1) % N]!, p[i]!, p[(i + 1) % N]!, p[(i + 2) % N]!];
    d += `C${xy([b[0] + (c[0] - a[0]) / tension, b[1] + (c[1] - a[1]) / tension])} ${xy([c[0] - (e[0] - b[0]) / tension, c[1] - (e[1] - b[1]) / tension])} ${xy(c)}`;
  }
  return `${d}Z`;
}

const disque = (o: Point, r: number) => `M${n(o[0] - r)} ${n(o[1])}a${r} ${r} 0 1 1 ${n(2 * r)} 0a${r} ${r} 0 1 1 ${n(-2 * r)} 0Z`;

/** Enveloppe de deux cercles. */
function fuseau(a: Point, b: Point, r1: number, r2: number): string {
  const d = distance(a, b);
  if (d <= Math.abs(r1 - r2) + 0.01) return r1 >= r2 ? disque(a, r1) : disque(b, r2);
  const w = angle(a, b);
  const k = Math.acos((r1 - r2) / d);
  const pt = (o: Point, r: number, x: number) => xy([o[0] + r * Math.cos(x), o[1] + r * Math.sin(x)]);
  const grand = (x: number) => (x > Math.PI ? 1 : 0);
  return (
    `M${pt(a, r1, w + k)}A${r1} ${r1} 0 ${grand(2 * Math.PI - 2 * k)} 1 ${pt(a, r1, w - k)}` +
    `L${pt(b, r2, w - k)}A${r2} ${r2} 0 ${grand(2 * k)} 1 ${pt(b, r2, w + k)}Z`
  );
}

/** [position le long de l'axe, épaisseur devant, épaisseur derrière] */
type Galbe = readonly (readonly [number, number, number])[];

/** Forme anatomique le long d'un axe droit ou courbe. */
function galber(sur: (t: number) => Point, galbe: Galbe, sens = 1): string {
  const cote = (t: number, e: number): Point => {
    const v = devant(unite(sur(t - 0.02), sur(t + 0.02)));
    const o = sur(t);
    return [o[0] + v[0] * e * sens, o[1] + v[1] * e * sens];
  };
  return souple([...galbe.map(([t, a]) => cote(t, a)), ...[...galbe].reverse().map(([t, , b]) => cote(t, -b))]);
}
const droite = (a: Point, b: Point) => (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

/* ───── Jambes ───── */

/** Bout du pied, déduit de la cheville : le contrat ne le donne pas. */
export function orteil(genou: Point, cheville: Point, vue: Vue, dehors: number): Point {
  if (vue === 'face') return [cheville[0] + dehors * 2.4, Math.min(cheville[1] + 1.4, SOL - R.orteil)];
  const w = angle(genou, cheville);
  const auSol = cheville[1] > 86;
  if (Math.abs(Math.cos(w)) > 0.8) {
    // Tibia couché : pied allongé dans son prolongement ; sinon orteils vers le plafond sur le dos,
    // vers le sol à plat ventre ou à genoux.
    const surLeDos = Math.cos(w) > 0;
    return cheville[1] > 87.5
      ? [cheville[0] + PIED * Math.cos(w), Math.min(cheville[1] + PIED * Math.sin(w) * 0.4, SOL - R.orteil)]
      : [cheville[0] + PIED * 0.25, surLeDos ? cheville[1] - PIED * 0.95 : Math.min(cheville[1] + PIED * 0.75, SOL - R.orteil)];
  }
  const v = auSol ? 0 : w - Math.PI / 2;
  return [cheville[0] + PIED * Math.cos(v), Math.min(cheville[1] + PIED * Math.sin(v), SOL - R.orteil)];
}

const CUISSE: Galbe = [[0, 6, 6], [0.35, 5.9, 5.4], [0.75, 4.6, 4.2], [1, 3.4, 3.2]];
const MOLLET: Galbe = [[0, 3, 2.9], [0.24, 3.5, 4.5], [0.45, 2.9, 4.3], [0.75, 2.4, 2.8], [1, 2.1, 2.2]];
const CUISSE_FACE: Galbe = [[0, 4.8, 4.8], [0.4, 4.9, 4.7], [0.8, 3.8, 3.7], [1, 2.9, 2.9]];
const MOLLET_FACE: Galbe = [[0, 2.8, 2.8], [0.3, 3.8, 3.5], [0.6, 3, 2.8], [1, 2, 2]];
const SHORT: Galbe = [[0, 6.6, 6.7], [0.28, 6.6, 6.2], [0.52, 6.1, 5.7]];
const SHORT_FACE: Galbe = [[0, 5.2, 5.2], [0.3, 5.6, 5.4], [0.62, 5.3, 5.2]];

function basket(genou: Point, cheville: Point, vue: Vue, dehors: number): { tige: string; semelle: string } {
  if (vue === 'face') {
    const [x, y] = cheville;
    const p = (a: number, b: number): Point => [x + dehors * a, Math.min(y + b, SOL)];
    const bas = SOL - y < 6 ? SOL - y : 4.4;
    return {
      tige: souple([p(-2.4, -1.6), p(2.2, -1.6), p(4.2, bas - 1.8), p(4.2, bas), p(-2.6, bas), p(-2.7, bas - 1.8)]),
      semelle: souple([p(-2.7, bas - 1.1), p(4.4, bas - 1.1), p(4.4, bas), p(-2.7, bas)], 12),
    };
  }
  const bout = orteil(genou, cheville, vue, dehors);
  const v = unite(cheville, bout);
  const tibia = unite(genou, cheville);
  // Le dessus du pied est du côté du tibia ; pied pointé, c'est le devant de la jambe.
  const cote = v[1] * tibia[0] - v[0] * tibia[1];
  const avant = devant(tibia);
  const s = Math.abs(cote) > 0.35 ? -Math.sign(cote) : Math.sign(v[1] * avant[0] - v[0] * avant[1]) || 1;
  const h: Point = [v[1] * s, -v[0] * s];
  const p = (a: number, b: number): Point => {
    const q = placer(cheville, a, v, b, h);
    return [q[0], Math.min(q[1], SOL)];
  };
  return {
    tige: souple([p(-2.5, 2), p(2.4, 2.2), p(4.6, 0.6), p(7.6, -0.4), p(8.4, -2.4), p(3, -2.7), p(-2.8, -2.7), p(-3.2, -0.6)]),
    semelle: souple([p(-3.1, -1.5), p(3, -1.6), p(8.5, -1.5), p(8.2, -2.8), p(3, -2.8), p(-2.9, -2.8)], 12),
  };
}

function jambe(p: Pose, c: 'G' | 'D', vue: Vue, loin: boolean): Piece[] {
  const face = vue === 'face';
  const hanche = poser(p[`hanche${c}`], R.bassin);
  const genou = poser(p[`genou${c}`], R.genou);
  const pied = poser(p[`pied${c}`], R.cheville);
  const dehors = p[`hanche${c}`][0] >= p.bassin[0] ? 1 : -1;
  const sens = face ? dehors : 1;
  const { tige, semelle } = basket(genou, pied, vue, dehors);
  const cuisse = droite(hanche, genou);
  // Vue de bout (genou vers l'observateur), la cuisse se réduit à une boule.
  const courte = distance(hanche, genou) < 6;
  // Le bassin fait partie du short, sans couture. De face, il va jusqu'au milieu.
  const bassin = face ? fuseau(hanche, poser(p.bassin, 5), 5, 5) : loin ? '' : disque(poser(p.bassin, R.bassin), 6.4);
  return [
    {
      matiere: loin ? 'peauLoin' : 'peau',
      d:
        (courte ? fuseau(hanche, genou, 5, 4) : galber(cuisse, face ? CUISSE_FACE : CUISSE, sens)) +
        disque(genou, face ? 3.6 : 4) +
        galber(droite(genou, pied), face ? MOLLET_FACE : MOLLET, sens),
    },
    { matiere: loin ? 'chaussureLoin' : 'chaussure', d: tige },
    { matiere: 'semelle', d: semelle },
    {
      matiere: loin ? 'basLoin' : 'bas',
      d: bassin + disque(hanche, face ? 5.2 : 6.5) + (courte ? '' : galber(cuisse, face ? SHORT_FACE : SHORT, sens)),
    },
  ];
}

/* ───── Bras ───── */

const HUMERUS: Galbe = [[0, 3.4, 3.5], [0.4, 3.5, 3.3], [0.8, 2.8, 2.8], [1, 2.2, 2.2]];
const AVANT_BRAS: Galbe = [[0, 2.1, 2.1], [0.28, 2.9, 2.8], [0.65, 2.3, 2.2], [1, 1.7, 1.7]];
const MANCHE: Galbe = [[0, 4, 4.1], [0.3, 4.3, 4.2], [0.58, 4.1, 4]];

function main(coude: Point, m: Point, vue: Vue, sens: number): string {
  let v = unite(coude, m);
  // Main posée au sol sous l'épaule : à plat, doigts vers l'avant.
  if (vue === 'profil' && m[1] > 87 && v[1] > 0.6) v = [1, 0];
  const w = devant(v);
  const o = placer(m, 0.6, v, 0, w);
  const q = (a: number, b: number) => poser(placer(o, a, v, b * sens, w), 0.2);
  return (
    souple([q(-1.6, 1.6), q(0.8, 2.1), q(3.6, 1.6), q(4.4, 0.1), q(3.4, -1.5), q(0.6, -2), q(-1.6, -1.6)]) +
    fuseau(q(-0.2, 1.1), q(1.9, 2.2), 1, 0.7)
  );
}

function bras(p: Pose, c: 'G' | 'D', vue: Vue, loin: boolean): Piece[] {
  const epaule = poser(p[`epaule${c}`], R.epaule);
  const coude = poser(p[`coude${c}`], R.coude);
  const m = poser(p[`main${c}`], R.main);
  const sens = vue === 'face' && p[`epaule${c}`][0] < p.cou[0] ? -1 : 1;
  const court = distance(epaule, coude) < 5;
  const haut = droite(epaule, coude);
  return [
    {
      matiere: loin ? 'peauLoin' : 'peau',
      d:
        (court ? fuseau(epaule, coude, 3.4, 2.8) : galber(haut, HUMERUS, sens)) +
        disque(coude, 2.9) +
        (distance(coude, m) < 4 ? fuseau(coude, m, 2.7, 2) : galber(droite(coude, m), AVANT_BRAS, sens)) +
        main(coude, m, vue, -sens),
    },
    { matiere: loin ? 'hautLoin' : 'haut', d: disque(epaule, 4) + (court ? '' : galber(haut, MANCHE, sens)) },
  ];
}

/* ───── Buste ───── */

function busteProfil(p: Pose): Piece {
  const bassin = poser(p.bassin, R.bassin);
  const cou = poser(p.cou, R.buste - 1.5);
  const milieu = melerPoints(cou, bassin, 0.5);
  const dos = p.dos ? poser(p.dos, R.buste) : milieu;
  const appui: Point = [2 * dos[0] - milieu[0], 2 * dos[1] - milieu[1]];
  const sur = (t: number) => melerPoints(melerPoints(cou, appui, t), melerPoints(appui, bassin, t), t);
  return {
    matiere: 'haut',
    d: galber(sur, [[0.02, 2.9, 3.2], [0.12, 5, 5.2], [0.32, 6.9, 5.9], [0.55, 6, 5.1], [0.78, 5.9, 5.1], [0.95, 6.6, 6.6]]),
  };
}

function busteFace(p: Pose): Piece {
  const u = unite(p.bassin, p.cou);
  const s: Point = [-u[1], u[0]];
  const contour = (e: Point, h: Point, sens: number): Point[] => {
    const a = (t: number, dehors: number): Point => placer(melerPoints(e, h, t), dehors * sens, s, 0, u);
    return [placer(p.cou, 2.7 * sens, s, 1.4, u), placer(e, 0.6 * sens, s, 3.7, u), a(0.06, 3.3), a(0.3, 2.7), a(0.62, 1.8), a(0.95, 4.2)];
  };
  // `s` va vers la droite de l'écran : l'épaule D.
  const d = contour(p.epauleD, p.hancheD, 1);
  const g = contour(p.epauleG, p.hancheG, -1);
  return { matiere: 'haut', d: souple([...d, ...g.reverse()]) };
}

/* ───── Tête ───── */

function tete(p: Pose, vue: Vue): Piece[] {
  const cou = vue === 'face' ? p.cou : poser(p.cou, R.buste - 1.5);
  const brut = poser(p.tete, RAYON_TETE);
  const u = unite(cou, brut);
  const o = poser(placer(brut, -1.7, u, 0, u), RAYON_TETE);
  const f: Point = [-u[1], u[0]];
  /** (vers l'avant du visage ou la droite de l'écran, vers le haut du crâne) */
  const q = (x: number, y: number): Point => placer(o, x, f, y, u);
  const l = (...pts: [number, number][]) => `M${pts.map(([x, y]) => xy(q(x, y))).join('L')}`;
  const courbe = (a: [number, number], b: [number, number], c: [number, number]) => `M${xy(q(...a))}Q${xy(q(...b))} ${xy(q(...c))}`;
  if (vue === 'face') {
    const deux = (pts: [number, number][]) => [...pts, ...[...pts].reverse().map(([x, y]): [number, number] => [-x, y])].map(([x, y]) => q(x, y));
    return [
      { matiere: 'peau', d: fuseau(cou, q(0, -4), 2.6, 2.3) },
      { matiere: 'chignon', d: disque(q(0, 7), 2.8) },
      { matiere: 'peau', d: disque(q(-4.9, -0.3), 1.2) + disque(q(4.9, -0.3), 1.2) + souple(deux([[1.4, 6.3], [4.2, 4.2], [4.9, 0.6], [4.1, -3.2], [1.5, -6]])) },
      { matiere: 'cheveux', d: souple(deux([[1.4, 6.9], [4.6, 5], [5.3, 1.4], [4.5, 1.6], [3.6, 3.2], [1.2, 3.9]])) },
      { matiere: 'oeil', d: disque(q(-2, 0.1), 0.65) + disque(q(2, 0.1), 0.65) },
      { matiere: 'trait', d: courbe([-3.1, 1.6], [-2, 2.2], [-1, 1.7]) + courbe([3.1, 1.6], [2, 2.2], [1, 1.7]) + l([0, -0.2], [0.5, -1.7], [-0.3, -1.8]) + courbe([-1.6, -3.2], [0, -4.3], [1.6, -3.2]) },
    ];
  }
  return [
    { matiere: 'peau', d: fuseau(cou, q(-0.9, -3.4), 2.8, 2.4) },
    { matiere: 'chignon', d: disque(q(-5.4, 4.4), 2.7) },
    {
      matiere: 'peau',
      d: souple([q(4.4, 3.6), q(4.6, 1.3), q(5.2, 0.2), q(6.2, -1.5), q(5, -2.1), q(5.2, -3.1), q(4.7, -3.9), q(4.4, -5.4), q(2.6, -6), q(-0.6, -4), q(-3.6, -3.4), q(-4.9, 0.5), q(-3.6, 4.6), q(0.6, 6.2)], 7),
    },
    {
      matiere: 'cheveux',
      d: souple([q(4.9, 3.6), q(3.2, 6), q(-0.4, 6.9), q(-4.2, 5.3), q(-5.7, 1.4), q(-4.6, -2.9), q(-2.6, -3), q(-1.9, -0.2), q(-0.4, 0.6), q(0.4, 2.4), q(2.8, 3)], 7),
    },
    { matiere: 'peau', d: souple([q(-1.8, 0.7), q(-0.5, 0.8), q(-0.4, -0.6), q(-1.2, -1.8), q(-1.9, -0.8)]) },
    { matiere: 'oeil', d: disque(q(3.4, 0.3), 0.65) },
    { matiere: 'trait', d: courbe([2.4, 1.7], [3.4, 2.3], [4.4, 1.7]) + courbe([4.8, -3.2], [3.9, -3.5], [3.1, -3]) },
  ];
}

/** Toujours les mêmes pièces dans le même ordre pour une vue donnée : l'animation s'appuie dessus. */
export function habiller(p: Pose, vue: Vue): Piece[] {
  if (vue === 'face') {
    // Le haut du tee-shirt recouvre les coutures : l'épaule reste d'un seul tenant, avec un pli sous l'aisselle.
    const [versD, monte] = [unite(p.epauleG, p.epauleD), unite(p.bassin, p.cou)];
    const aisselle = (e: Point, h: Point, dehors: number) => placer(melerPoints(e, h, 0.22), dehors, versD, 0, monte);
    const couture = `M${orienter([
      placer(p.epauleG, -0.6, versD, 3.3, monte), placer(p.epauleD, 0.6, versD, 3.3, monte),
      aisselle(p.epauleD, p.hancheD, 0.6), aisselle(p.epauleG, p.hancheG, -0.6),
    ]).map(xy).join('L')}Z`;
    const [t0, ...visage] = tete(p, vue);
    const [g, d] = [jambe(p, 'G', vue, false), jambe(p, 'D', vue, false)];
    const [shortG, shortD] = [g.pop(), d.pop()]; // un seul short, sans couture au milieu
    return [
      ...g, ...d, { matiere: 'bas', d: shortG!.d + shortD!.d }, t0!, busteFace(p), ...visage,
      ...bras(p, 'G', vue, false), ...bras(p, 'D', vue, false), { matiere: 'couture', d: couture },
    ];
  }
  const [t0, ...visage] = tete(p, vue);
  return [
    ...bras(p, 'G', vue, true), ...jambe(p, 'G', vue, true), t0!,
    ...jambe(p, 'D', vue, false), busteProfil(p), ...visage, ...bras(p, 'D', vue, false),
  ];
}

/* ───── Flèches ───── */

const SUIVIS = [
  // [articulation, écart au corps, articulation qui la rend superflue]
  ['tete', 10], ['bassin', 10], ['mainD', 5.5], ['mainG', 5.5], ['piedD', 7], ['piedG', 7],
] as const;
/** Sous cette amplitude, le mouvement se lit mal en flèche. */
const AMPLITUDE = 6;

export interface Fleche {
  tige: string;
  pointe: string;
  /** Pour agrandir le cadre. */
  points: Point[];
}

function pointer(pts: Point[]): Fleche {
  const bout = pts[pts.length - 1]!;
  const v = unite(pts[Math.max(0, pts.length - 3)]!, bout);
  const aile = (s: number) => placer(bout, -4.2, v, 3.4 * s, devant(v));
  return {
    tige: `M${pts.slice(0, -1).map(xy).join('L')}L${xy(placer(bout, -2, v, 0, v))}`,
    pointe: `M${xy(placer(bout, 1.6, v, 0, v))}L${xy(aile(1))}L${xy(aile(-1))}Z`,
    points: pts,
  };
}

/**
 * Flèches qui montrent comment on est arrivé à `p` depuis `avant` : au plus deux, jamais redondantes.
 * Un membre qui revient à sa position de `depart` s'efface devant celui qui s'en éloigne.
 */
export function flecher(avant: Pose, p: Pose, vue: Vue, depart = avant): Fleche[] {
  const amplitude = (cle: 'tete' | 'bassin') => distance(avant[cle], p[cle]);
  // Le buste se suit à la tête, sauf si elle reste en place (pont).
  const inutile = amplitude('tete') > amplitude('bassin') * 0.6 ? 'bassin' : 'tete';
  const trajets = SUIVIS.filter(([cle]) => cle !== inutile).map(([cle, ecart]) => ({
    cle, ecart, ampleur: Math.min(distance(avant[cle], p[cle]), distance(depart[cle], p[cle])),
  }));
  const max = Math.max(...trajets.map((t) => t.ampleur));
  const choisis: typeof trajets = [];
  for (const t of [...trajets].sort((a, b) => b.ampleur - a.ampleur)) {
    if (t.ampleur < AMPLITUDE || t.ampleur < max * 0.6 || choisis.length === 2) continue;
    // De profil, un seul bras et une seule jambe.
    const famille = (c: string) => (vue === 'profil' ? c.slice(0, 4) : c);
    if (choisis.some((c) => famille(c.cle) === famille(t.cle))) continue;
    choisis.push(t);
  }
  const milieu = melerPoints(p.cou, p.bassin, 0.5);
  return choisis.map(({ cle, ecart }) => {
    const c = cle.slice(-1) as 'G' | 'D';
    const coude = p[`coude${c}`];
    const debout = p.bassin[1] - p.cou[1] > 15;
    if (debout && vue === 'profil' && /^main/.test(cle) && p[`epaule${c}`][0] - coude[0] > 8) {
      // Coude tiré derrière le dos : c'est lui qu'on montre, sans barrer la poitrine.
      const v = unite(p[`main${c}`], coude);
      return pointer([4.5, 15.5].map((x) => placer(coude, x, v, 0, v)));
    }
    const pas = Array.from({ length: 9 }, (_, i) => interpoler(avant, p, 0.1 + i * 0.1, vue)[cle]);
    const [a, b] = [pas[0]!, pas[pas.length - 1]!];
    const w = devant(unite(a, b));
    const centre = melerPoints(a, b, 0.5);
    const dehors = Math.sign((centre[0] - milieu[0]) * w[0] + (centre[1] - milieu[1]) * w[1]) || 1;
    const pts = pas.map((q): Point => poser([q[0] + w[0] * dehors * ecart, q[1] + w[1] * dehors * ecart], 2));
    return pointer(pts);
  });
}
