import { describe, expect, test } from 'vitest';
import type { EntreeGenerateur, Etape, Exercice, Phase, Seance, SeanceRealisee } from '../contrats';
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

describe('progression, sur des séances écrites à la main', () => {
  /** Part d'effort exacte : 210 s de phases douces, `effort` s en trois exercices, le reste en repos. Total : 600 s. */
  const auVolume = (effort: number, id = 'main', ids = ['gainage-debout', 'marche', 'gainage-debout']): Seance => {
    const passages = ids.flatMap((exerciceId, i): Etape[] => [
      { type: 'repos', phase: 'principal', secondes: (390 - effort) / 3 },
      { type: 'exercice', phase: 'principal', exerciceId, serie: i + 1, series: 3, cote: null, cible: { type: 'duree', secondes: effort / 3 } },
    ]);
    return { ...avecPrincipal(...passages), id };
  };
  type Changements = Partial<Omit<SeanceRealisee, 'seance'>> & { effort?: number };
  let compteur = 0;
  const passe = (dateLocale: string, { effort = 200, ...reste }: Changements = {}): SeanceRealisee => {
    const id = `passe-${compteur++}`;
    const seance = auVolume(effort, id);
    return {
      id, seance, dateLocale, statut: 'terminee', actifSecondes: 0, ressenti: 'bien', genes: [],
      resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'faite' })), ...reste,
    };
  };
  const juger = (effort: number, historique: SeanceRealisee[], profil: Parameters<typeof entree>[0] = {}) =>
    verifier(auVolume(effort), entree(profil, { historique }));
  const FAUTE = ['progression'];
  const facile = { ressenti: 'trop_facile' } as const;
  const deuxFaciles = [passe('2026-12-22', facile), passe('2026-12-25', facile)];

  test('sans historique comparable : aucun plafond', () => {
    expect(juger(300, [])).toEqual([]);
    expect(juger(300, [passe('2026-12-27', { effort: 30 })])).toEqual([]);
    expect(juger(300, [passe('2026-12-27', { genes: [{ zone: 'dos', exerciceId: 'pont' }] })])).toEqual([]);
  });

  test.each<[string, Changements]>([
    ['bien', {}], ['sans ressenti', { ressenti: null }], ['trop facile une fois', facile],
    ['abandonnée', { statut: 'abandonnee', ressenti: null }], ['abandonnée, trop facile', { ...facile, statut: 'abandonnee' }],
  ])('après une séance %s : la moindre hausse est refusée', (_nom, c) => {
    expect(juger(200, [passe('2026-12-26', c)])).toEqual([]);
    expect(juger(203, [passe('2026-12-26', c)])).toEqual(FAUTE);
  });

  test('trop facile deux fois : 10 % acceptés, 11 % refusés', () => {
    expect(juger(220, deuxFaciles)).toEqual([]);
    expect(juger(222, deuxFaciles)).toEqual(FAUTE);
  });

  test('hausse refusée si un autre signal invite à la prudence', () => {
    expect(juger(220, deuxFaciles, { avisMedical: 'conseille' })).toEqual(FAUTE);
    expect(juger(220, [passe('2026-12-20', { genes: [{ zone: 'dos', exerciceId: 'pont' }] }), ...deuxFaciles])).toEqual(FAUTE);
    expect(juger(220, [passe('2026-12-20', facile), ...deuxFaciles])).toEqual(FAUTE);
    expect(juger(220, [deuxFaciles[0]!, { ...deuxFaciles[1]!, resultats: [] }])).toEqual(FAUTE);
    expect(juger(220, [passe('2026-12-01', facile), passe('2026-12-25', facile)])).toEqual(FAUTE);
    // Une gêne de plus de 14 jours ne compte plus.
    expect(juger(220, [passe('2026-12-10', { genes: [{ zone: 'dos', exerciceId: 'pont' }] }), ...deuxFaciles])).toEqual([]);
  });

  test('hausse et exercices plus durs, ou séance bien plus longue : un seul levier', () => {
    const dure = auVolume(220, 'main', ['marche', 'planche', 'marche']);
    expect(verifier(dure, entree({}, { historique: deuxFaciles }))).toEqual(FAUTE);
    expect(verifier({ ...dure, etapes: auVolume(200, 'main', ['marche', 'planche', 'marche']).etapes },
      entree({}, { historique: deuxFaciles }))).toEqual([]);
    const { etapes } = auVolume(220);
    const longue = seanceDe([...ECHAUFFEMENT, ...etapes.slice(2, -2), ...etapes.slice(2, -2), ...RETOUR]);
    expect(verifier(longue, entree({}, { historique: deuxFaciles }))).toContain('progression');
  });

  test('plus de 14 jours sans séance terminée : 70 % au plus', () => {
    expect(juger(200, [passe('2026-12-14')])).toEqual([]);
    expect(juger(140, [passe('2026-12-13')])).toEqual([]);
    expect(juger(142, [passe('2026-12-13')])).toEqual(FAUTE);
    expect(juger(142, [passe('illisible')])).toEqual(FAUTE);
    // Une séance abandonnée depuis ne compte pas comme une reprise, et ne fait pas baisser deux fois.
    const essai = passe('2026-12-26', { effort: 140, statut: 'abandonnee' });
    expect(juger(142, [passe('2026-12-10'), essai])).toEqual(FAUTE);
    expect(juger(140, [passe('2026-12-10'), essai])).toEqual([]);
    // Après la reprise, on part du volume réduit.
    expect(juger(142, [passe('2026-12-10'), passe('2026-12-26', { effort: 140 })])).toEqual(FAUTE);
    // Reprise avec une gêne : son volume n'est pas mesuré, la baisse reste due.
    const genee = passe('2026-12-26', { effort: 140, genes: [{ zone: 'dos', exerciceId: 'pont' }] });
    expect(juger(142, [passe('2026-12-10'), genee])).toEqual(FAUTE);
  });

  test('trop dur : moins que la fois d’avant ; avec une absence, les deux baisses comptent', () => {
    const dur = { ressenti: 'trop_dur' } as const;
    expect(juger(180, [passe('2026-12-26', dur)])).toEqual([]);
    expect(juger(183, [passe('2026-12-26', dur)])).toEqual(FAUTE);
    // Séance trop dure plus légère que les précédentes : c'est elle qu'il faut alléger.
    expect(juger(160, [passe('2026-12-24'), passe('2026-12-26', { ...dur, effort: 160 })])).toEqual(FAUTE);
    expect(juger(126, [passe('2026-12-10', dur)])).toEqual([]);
    expect(juger(129, [passe('2026-12-10', dur)])).toEqual(FAUTE);
  });

  test('sous 15 % d’effort, plus de baisse exigée ; une séance écourtée ou déjà en cours n’est pas jugée sur elle-même', () => {
    expect(juger(90, [passe('2026-12-01', { effort: 100 })])).toEqual([]);
    expect(juger(93, [passe('2026-12-01', { effort: 100 })])).toEqual(FAUTE);
    const memeSeance = { ...passe('2026-12-28', { effort: 100 }), seance: auVolume(100) };
    expect(juger(200, [memeSeance])).toEqual([]);
    const trop = auVolume(300);
    const e = entree({}, { historique: [passe('2026-12-26')] });
    expect(reglesDe(verifierSeance(trop, e, trop.etapes.length - 2, true))).toEqual([]);
  });
});
