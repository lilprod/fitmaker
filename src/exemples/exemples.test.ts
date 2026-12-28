import { describe, expect, test } from 'vitest';
import { EXERCICES_FACTICES, HISTORIQUE_FACTICE, SEANCE_FACTICE } from '.';

const ids = new Set(EXERCICES_FACTICES.map((e) => e.id));

describe('données factices', () => {
  test('8 exercices aux identifiants uniques et marqués comme factices', () => {
    expect(EXERCICES_FACTICES).toHaveLength(8);
    expect(ids.size).toBe(8);
    for (const id of ids) expect(id).toMatch(/^factice-/);
  });

  test('les poses restent dans le repère, au-dessus du sol, avec 1 à 4 images', () => {
    for (const { animation } of EXERCICES_FACTICES) {
      expect(animation.images.length).toBeGreaterThanOrEqual(1);
      expect(animation.images.length).toBeLessThanOrEqual(4);
      for (const { pose } of animation.images) {
        for (const [x, y] of Object.values(pose)) {
          expect(x >= 0 && x <= 100 && y >= 0 && y <= 92).toBe(true);
        }
      }
    }
  });

  test('la séance et les variantes ne citent que des exercices existants', () => {
    for (const etape of SEANCE_FACTICE.etapes) {
      if (etape.type !== 'exercice') continue;
      const exercice = EXERCICES_FACTICES.find((e) => e.id === etape.exerciceId);
      expect(exercice).toBeDefined();
      expect(exercice?.phases).toContain(etape.phase);
      expect(etape.cote !== null).toBe(exercice?.unilateral);
    }
    for (const { plusFacileId, plusDifficileId } of EXERCICES_FACTICES) {
      for (const id of [plusFacileId, plusDifficileId]) if (id !== null) expect(ids).toContain(id);
    }
  });

  test('l’historique est classé du plus ancien au plus récent', () => {
    const dates = HISTORIQUE_FACTICE.map((s) => s.dateLocale);
    expect(dates).toEqual([...dates].sort());
  });
});
