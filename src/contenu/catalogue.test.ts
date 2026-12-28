import { describe, expect, test } from 'vitest';
import type { Exercice, Phase, Point, ZoneSensible } from '../contrats';
import { CATALOGUE } from '.';
import { construirePlanche } from './planche';
import planche from './planche.html?raw';
import { LONGUEURS, SEGMENTS } from './squelette';

const parId = new Map(CATALOGUE.map((e) => [e.id, e]));
const distance = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
const images = CATALOGUE.flatMap((e) =>
  e.animation.images.map(({ pose, dureeMs }, i) => ({ nom: `${e.id} image ${i + 1}`, pose, dureeMs })),
);

describe('identifiants et variantes', () => {
  test('les identifiants sont uniques, en minuscules et tirets', () => {
    expect(parId.size).toBe(CATALOGUE.length);
    for (const id of parId.keys()) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test('les variantes existent, sont d’un autre exercice et de niveau cohérent', () => {
    for (const e of CATALOGUE) {
      for (const [id, sens] of [[e.plusFacileId, -1], [e.plusDifficileId, 1]] as const) {
        if (id === null) continue;
        const variante = parId.get(id);
        expect(variante, `${e.id} → ${id}`).toBeDefined();
        expect(id).not.toBe(e.id);
        expect((variante!.niveau - e.niveau) * sens, `${e.id} → ${id}`).toBeGreaterThanOrEqual(0);
        expect(variante!.mouvement, `${e.id} → ${id}`).toBe(e.mouvement);
      }
    }
  });

  test('l’ordre « plus facile → plus difficile » ne boucle jamais', () => {
    const suivants = new Map<string, Set<string>>(CATALOGUE.map((e) => [e.id, new Set<string>()]));
    for (const e of CATALOGUE) {
      if (e.plusDifficileId) suivants.get(e.id)?.add(e.plusDifficileId);
      if (e.plusFacileId) suivants.get(e.plusFacileId)?.add(e.id);
    }
    const sansCycle = (id: string, chemin: readonly string[]): void => {
      expect(chemin, `cycle : ${[...chemin, id].join(' → ')}`).not.toContain(id);
      for (const s of suivants.get(id) ?? []) sansCycle(s, [...chemin, id]);
    };
    for (const id of suivants.keys()) sansCycle(id, []);
  });
});

describe('poses', () => {
  test('1 à 4 images, chacune avec une durée', () => {
    for (const { animation, id } of CATALOGUE) {
      expect(animation.images.length, id).toBeGreaterThanOrEqual(1);
      expect(animation.images.length, id).toBeLessThanOrEqual(4);
    }
    for (const { nom, dureeMs } of images) expect(dureeMs, nom).toBeGreaterThan(0);
  });

  test('les articulations restent dans le cadre et au-dessus du sol', () => {
    for (const { nom, pose } of images) {
      for (const [articulation, [x, y]] of Object.entries(pose)) {
        expect(x >= 0 && x <= 100 && y >= 0 && y <= 92, `${nom}, ${articulation} : ${x} ${y}`).toBe(true);
      }
    }
  });

  test('aucun membre ne dépasse sa longueur de référence de plus de 10 %', () => {
    for (const { nom, pose } of images) {
      for (const [a, b, reference] of SEGMENTS) {
        expect(distance(pose[a], pose[b]), `${nom}, ${a}-${b}`).toBeLessThanOrEqual(reference * 1.1);
      }
      const tronc = pose.dos
        ? distance(pose.cou, pose.dos) + distance(pose.dos, pose.bassin)
        : distance(pose.cou, pose.bassin);
      expect(tronc, `${nom}, tronc`).toBeLessThanOrEqual(LONGUEURS.tronc * 1.1);
    }
  });

  test('un exercice qui exige une chaise ou un mur montre son décor', () => {
    for (const e of CATALOGUE) {
      if (e.materiel.includes('chaise') || e.materiel.includes('mur')) {
        expect(e.animation.decor, e.id).toBeDefined();
      }
    }
  });
});

describe('textes', () => {
  test('2 à 4 consignes de 12 mots au plus', () => {
    for (const e of CATALOGUE) {
      expect(e.consignes.length, e.id).toBeGreaterThanOrEqual(2);
      expect(e.consignes.length, e.id).toBeLessThanOrEqual(4);
      for (const consigne of e.consignes) {
        expect(consigne.split(/\s+/).length, consigne).toBeLessThanOrEqual(12);
        expect(consigne).toMatch(/\.$/);
      }
      expect(e.erreursFrequentes.length, e.id).toBeGreaterThan(0);
      expect(e.respiration, e.id).not.toBe('');
    }
  });
});

describe('séance de niveau 1, sans saut ni matériel', () => {
  const ZONES: readonly ZoneSensible[] = [
    'nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville',
  ];
  const disponibles = (...zones: readonly (ZoneSensible | null)[]) =>
    CATALOGUE.filter(
      (e) =>
        e.niveau === 1 &&
        e.impact === 'sans_saut' &&
        e.materiel.length === 0 &&
        !e.zonesSollicitees.some((z) => zones.includes(z)),
    );
  const dePhase = (liste: readonly Exercice[], phase: Phase) =>
    liste.filter((e) => e.phases.includes(phase));
  const secondes = (liste: readonly Exercice[]) =>
    liste.reduce((total, { cible, unilateral }) => {
      const parCote =
        cible.type === 'duree' ? cible.secondes : cible.nombre * cible.secondesParRepetition;
      return total + parCote * (unilateral ? 2 : 1);
    }, 0);

  test.each([null, ...ZONES])('reste composable avec la zone sensible : %s', (zone) => {
    const liste = disponibles(zone);
    // Planchers de R6 : 2 minutes d’échauffement, 1 minute de retour au calme.
    expect(secondes(dePhase(liste, 'echauffement'))).toBeGreaterThanOrEqual(120);
    expect(secondes(dePhase(liste, 'retour_au_calme'))).toBeGreaterThanOrEqual(60);
    const mouvements = new Set(dePhase(liste, 'principal').map((e) => e.mouvement));
    const minimum = zone === null || ['genou', 'dos', 'poignet'].includes(zone) ? 5 : 3;
    expect(mouvements.size, [...mouvements].join(', ')).toBeGreaterThanOrEqual(minimum);
  });

  const PAIRES = ZONES.flatMap((a, i) => ZONES.slice(i + 1).map((b) => [a, b] as const));

  test.each(PAIRES)('reste composable avec deux zones sensibles : %s et %s', (a, b) => {
    const liste = disponibles(a, b);
    expect(secondes(dePhase(liste, 'echauffement')) * 2).toBeGreaterThanOrEqual(120);
    expect(secondes(dePhase(liste, 'retour_au_calme'))).toBeGreaterThanOrEqual(60);
    // Le moteur demande 3 exercices et, pour alterner (R7), au moins 2 mouvements.
    const principal = dePhase(liste, 'principal');
    expect(principal.length).toBeGreaterThanOrEqual(3);
    expect(new Set(principal.map((e) => e.mouvement)).size).toBeGreaterThanOrEqual(2);
  });
});

/** Les tracés et les styles changent avec le dessin du personnage : seules les fiches sont comparées. */
const fiches = (html: string) => html.replace(/<style>[\s\S]*?<\/style>|<svg[\s\S]*?<\/svg>/g, '');

test('la planche est à jour (node src/contenu/generer-planche.mjs)', () => {
  expect(fiches(planche)).toBe(fiches(construirePlanche(CATALOGUE)));
  expect(planche.match(/<svg/g)).toHaveLength(CATALOGUE.length);
});
