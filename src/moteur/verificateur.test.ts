import { describe, expect, test } from 'vitest';
import type { EntreeGenerateur, Etape, Exercice, Phase, Seance } from '../contrats';
import { CATALOGUE, entree, passee } from './essais/catalogue';
import { verifierSeance, type Violation } from '.';

/** Séance écrite à la main, sans le générateur : 2 min, 4 exercices, 1 min. */
function etape(exerciceId: string, phase: Phase, serie = 1, series = 1): Etape[] {
  const fiche = CATALOGUE.find((e) => e.id === exerciceId)!;
  const cotes = fiche.unilateral ? (['gauche', 'droite'] as const) : ([null] as const);
  return cotes.map((cote) => ({ type: 'exercice', phase, exerciceId, serie, series, cote, cible: fiche.cible }));
}
const ECHAUFFEMENT = [...etape('marche', 'echauffement', 1, 2), ...etape('marche', 'echauffement', 2, 2)];
const RETOUR = [...etape('respiration-lente', 'retour_au_calme', 1, 2), ...etape('respiration-lente', 'retour_au_calme', 2, 2)];
const REPOS: Etape = { type: 'repos', phase: 'principal', secondes: 30 };

function seanceDe(etapes: readonly Etape[]): Seance {
  const dureeEstimeeSecondes = etapes.reduce((t, e) => {
    if (e.type === 'repos') return t + e.secondes;
    return t + (e.cible.type === 'duree' ? e.cible.secondes : e.cible.nombre * e.cible.secondesParRepetition);
  }, 0);
  return { id: 'main', dateLocale: '2026-12-28', graine: 0, objectif: 'bouger_plus', etapes, dureeEstimeeSecondes };
}
const avecPrincipal = (...principal: Etape[]) => seanceDe([...ECHAUFFEMENT, ...principal, ...RETOUR]);
const BASE = [...etape('squat', 'principal'), REPOS, ...etape('gainage-debout', 'principal'), REPOS, ...etape('fente-courte', 'principal')];
const reglesDe = (violations: readonly Violation[]) => [...new Set(violations.map((v) => v.regle))].sort();
const verifier = (seance: Seance, e: EntreeGenerateur = entree()) => reglesDe(verifierSeance(seance, e));

test('la séance de référence est conforme', () => {
  expect(verifierSeance(avecPrincipal(...BASE), entree())).toEqual([]);
});

describe('chaque règle cassée volontairement est refusée, et elle seule', () => {
  test('R1 : zone sensible sollicitée', () => {
    expect(verifier(avecPrincipal(...BASE), entree({ zonesSensibles: ['genou'] }))).toEqual(['R1']);
  });
  test('R2 : saut malgré sansSaut', () => {
    const seance = avecPrincipal(...BASE, ...etape('jumping-jacks', 'principal'));
    expect(verifier(seance)).toEqual([]);
    expect(verifier(seance, entree({ sansSaut: true }))).toEqual(['R2']);
  });
  test('R3 : niveau trop élevé', () => {
    expect(verifier(avecPrincipal(...BASE), entree({ niveau: 1 }))).toEqual(['R3']);
  });
  test('R4 : matériel absent', () => {
    const seance = avecPrincipal(...BASE, ...etape('pompe-mur', 'principal'));
    expect(verifier(seance, entree({ materiel: ['tapis'] }))).toEqual(['R4']);
  });
  test('R5 : avis médical conseillé, niveau 2 ou saut', () => {
    expect(verifier(avecPrincipal(...BASE), entree({ avisMedical: 'conseille' }))).toEqual(['R5']);
    const saut = avecPrincipal(...etape('gainage-debout', 'principal'), ...etape('jumping-jacks', 'principal'));
    expect(verifier(saut, entree({ avisMedical: 'conseille' }))).toEqual(['R5']);
    expect(verifier(saut, entree({ avisMedical: 'obtenu' }))).toEqual([]);
  });
  test('R6 : échauffement ou retour au calme absent, trop court ou mal placé', () => {
    const milieu = [...BASE];
    expect(verifier(seanceDe([...milieu, ...RETOUR]))).toEqual(['R6']);
    expect(verifier(seanceDe([...ECHAUFFEMENT, ...milieu]))).toEqual(['R6']);
    expect(verifier(seanceDe([...etape('marche', 'echauffement'), ...milieu, ...RETOUR]))).toEqual(['R6']);
    expect(verifier(seanceDe([...ECHAUFFEMENT, ...milieu, ...etape('respiration-lente', 'retour_au_calme')]))).toEqual(['R6']);
    expect(verifier(seanceDe([...ECHAUFFEMENT, ...milieu, ...etape('marche', 'echauffement'), ...RETOUR]))).toEqual(['R6']);
    expect(verifier(seanceDe([REPOS, ...ECHAUFFEMENT, ...milieu, ...RETOUR]))).toEqual(['R6']);
    expect(verifier(seanceDe([...ECHAUFFEMENT, ...milieu, ...RETOUR, { ...REPOS, phase: 'retour_au_calme' }]))).toEqual(['R6']);
  });
  test('R7 : trois exercices de suite du même mouvement, repos compris', () => {
    const deux = [...etape('squat', 'principal'), REPOS, ...etape('squat-demi', 'principal'), REPOS];
    expect(verifier(avecPrincipal(...deux, ...etape('gainage-debout', 'principal')))).toEqual([]);
    expect(verifier(avecPrincipal(...deux, ...etape('squat-chaise', 'principal')))).toEqual(['R7']);
    const series = [1, 2, 3].flatMap((n) => [...etape('squat', 'principal', n, 3), REPOS]);
    expect(verifier(avecPrincipal(...series))).toEqual(['R7']);
  });
  test('R7 : gauche et droite comptent pour un seul exercice', () => {
    const fentes = (n: number) => Array.from({ length: n }, (_, i) => etape('fente-courte', 'principal', i + 1, n)).flat();
    expect(verifier(avecPrincipal(...fentes(2)))).toEqual([]);
    expect(verifier(avecPrincipal(...fentes(3)))).toEqual(['R7']);
  });
  test('R8 : exercice gênant depuis 14 jours ou moins', () => {
    const avecGene = (date: string) => entree({}, { historique: [passee(date, { zone: 'genou', exerciceId: 'squat' })] });
    expect(verifier(avecPrincipal(...BASE), avecGene('2026-12-14'))).toEqual(['R8']);
    expect(verifier(avecPrincipal(...BASE), avecGene('2026-12-13'))).toEqual([]);
    expect(verifier(avecPrincipal(...BASE), avecGene('illisible'))).toEqual(['R8']);
  });
  test('R8 : zone gênée deux fois, même par des exercices absents de la séance', () => {
    const genes = (...dates: string[]) =>
      entree({}, { historique: dates.map((d) => passee(d, { zone: 'genou', exerciceId: 'burpees' })) });
    expect(verifier(avecPrincipal(...BASE), genes('2026-12-20'))).toEqual([]);
    expect(verifier(avecPrincipal(...BASE), genes('2026-12-20', '2026-12-26'))).toEqual(['R8']);
    expect(verifier(avecPrincipal(...BASE), genes('2026-12-09', '2026-12-20'))).toEqual(['R8']);
    expect(verifier(avecPrincipal(...BASE), genes('2026-12-01', '2026-12-20'))).toEqual([]);
    // Passage d'année, dans les deux sens du calcul des jours.
    const janvier = { ...genes('2026-12-25', '2027-01-03'), dateLocale: '2027-01-10' };
    expect(verifier(avecPrincipal(...BASE), janvier)).toEqual(['R8']);
  });
});

test('R6 : la préparation est admise avant l’échauffement, sans compter dans ses 2 minutes', () => {
  const preparation: Etape = { type: 'repos', phase: 'echauffement', secondes: 10 };
  expect(verifier(seanceDe([preparation, ...ECHAUFFEMENT, ...BASE, ...RETOUR]))).toEqual([]);
  expect(verifier(seanceDe([{ ...preparation, secondes: 90 }, ...etape('marche', 'echauffement'), ...BASE, ...RETOUR]))).toEqual(['R6']);
  expect(verifier(seanceDe([preparation, preparation, ...ECHAUFFEMENT, ...BASE, ...RETOUR]))).toEqual(['R6']);
  expect(verifier(seanceDe([preparation, ...BASE, ...RETOUR]))).toEqual(['R6']);
});

describe('structure', () => {
  const principal = (changement: Partial<Extract<Etape, { type: 'exercice' }>>) => {
    const [gainage] = etape('gainage-debout', 'principal');
    return avecPrincipal(...etape('squat', 'principal'), { ...gainage, ...changement } as Etape);
  };
  test.each<[string, Seance]>([
    ['exercice inconnu', principal({ exerciceId: 'inconnu' })],
    ['phase non prévue', avecPrincipal(...BASE, ...etape('respiration-debout', 'principal'))],
    ['côté inattendu', principal({ cote: 'gauche' })],
    ['cible d’un autre type', principal({ cible: { type: 'repetitions', nombre: 5, secondesParRepetition: 3 } })],
    ['cible nulle', principal({ cible: { type: 'duree', secondes: 0 } })],
    ['cible illisible', principal({ cible: { type: 'duree', secondes: NaN } })],
    ['série hors limites', principal({ serie: 3, series: 2 })],
    ['un seul côté', avecPrincipal(...BASE.slice(0, -1))],
    ['côté droit seul', avecPrincipal(...BASE.slice(0, -2), BASE.at(-1)!)],
    ['sans partie principale', seanceDe([...ECHAUFFEMENT, ...RETOUR])],
    ['durée annoncée fausse', { ...avecPrincipal(...BASE), dureeEstimeeSecondes: 60 }],
  ])('%s', (_nom, seance) => {
    expect(verifier(seance)).toEqual(['structure']);
  });

  test('séance vide', () => {
    expect(verifier(seanceDe([]))).toEqual(['R6', 'structure']);
  });
});

test('depuisEtape : le passé n’est plus jugé, la suite l’est toujours', () => {
  const seance = avecPrincipal(...BASE);
  const e = entree({ zonesSensibles: ['genou'] });
  const dernier = seance.etapes.length - RETOUR.length;
  expect(verifierSeance(seance, e, dernier)).toEqual([]);
  expect(verifierSeance(seance, e, dernier - 1).map((v) => v.indexEtape)).toEqual([dernier - 1]);
  const sansSquat: Exercice[] = CATALOGUE.filter((x) => x.id !== 'squat');
  expect(verifierSeance(seance, entree({}, { catalogue: sansSquat }), dernier)).toEqual([]);
  const series = avecPrincipal(...[1, 2, 3].flatMap((n) => etape('squat', 'principal', n, 3)));
  expect(verifierSeance(series, entree(), 5)).toEqual([]);
});
