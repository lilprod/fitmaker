import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../../contenu';
import type { Pose } from '../../contrats';
import { CERCLES, CHAT, PLANCHE, SQUAT } from '../demo/animations';
import { SOL, tracer } from './dessin';
import { distance, dureeTotale, imageParlante, interpoler, poseA, posesCles } from './geometrie';

const ANIMATIONS = [...CATALOGUE.map((e) => [e.id, e.animation] as const), ['cercles', CERCLES], ['chat', CHAT]] as const;
const OS = [
  ['epauleG', 'coudeG'], ['coudeG', 'mainG'], ['epauleD', 'coudeD'], ['coudeD', 'mainD'],
  ['hancheG', 'genouG'], ['genouG', 'piedG'], ['hancheD', 'genouD'], ['genouD', 'piedD'],
] as const;

describe.each(ANIMATIONS)('interpolation de %s', (_, a) => {
  const paires = a.images.map((image, i) => [image.pose, a.images[(i + 1) % a.images.length]!.pose] as const);

  it('part et arrive exactement sur les poses du catalogue', () => {
    let t = 0;
    for (const image of a.images) {
      expect(poseA(a, t)).toEqual(image.pose);
      t += image.dureeMs;
    }
    expect(poseA(a, dureeTotale(a))).toEqual(a.images[0]!.pose);
  });

  it('ne raccourcit ni n’allonge un membre en chemin', () => {
    for (const [p, q] of paires)
      for (const t of [0.25, 0.5, 0.75]) {
        const r = interpoler(p, q, t, a.vue);
        for (const [x, y] of OS) {
          const bornes = [distance(p[x], p[y]), distance(q[x], q[y])];
          expect(distance(r[x], r[y])).toBeGreaterThan(Math.min(...bornes) - 0.6);
          expect(distance(r[x], r[y])).toBeLessThan(Math.max(...bornes) + 0.6);
        }
      }
  });

  it('laisse en place une main ou un pied posé', () => {
    for (const [p, q] of paires)
      for (const k of ['mainG', 'mainD', 'piedG', 'piedD'] as const)
        if (distance(p[k], q[k]) < 1.2) expect(distance(interpoler(p, q, 0.5, a.vue)[k], p[k])).toBeLessThan(1.2);
  });

  it('se dessine sans valeur invalide et montre de 1 à 4 poses', () => {
    for (let ms = 0; ms < dureeTotale(a); ms += 100)
      expect(Object.values(tracer(poseA(a, ms), a.vue)).flat().join(' ')).not.toMatch(/NaN|Infinity|undefined/);
    expect(posesCles(a).length).toBeGreaterThanOrEqual(1);
    expect(posesCles(a).length).toBeLessThanOrEqual(4);
  });
});

describe('poses clés', () => {
  it('garde l’ordre et ne répète pas une pose où le mouvement repasse', () => {
    const [bas, haut] = [SQUAT.images[0]!, SQUAT.images[1]!];
    expect(posesCles({ ...SQUAT, images: [bas, haut, bas] })).toEqual([bas.pose, haut.pose]);
  });
  it('compte une seule pose pour une posture tenue, quatre pour un cercle', () => {
    expect(posesCles(PLANCHE)).toHaveLength(1);
    expect(posesCles(CERCLES)).toHaveLength(4);
  });
  it('choisit la pose la plus éloignée du départ', () => {
    expect(imageParlante(SQUAT)).toBe(1);
  });
});

it('fait apparaître la courbure du dos progressivement', () => {
  const rond = CHAT.images.find((i) => i.pose.dos)!.pose;
  const droit: Pose = { ...rond };
  delete droit.dos;
  const milieu = interpoler(droit, rond, 0.5, 'profil');
  expect(milieu.dos).toBeDefined();
  expect(distance(milieu.dos!, rond.dos!)).toBeGreaterThan(0);
});

it('dessine les deux bras devant le buste de face, un seul de profil', () => {
  const formes = (d: string) => d.match(/M/g)!.length;
  const pose = SQUAT.images[0]!.pose;
  expect(formes(tracer(pose, 'face').bras)).toBe(2 * formes(tracer(pose, 'profil').bras));
});

it('garde le corps au-dessus du sol pour tout le catalogue', () => {
  for (const { id, animation } of CATALOGUE)
    for (const { pose } of animation.images)
      for (const [k, p] of Object.entries(pose)) expect(p[1], `${id} ${k}`).toBeLessThanOrEqual(SOL + 3);
});
