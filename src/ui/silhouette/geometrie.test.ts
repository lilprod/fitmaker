import { describe, expect, it } from 'vitest';
import { CATALOGUE } from '../../contenu';
import type { Pose } from '../../contrats';
import { CERCLES, CHAT, OBJETS, PLANCHE, SQUAT } from '../demo/animations';
import { distance, dureeTotale, imageParlante, interpoler, poseA, posesCles } from './geometrie';
import { SOL } from './formes';
import { flecher, habiller } from './personnage';

const ANIMATIONS = [...CATALOGUE.map((e) => [e.id, e.animation] as const), ['cercles', CERCLES], ['chat', CHAT], ...OBJETS.map((o) => [o.nom, o.animation] as const)] as const;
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
      expect(habiller(poseA(a, ms), a.vue).map((p) => p.d).join(' ')).not.toMatch(/NaN|Infinity|undefined/);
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
  const apresBuste = (vue: 'face' | 'profil') => {
    const matieres = habiller(SQUAT.images[0]!.pose, vue).map((p) => p.matiere);
    return matieres.slice(matieres.indexOf('oeil')).filter((m) => m === 'peau').length;
  };
  expect(apresBuste('face')).toBe(2);
  expect(apresBuste('profil')).toBe(1);
});

it.each(ANIMATIONS)('garde les mêmes pièces dans le même ordre pendant tout le mouvement de %s', (_, a) => {
  const ordre = (ms: number) => habiller(poseA(a, ms), a.vue).map((p) => p.matiere).join();
  for (let ms = 0; ms < dureeTotale(a); ms += 100) expect(ordre(ms)).toBe(ordre(0));
});

it.each(CATALOGUE.map((e) => [e.id, e.animation] as const))('montre le mouvement de %s par une ou deux flèches', (_, a) => {
  posesCles(a).forEach((pose, i, toutes) => {
    if (i === 0) return;
    const fleches = flecher(toutes[i - 1]!, pose, a.vue, toutes[0]);
    expect(fleches.length).toBeGreaterThanOrEqual(1);
    expect(fleches.length).toBeLessThanOrEqual(2);
    expect(fleches.map((f) => f.tige + f.pointe).join()).not.toMatch(/NaN|Infinity|undefined/);
  });
});

it('garde le corps au-dessus du sol pour tout le catalogue', () => {
  for (const { id, animation } of CATALOGUE)
    for (const { pose } of animation.images)
      for (const [k, p] of Object.entries(pose)) expect(p[1], `${id} ${k}`).toBeLessThanOrEqual(SOL + 3);
});

describe('matériel tenu', () => {
  const nombres = (d: string) => [...d.matchAll(/[ML] ?(-?[\d.]+) (-?[\d.]+)/g)].map((m) => [Number(m[1]), Number(m[2])] as const);

  it.each(OBJETS.map((o) => [o.nom, o.animation] as const))('%s : garde les mêmes pièces dans le même ordre', (_, a) => {
    const ordre = (ms: number) => habiller(poseA(a, ms), a.vue, a.objet).map((p) => p.matiere).join();
    for (let ms = 0; ms < dureeTotale(a); ms += 100) expect(ordre(ms)).toBe(ordre(0));
    expect(ordre(0)).toMatch(a.objet!.type === 'halteres' ? /metal/ : /bande/);
  });

  it('ne change rien au personnage quand il ne tient rien', () => {
    expect(habiller(SQUAT.images[0]!.pose, 'profil').some((p) => /metal|bande/.test(p.matiere))).toBe(false);
  });

  it('se dessine sans valeur invalide et ne traverse jamais le sol', () => {
    for (const { animation: a } of OBJETS)
      for (let ms = 0; ms < dureeTotale(a); ms += 100)
        for (const { matiere, d } of habiller(poseA(a, ms), a.vue, a.objet)) {
          expect(d).not.toMatch(/NaN|Infinity|undefined/);
          if (/metal|bande/.test(matiere)) for (const [, y] of nombres(d)) expect(y).toBeLessThanOrEqual(SOL + 0.05);
        }
  });

  it('l’élastique relie les mains, ou chaque main au pied du même côté', () => {
    const [mains, pieds] = [OBJETS[5]!.animation, OBJETS[7]!.animation];
    const pose = mains.images[1]!.pose;
    const xs = nombres(habiller(pose, 'face', mains.objet).find((p) => p.matiere === 'bande')!.d).map(([x]) => x);
    expect(Math.min(...xs)).toBeLessThan(pose.mainG[0] + 1);
    expect(Math.max(...xs)).toBeGreaterThan(pose.mainD[0] - 1);
    const ys = nombres(habiller(pieds.images[0]!.pose, 'face', pieds.objet).find((p) => p.matiere === 'bande')!.d).map(([, y]) => y);
    expect(Math.max(...ys)).toBeGreaterThan(SOL - 4);
  });
});
