import { describe, expect, test } from 'vitest';
import type { EntreeGenerateur, Etape, Exercice, Seance } from '../contrats';
import { EXERCICES_FACTICES, HISTORIQUE_FACTICE, PROFIL_FACTICE } from '../exemples';
import { creerAleatoire } from './aleatoire';
import {
  AUJOURDHUI, CATALOGUE, COMBINAISONS_MATERIEL, COMBINAISONS_ZONES, entree, exercice, passee, r, s,
} from './essais/catalogue';
import { garantir } from './etapes';
import { genererSeance, verifierSeance, zonesExcluesParGenes } from '.';

function reussir(e: EntreeGenerateur): Seance {
  const resultat = genererSeance(e);
  if (!resultat.ok) throw new Error(`insuffisant : ${resultat.mouvementsManquants.join()}`);
  return resultat.seance;
}
const ids = (seance: Seance) => new Set(seance.etapes.flatMap((e) => (e.type === 'exercice' ? [e.exerciceId] : [])));

/**
 * Par défaut, un profil sur 7 (7 est premier avec toutes les dimensions, donc chaque valeur
 * et chaque paire de valeurs passe). `VITE_EXHAUSTIF=1` : tous les profils, 20 graines chacun.
 */
const exhaustif = Boolean(import.meta.env.VITE_EXHAUSTIF);

test('tous les profils, 0 à 2 zones sensibles : aucune violation, durée à ±10 %', { timeout: 3_600_000 }, () => {
  let profils = 0;
  let seances = 0;
  const fautes: string[] = [];
  for (const niveau of [1, 2, 3] as const)
    for (const objectif of ['bouger_plus', 'renforcement', 'cardio', 'mobilite'] as const)
      for (const minutesParSeance of [10, 15, 20, 30] as const)
        for (const materiel of COMBINAISONS_MATERIEL)
          for (const sansSaut of [false, true])
            for (const avisMedical of ['non_necessaire', 'conseille', 'obtenu'] as const)
              for (const zonesSensibles of COMBINAISONS_ZONES) {
                profils++;
                if (!exhaustif && profils % 7 !== 0) continue;
                for (let graine = 0; graine < (exhaustif ? 20 : 1); graine++) {
                  const e = entree(
                    { niveau, objectif, minutesParSeance, materiel, sansSaut, avisMedical, zonesSensibles },
                    { graine: exhaustif ? graine : profils },
                  );
                  const resultat = genererSeance(e);
                  seances++;
                  const cas = `${JSON.stringify(e.profil)} graine ${e.graine}`;
                  if (!resultat.ok) { fautes.push(`insuffisant ${cas}`); continue; }
                  for (const v of verifierSeance(resultat.seance, e)) fautes.push(`${v.regle} ${cas}`);
                  const ecart = resultat.seance.dureeEstimeeSecondes / (minutesParSeance * 60) - 1;
                  if (Math.abs(ecart) > 0.1) fautes.push(`durée ${ecart} ${cas}`);
                }
              }
  expect(fautes.slice(0, 5)).toEqual([]);
  expect(profils).toBe(267_264);
  expect(seances).toBe(exhaustif ? 5_345_280 : 38_180);
});

describe('génération', () => {
  test('commence par 10 s de préparation, comptées dans la durée mais pas dans l’échauffement', () => {
    for (let graine = 0; graine < 50; graine++) {
      const { etapes, dureeEstimeeSecondes } = reussir(entree({ minutesParSeance: 10 }, { graine }));
      const secondes = (e: Etape) =>
        e.type === 'repos' ? e.secondes : e.cible.type === 'duree' ? e.cible.secondes : e.cible.nombre * e.cible.secondesParRepetition;
      const somme = (liste: readonly Etape[]) => liste.reduce((t, e) => t + secondes(e), 0);
      expect(etapes[0]).toEqual({ type: 'repos', phase: 'echauffement', secondes: 10 });
      expect(etapes[1]).toMatchObject({ type: 'exercice', phase: 'echauffement' });
      expect(etapes.filter((e) => e.type === 'repos' && e.phase !== 'principal')).toHaveLength(1);
      expect(somme(etapes)).toBe(dureeEstimeeSecondes);
      expect(somme(etapes.filter((e) => e.type === 'exercice' && e.phase === 'echauffement'))).toBeGreaterThanOrEqual(120);
    }
  });

  test('même entrée, même graine : même séance ; autre graine : autre séance', () => {
    expect(genererSeance(entree())).toEqual(genererSeance(entree()));
    expect(reussir(entree()).etapes).not.toEqual(reussir(entree({}, { graine: 2 })).etapes);
  });

  test('le nombre de séances par semaine ne change pas la séance', () => {
    expect(genererSeance(entree({ seancesParSemaine: 2 }))).toEqual(genererSeance(entree({ seancesParSemaine: 5 })));
  });

  test('un exercice gênant disparaît 14 jours puis revient', () => {
    const catalogue = CATALOGUE.filter((e) => e.mouvement !== 'squat' || e.id === 'squat-demi');
    const presence = (date: string) =>
      ids(reussir(entree({}, { catalogue, historique: [passee(date, { zone: 'genou', exerciceId: 'squat-demi' })] })))
        .has('squat-demi');
    expect(presence(AUJOURDHUI)).toBe(false);
    expect(presence('2026-12-14')).toBe(false);
    expect(presence('2026-12-13')).toBe(true);
    // Dans le doute, on exclut : date future (horloge reculée) ou illisible.
    expect(presence('2027-03-01')).toBe(false);
    expect(presence('?')).toBe(false);
  });

  test('deux gênes proches sur une zone excluent la zone, une seule non', () => {
    const genou = (date: string, exerciceId: string) => passee(date, { zone: 'genou', exerciceId });
    const zones = (...h: ReturnType<typeof passee>[]) => zonesExcluesParGenes(h, AUJOURDHUI);
    expect(zones(genou('2026-12-20', 'a'))).toEqual([]);
    expect(zones(genou('2026-12-20', 'a'), genou('2026-12-27', 'b'))).toEqual(['genou']);
    expect(zones(genou('2026-12-08', 'a'), genou('2026-12-22', 'b'))).toEqual(['genou']);
    expect(zones(genou('2026-12-07', 'a'), genou('2026-12-22', 'b'))).toEqual([]);
    expect(zones(genou('2026-12-01', 'a'), genou('2026-12-10', 'b'))).toEqual([]);

    for (let graine = 0; graine < 50; graine++) {
      const historique = [genou('2026-12-20', 'a'), genou('2026-12-27', 'b')];
      for (const id of ids(reussir(entree({}, { graine, historique })))) {
        expect(CATALOGUE.find((e) => e.id === id)?.zonesSollicitees).not.toContain('genou');
      }
    }
  });

  test('historiques de gênes au hasard : aucune violation', () => {
    const hasard = creerAleatoire(7);
    const parmi = <T,>(liste: readonly T[]) => liste[Math.floor(hasard() * liste.length)]!;
    for (let graine = 0; graine < 2000; graine++) {
      const historique = Array.from({ length: 4 }, () => {
        const jour = String(1 + Math.floor(hasard() * 28)).padStart(2, '0');
        const gene = parmi(CATALOGUE.filter((e) => e.zonesSollicitees.length > 0));
        return passee(`2026-12-${jour}`, { zone: parmi(gene.zonesSollicitees), exerciceId: gene.id });
      });
      const e = entree({}, { graine, historique });
      expect(verifierSeance(reussir(e), e)).toEqual([]);
    }
  });
});

describe('catalogue insuffisant', () => {
  const manque = (e: EntreeGenerateur) => {
    const resultat = genererSeance(e);
    return resultat.ok ? null : resultat.mouvementsManquants;
  };

  test('catalogue vide : tout manque', () => {
    const manquants = manque(entree({}, { catalogue: [] }));
    expect(manquants).toEqual(expect.arrayContaining(['mobilite', 'cardio', 'etirement', 'squat', 'tirer']));
  });

  test('sans retour au calme, seuls ses mouvements sont cités', () => {
    const catalogue = CATALOGUE.filter((e) => !e.phases.includes('retour_au_calme'));
    expect(manque(entree({}, { catalogue }))).toEqual(['etirement', 'mobilite']);
  });

  test('un seul mouvement principal : refusé plutôt que d’enfreindre R7', () => {
    const catalogue = CATALOGUE.filter((e) => !e.phases.includes('principal') || e.mouvement === 'squat');
    const manquants = manque(entree({}, { catalogue }));
    expect(manquants).toContain('pousser');
    expect(manquants).not.toContain('squat');
  });

  test('peu d’exercices : dure moins, mais dans la tolérance, ou refus', () => {
    const douce = CATALOGUE.filter((e) => !e.phases.includes('principal'));
    const trois = [exercice('a', 'squat', ['principal'], [], r(8)), exercice('b', 'pousser', ['principal'], [], r(8)),
      exercice('c', 'gainage', ['principal'], [], s(20))];
    expect(verifierSeance(reussir(entree({ minutesParSeance: 10 }, { catalogue: [...douce, ...trois] })),
      entree({ minutesParSeance: 10 }, { catalogue: [...douce, ...trois] }))).toEqual([]);
    const brefs = trois.map((x) => ({ ...x, cible: s(5) }));
    expect(manque(entree({ minutesParSeance: 30 }, { catalogue: [...douce, ...brefs] }))).not.toBeNull();
  });

  test('exercices démesurés, tous mouvements présents : refus, tous les mouvements cités', () => {
    const enorme = (id: string, mouvement: Exercice['mouvement']) => exercice(id, mouvement, ['principal'], [], s(3000));
    const catalogue = [
      ...CATALOGUE.filter((e) => !e.phases.includes('principal')),
      ...(['squat', 'pousser', 'charniere_hanche', 'gainage', 'fente', 'tirer'] as const).map((m) => enorme(m, m)),
    ];
    expect(manque(entree({ objectif: 'renforcement' }, { catalogue }))).toHaveLength(6);
  });
});

test('avec les exemples : séance conforme ou refus explicite', () => {
  const e: EntreeGenerateur = {
    profil: PROFIL_FACTICE, catalogue: EXERCICES_FACTICES, historique: HISTORIQUE_FACTICE, dateLocale: AUJOURDHUI, graine: 3,
  };
  expect(verifierSeance(reussir(e), e)).toEqual([]);
});

test('garantir refuse toute séance fautive', () => {
  const e = entree();
  const seance = reussir(e);
  expect(garantir(seance, e)).toBe(seance);
  expect(() => garantir({ ...seance, etapes: seance.etapes.filter((x) => x.phase !== 'echauffement') }, e)).toThrow(/R6/);
});
