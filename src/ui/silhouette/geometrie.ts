import type { Animation, Articulation, Point, Pose } from '../../contrats';

type Cote = 'G' | 'D';
export type Vue = Animation['vue'];

const TAU = 2 * Math.PI;
const mel = (a: number, b: number, t: number) => a + (b - a) * t;
export const melerPoints = (a: Point, b: Point, t: number): Point => [mel(a[0], b[0], t), mel(a[1], b[1], t)];
export const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export const angle = (a: Point, b: Point) => Math.atan2(b[1] - a[1], b[0] - a[0]);
const croix = (a: Point, b: Point, c: Point) =>
  (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);

/** Au-delà de cet angle, « le plus court chemin » ne veut plus rien dire : on choisit le côté naturel. */
const DEMI_TOUR = (150 * Math.PI) / 180;

/**
 * Fait tourner un os au lieu de le déplacer en ligne droite, pour qu'il garde sa longueur.
 * `versLaDroite` : côté par lequel passer quand l'os fait un demi-tour.
 */
function tournerOs(origine: Point, a1: Point, b1: Point, a2: Point, b2: Point, t: number, versLaDroite: boolean): Point {
  const depart = angle(a1, b1);
  let ecart = angle(a2, b2) - depart;
  if (ecart > Math.PI) ecart -= TAU;
  if (ecart < -Math.PI) ecart += TAU;
  if (Math.abs(ecart) > DEMI_TOUR) {
    const passeADroite = Math.cos(depart + ecart / 2) > 0;
    if (passeADroite !== versLaDroite) ecart -= Math.sign(ecart) * TAU;
  }
  const w = depart + ecart * t;
  const l = mel(distance(a1, b1), distance(a2, b2), t);
  return [origine[0] + l * Math.cos(w), origine[1] + l * Math.sin(w)];
}

/** Coude ou genou d'un membre dont les deux bouts sont fixés. */
function plier(a: Point, c: Point, l1: number, l2: number, sens: number): Point {
  const D = distance(a, c) || 1;
  const d = Math.max(Math.abs(l1 - l2) + 0.01, Math.min(D, l1 + l2 - 0.01));
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const ux = (c[0] - a[0]) / D;
  const uy = (c[1] - a[1]) / D;
  return [a[0] + ux * x + sens * uy * h, a[1] + uy * x - sens * ux * h];
}

/** Position du milieu du dos par rapport à la droite cou-bassin : le long, puis en travers. */
function courbure(p: Pose): readonly [number, number] {
  if (!p.dos) return [0.5, 0];
  const L = distance(p.cou, p.bassin) || 1;
  const ux = (p.bassin[0] - p.cou[0]) / L;
  const uy = (p.bassin[1] - p.cou[1]) / L;
  const dx = p.dos[0] - p.cou[0];
  const dy = p.dos[1] - p.cou[1];
  return [(dx * ux + dy * uy) / L, (dx * uy - dy * ux) / L];
}

/** Déplacement sous lequel une main ou un pied est considéré comme posé. */
const APPUI = 1.2;

export function interpoler(p: Pose, q: Pose, t: number, vue: Vue): Pose {
  if (t <= 0) return p;
  if (t >= 1) return q;
  const os = (origine: Point, a: Articulation, b: Articulation, droite: boolean) =>
    tournerOs(origine, p[a], p[b], q[a], q[b], t, droite);

  const bassin = melerPoints(p.bassin, q.bassin, t);
  const cou = os(bassin, 'bassin', 'cou', true);
  const r: Record<string, Point> = { bassin, cou, tete: os(cou, 'cou', 'tete', true) };

  for (const c of ['G', 'D'] as const satisfies readonly Cote[]) {
    // De profil un bras monte par l'avant ; de face il monte par son propre côté.
    const dehors = vue === 'profil' || p[`epaule${c}`][0] >= p.cou[0];
    r[`epaule${c}`] = os(cou, 'cou', `epaule${c}`, dehors);
    r[`hanche${c}`] = os(bassin, 'bassin', `hanche${c}`, dehors);
    for (const [haut, milieu, bout] of [
      ['epaule', 'coude', 'main'],
      ['hanche', 'genou', 'pied'],
    ] as const) {
      const [A, B, E] = [`${haut}${c}`, `${milieu}${c}`, `${bout}${c}`] as const;
      const racine = r[A] as Point;
      if (distance(p[E], q[E]) < APPUI) {
        // Appui : la main ou le pied ne glisse pas, l'articulation du milieu s'adapte.
        const fin = melerPoints(p[E], q[E], t);
        const sens = Math.sign(croix(p[A], p[B], p[E]) + croix(q[A], q[B], q[E])) || 1;
        r[E] = fin;
        r[B] = plier(
          racine,
          fin,
          mel(distance(p[A], p[B]), distance(q[A], q[B]), t),
          mel(distance(p[B], p[E]), distance(q[B], q[E]), t),
          sens,
        );
      } else {
        const milieuOs = os(racine, A, B, dehors);
        r[B] = milieuOs;
        r[E] = os(milieuOs, B, E, dehors);
      }
    }
  }

  if (p.dos || q.dos) {
    const [u1, v1] = courbure(p);
    const [u2, v2] = courbure(q);
    const u = mel(u1, u2, t);
    const v = mel(v1, v2, t);
    const dx = bassin[0] - cou[0];
    const dy = bassin[1] - cou[1];
    r.dos = [cou[0] + dx * u + dy * v, cou[1] + dy * u - dx * v];
  }
  return r as unknown as Pose;
}

export const dureeTotale = (a: Animation) => a.images.reduce((s, i) => s + Math.max(1, i.dureeMs), 0);

/** Aller-retour : départ et arrivée adoucis. Cycle de 3 ou 4 images : allure plus régulière. */
function adoucir(t: number, nbImages: number): number {
  const doux = t * t * (3 - 2 * t);
  return nbImages === 2 ? doux * doux * (3 - 2 * doux) * 0.4 + doux * 0.6 : (t + doux) / 2;
}

export function poseA(a: Animation, ms: number): Pose {
  const premiere = a.images[0];
  if (!premiere) throw new Error('Animation sans image');
  const n = a.images.length;
  if (n === 1) return premiere.pose;
  const total = dureeTotale(a);
  let reste = ((ms % total) + total) % total;
  for (let i = 0; i < n; i++) {
    const image = a.images[i]!;
    const duree = Math.max(1, image.dureeMs);
    if (reste < duree) {
      return interpoler(image.pose, a.images[(i + 1) % n]!.pose, adoucir(reste / duree, n), a.vue);
    }
    reste -= duree;
  }
  return premiere.pose;
}

const ecart = (p: Pose, q: Pose) =>
  Math.max(...(Object.keys(p) as Articulation[]).map((k) => (p[k] && q[k] ? distance(p[k], q[k]) : 0)));

/** Écart sous lequel deux images montrent la même pose : une respiration n'en compte qu'une. */
const MEME_POSE = 2.5;

/** Poses à montrer côte à côte, dans l'ordre. Celle où le mouvement repasse n'est pas répétée. */
export function posesCles(a: Animation): readonly Pose[] {
  const gardees: Pose[] = [];
  for (const { pose } of a.images) if (gardees.every((g) => ecart(g, pose) > MEME_POSE)) gardees.push(pose);
  return gardees;
}

/** Indice de l'image la plus éloignée de la première : celle qui montre le mieux l'exercice. */
export function imageParlante(a: Animation): number {
  const base = a.images[0]!.pose;
  let mieux = 0;
  let max = 0;
  a.images.forEach(({ pose }, i) => {
    const d = ecart(base, pose);
    if (d > max + 0.5) [max, mieux] = [d, i];
  });
  return mieux;
}
