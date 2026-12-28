/** Le catalogue réel passé au générateur : niveau 1, sans matériel, jusqu'à deux zones sensibles. */
import { describe, expect, test } from 'vitest';
import type { EntreeGenerateur, Objectif, Profil, ZoneSensible } from '../contrats';
import { genererSeance, verifierSeance } from '../moteur';
import { CATALOGUE } from '.';

const ZONES: readonly ZoneSensible[] = [
  'nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville',
];
const CAS: readonly (readonly ZoneSensible[])[] = [
  [],
  ...ZONES.map((z) => [z]),
  ...ZONES.flatMap((a, i) => ZONES.slice(i + 1).map((b) => [a, b])),
];
const OBJECTIFS: readonly Objectif[] = ['bouger_plus', 'renforcement', 'cardio', 'mobilite'];
const DUREES: readonly Profil['minutesParSeance'][] = [10, 15, 20, 30];
const GRAINES = [1, 2, 3, 4, 5];

describe('séances générées avec le catalogue réel', () => {
  test.each(CAS.map((zones) => [zones.join(' + ') || 'aucune', zones] as const))(
    'zones sensibles : %s',
    (_nom, zonesSensibles) => {
      const refus: string[] = [];
      for (const objectif of OBJECTIFS) {
        for (const minutesParSeance of DUREES) {
          for (const graine of GRAINES) {
            const entree: EntreeGenerateur = {
              profil: {
                niveau: 1,
                objectif,
                minutesParSeance,
                seancesParSemaine: 3,
                materiel: [],
                zonesSensibles,
                sansSaut: true,
                avisMedical: 'non_necessaire',
              },
              catalogue: CATALOGUE,
              historique: [],
              dateLocale: '2026-12-28',
              graine,
            };
            const resultat = genererSeance(entree);
            if (!resultat.ok) {
              refus.push(`${objectif}, ${minutesParSeance} min, graine ${graine}`);
              continue;
            }
            expect(verifierSeance(resultat.seance, entree)).toEqual([]);
          }
        }
      }
      expect(refus).toEqual([]);
    },
  );
});
