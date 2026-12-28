/** Tracés élémentaires du personnage et de son matériel, dans le repère 100 × 100. */
import type { Point } from '../../contrats';
import { angle, distance } from './geometrie';

/** Sol du repère. Rien ne se dessine dessous. */
export const SOL = 92;

export const n = (v: number) => v.toFixed(1);
export const xy = (p: Point) => `${n(p[0])} ${n(p[1])}`;
export const poser = (p: Point, r: number): Point => [p[0], Math.min(p[1], SOL - r)];
export const unite = (a: Point, b: Point): Point => {
  const d = distance(a, b) || 1;
  return [(b[0] - a[0]) / d, (b[1] - a[1]) / d];
};
/** Côté « devant » d'un segment qui descend, quand la personne regarde à droite. */
export const devant = (d: Point): Point => [d[1], -d[0]];
export const placer = (o: Point, x: number, u: Point, y: number, v: Point): Point => [
  o[0] + x * u[0] + y * v[0],
  o[1] + x * u[1] + y * v[1],
];

/** Même sens pour toutes les formes, sinon elles se soustraient au lieu de s'ajouter. */
export function orienter(points: Point[]): Point[] {
  const aire = points.reduce((s, a, i) => {
    const b = points[(i + 1) % points.length]!;
    return s + a[0] * b[1] - b[0] * a[1];
  }, 0);
  return aire < 0 ? points.reverse() : points;
}

/** Courbe fermée passant par tous les points. */
export function souple(bruts: Point[], tension = 6): string {
  const p = orienter(bruts);
  const N = p.length;
  let d = `M${xy(p[0]!)}`;
  for (let i = 0; i < N; i++) {
    const [a, b, c, e] = [p[(i + N - 1) % N]!, p[i]!, p[(i + 1) % N]!, p[(i + 2) % N]!];
    d += `C${xy([b[0] + (c[0] - a[0]) / tension, b[1] + (c[1] - a[1]) / tension])} ${xy([c[0] - (e[0] - b[0]) / tension, c[1] - (e[1] - b[1]) / tension])} ${xy(c)}`;
  }
  return `${d}Z`;
}

export const disque = (o: Point, r: number) => `M${n(o[0] - r)} ${n(o[1])}a${r} ${r} 0 1 1 ${n(2 * r)} 0a${r} ${r} 0 1 1 ${n(-2 * r)} 0Z`;

/** Enveloppe de deux cercles. */
export function fuseau(a: Point, b: Point, r1: number, r2: number): string {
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
export type Galbe = readonly (readonly [number, number, number])[];

/** Forme anatomique le long d'un axe droit ou courbe. */
export function galber(sur: (t: number) => Point, galbe: Galbe, sens = 1): string {
  const cote = (t: number, e: number): Point => {
    const v = devant(unite(sur(t - 0.02), sur(t + 0.02)));
    const o = sur(t);
    return [o[0] + v[0] * e * sens, o[1] + v[1] * e * sens];
  };
  return souple([...galbe.map(([t, a]) => cote(t, a)), ...[...galbe].reverse().map(([t, , b]) => cote(t, -b))]);
}
export const droite = (a: Point, b: Point) => (t: number): Point => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
