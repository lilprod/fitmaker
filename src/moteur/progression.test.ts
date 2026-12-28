import { describe, expect, test } from 'vitest';
import type { Niveau, EntreeGenerateur, Etape, Profil, Seance, SeanceRealisee } from '../contrats';
import { CATALOGUE, entree, exercice, passee, s } from './essais/catalogue';
import { effort, faite, jour, part, reussir, secondesDe } from './essais/historique';
import { ajouterGene, genererSeance, proposerNiveau, remplacerExercice, verifierSeance } from '.';

const GRAINES = Array.from({ length: 40 }, (_, i) => i);
const DEBUT = 100;
type Passe = Partial<SeanceRealisee> & { apres?: number };

/** Même personne, séance après séance : chaque passé est généré par le moteur, puis la suivante. */
function vivre(graine: number, passes: readonly Passe[], profil: Partial<Profil> = {}, attente = 2, final: Partial<Profil> = {}) {
  let date = DEBUT;
  const historique: SeanceRealisee[] = [];
  for (const { apres = 2, ...changements } of passes) {
    date += apres;
    const seance = reussir(entree(profil, { historique: [...historique], dateLocale: jour(date), graine }));
    historique.push(faite(seance, jour(date), changements));
  }
  const e = entree({ ...profil, ...final }, { historique, dateLocale: jour(date + attente), graine: graine + 1000 });
  const seance = reussir(e);
  expect(verifierSeance(seance, e)).toEqual([]);
  expect(Math.abs(seance.dureeEstimeeSecondes / (e.profil.minutesParSeance * 60) - 1)).toBeLessThanOrEqual(0.1);
  const parts = historique.map((p) => part(p.seance));
  return { parts, avant: parts.at(-1)!, max: Math.max(...parts), apres: part(seance), seance, historique, e };
}
const facile = { ressenti: 'trop_facile' } as const;
const dur = { ressenti: 'trop_dur' } as const;
const FACILES: Passe[] = [facile, facile];

describe('volume selon l’historique', () => {
  test.each<[string, Passe]>([
    ['bien', {}],
    ['sans ressenti', { ressenti: null }],
    ['trop facile une seule fois', facile],
    ['abandonnée', { statut: 'abandonnee', ressenti: null }],
    ['abandonnée mais dite trop facile', { ...facile, statut: 'abandonnee' }],
  ])('séance %s : le volume ne monte pas', (_nom, passe) => {
    for (const graine of GRAINES) {
      const { apres, max } = vivre(graine, [passe]);
      expect(apres).toBeLessThanOrEqual(max);
      expect(apres).toBeGreaterThan(0.9 * max);
    }
  });

  test('trop dur : le volume baisse, et reste bas ensuite', () => {
    for (const graine of GRAINES) {
      const { apres, avant } = vivre(graine, [{}, dur]);
      expect(apres).toBeLessThanOrEqual(0.85 * avant);
      expect(apres).toBeGreaterThan(0.75 * avant);
      const suite = vivre(graine, [{}, dur, {}, { ressenti: null }]);
      expect(suite.apres).toBeLessThanOrEqual(0.85 * suite.parts[1]!);
    }
  });

  test('trop facile deux fois : 10 % de plus au maximum, et vraiment plus', () => {
    for (const graine of GRAINES) {
      const { apres, avant, max } = vivre(graine, FACILES);
      expect(apres).toBeLessThanOrEqual(1.1 * avant);
      expect(apres).toBeGreaterThan(1.02 * max);
    }
  });

  test('la hausse suivante attend deux nouvelles séances', () => {
    for (const graine of GRAINES) {
      const trois = vivre(graine, [...FACILES, facile]);
      expect(trois.apres).toBeLessThanOrEqual(trois.max);
      const quatre = vivre(graine, [...FACILES, ...FACILES]);
      expect(quatre.apres).toBeGreaterThan(1.02 * quatre.max);
    }
  });

  test('absence : rien à 14 jours, 30 % de moins dès 15 jours, sans remonter tout seul', () => {
    for (const graine of GRAINES) {
      const a14 = vivre(graine, [{}], {}, 14);
      expect(a14.apres).toBeGreaterThan(0.9 * a14.avant);
      const a15 = vivre(graine, [{}], {}, 15);
      expect(a15.apres).toBeLessThanOrEqual(0.7 * a15.avant);
      expect(a15.apres).toBeGreaterThan(0.6 * a15.avant);
      const reprise = vivre(graine, [{}, { apres: 20 }, { ressenti: null }]);
      expect(reprise.apres).toBeLessThanOrEqual(0.7 * reprise.parts[0]!);
    }
  });

  test('date illisible : traitée comme une absence', () => {
    const base = reussir(entree());
    const e = entree({}, { historique: [faite(base, '?')], graine: 9 });
    expect(part(reussir(e))).toBeLessThanOrEqual(0.7 * part(base));
  });
});

describe('règles combinées', () => {
  test('trop dur puis longue absence : les deux baisses se cumulent', () => {
    for (const graine of GRAINES) {
      const { apres, avant } = vivre(graine, [{}, dur], {}, 30);
      expect(apres).toBeLessThanOrEqual(0.85 * 0.7 * avant);
    }
  });

  test('trop facile deux fois puis absence : baisse, jamais de hausse', () => {
    for (const graine of GRAINES) {
      const { apres, avant } = vivre(graine, FACILES, {}, 15);
      expect(apres).toBeLessThanOrEqual(0.7 * avant);
    }
  });

  test('absence, essai abandonné, puis nouvelle séance : une seule baisse de 30 %', () => {
    for (const graine of GRAINES) {
      const { apres, parts } = vivre(graine, [{}, { apres: 20, statut: 'abandonnee', ressenti: null }], {}, 1);
      expect(apres).toBeLessThanOrEqual(0.7 * parts[0]!);
      expect(apres).toBeGreaterThan(0.6 * parts[0]!);
      const premier = vivre(graine, [{ genes: [{ zone: 'genou', exerciceId: 'squat' }] }, { apres: 20, statut: 'abandonnee' }], {}, 1);
      expect(premier.apres).toBeGreaterThan(0.9 * premier.avant);
    }
  });

  test.each<[string, Passe[], Partial<Profil>, Partial<Profil>]>([
    ['gêne récente', [{ genes: [{ zone: 'genou', exerciceId: 'squat' }] }, ...FACILES], {}, {}],
    ['gêne pendant une séance trop facile', [facile, { ...facile, genes: [{ zone: 'genou', exerciceId: 'squat' }] }], {}, {}],
    ['avis médical conseillé', FACILES, { avisMedical: 'conseille' }, {}],
    ['avis médical conseillé depuis', FACILES, {}, { avisMedical: 'conseille' }],
    ['séance plus longue demandée', FACILES, { minutesParSeance: 15 }, { minutesParSeance: 20 }],
    ['une des deux abandonnée', [facile, { ...facile, statut: 'abandonnee' }], {}, {}],
    ['une des deux sans ressenti', [facile, facile, { ressenti: null }], {}, {}],
    ['exercices passés', [facile, { ...facile, resultats: [] }], {}, {}],
    ['une absence entre les deux', [facile, { ...facile, apres: 15 }], {}, {}],
  ])('deux « trop facile » mais %s : pas de hausse', (_nom, passes, profil, final) => {
    for (const graine of GRAINES) {
      const { apres, max } = vivre(graine, passes, profil, 2, final);
      expect(apres).toBeLessThanOrEqual(max);
    }
  });

  test('niveau supérieur accepté : exercices plus durs ou volume, jamais les deux', () => {
    const niveauDe = (seance: Seance) => Math.max(...seance.etapes.map((x) =>
      x.type === 'exercice' && x.phase === 'principal' ? CATALOGUE.find((c) => c.id === x.exerciceId)!.niveau : 0));
    for (const graine of GRAINES) {
      const { apres, max, seance } = vivre(graine, FACILES, { niveau: 1 }, 2, { niveau: 2 });
      expect(niveauDe(seance)).toBe(2);
      expect(apres).toBeLessThanOrEqual(max);
    }
  });

  test('ajouter une séance sans ressenti ou abandonnée ne donne jamais plus d’effort', () => {
    for (const passes of [[{}], [facile], FACILES, [dur], [{}, dur, facile]] as Passe[][]) {
      for (const suite of [{ ressenti: null }, { statut: 'abandonnee' as const, ressenti: null }]) {
        for (const graine of GRAINES.slice(0, 10)) {
          const plus = vivre(graine, [...passes, suite]);
          // La séance ajoutée respectait déjà le plafond d'avant : la suivante ne la dépasse pas, à l'arrondi près.
          expect(plus.apres).toBeLessThanOrEqual(Math.max(...plus.parts));
          expect(plus.apres).toBeLessThanOrEqual(1.03 * Math.max(part(vivre(graine, passes).seance), plus.avant));
        }
      }
    }
  });
});

describe('limites', () => {
  test('baisses répétées : l’effort s’arrête à 15 %, la séance reste conforme', () => {
    for (const minutesParSeance of [10, 15, 20, 30] as const) {
      for (const graine of GRAINES.slice(0, 10)) {
        const { apres } = vivre(graine, Array.from({ length: 8 }, () => dur), { minutesParSeance }, 30);
        expect(apres).toBeLessThanOrEqual(0.15 + 1e-9);
        expect(apres).toBeGreaterThan(0.1);
      }
    }
  });

  test('hausses répétées : toujours conforme, sans jamais descendre sous 15 s de repos', () => {
    const { seance, historique } = vivre(3, Array.from({ length: 16 }, () => facile));
    expect(part(seance)).toBeGreaterThan(1.1 * part(historique[0]!.seance));
    for (const etape of seance.etapes) {
      if (etape.type === 'repos' && etape.phase === 'principal') expect(etape.secondes).toBeGreaterThanOrEqual(15);
    }
  });

  test('volume réduit impossible à étaler : séance plus courte plutôt que trop d’effort', () => {
    const catalogue = [
      exercice('chauffe', 'mobilite', ['echauffement'], [], s(60)), exercice('calme', 'etirement', ['retour_au_calme'], [], s(30)),
      ...(['squat', 'pousser', 'gainage'] as const).map((m) => exercice(m, m, ['principal'], [], s(20))),
    ];
    const base = reussir(entree({ minutesParSeance: 20 }, { catalogue }));
    const e = entree({ minutesParSeance: 30 }, { catalogue, historique: [faite(base, '2026-12-01', dur)] });
    const seance = reussir(e);
    expect(verifierSeance(seance, e)).toEqual([]);
    expect(part(seance)).toBeLessThanOrEqual(0.85 * 0.7 * part(base));
    expect(seance.dureeEstimeeSecondes).toBeLessThan(0.9 * 1800);
  });

  test('séance écourtée presque sans effort, ou sans étape : ne sert pas de repère', () => {
    const neuve = part(reussir(entree()));
    const { etapes } = reussir(entree({}, { graine: 5 }));
    const vide = etapes.filter((e) => e.phase !== 'principal');
    const historique = [faite({ ...reussir(entree()), etapes: vide }, '2026-12-27'), passee('2026-12-27')];
    expect(part(reussir(entree({}, { historique })))).toBeCloseTo(neuve, 5);
  });

  test('séance en cours : sa propre gêne dans l’historique ne change pas son plafond', () => {
    for (const graine of GRAINES) {
      const { seance, e } = vivre(graine, FACILES);
      const index = seance.etapes.findIndex((x) => x.phase === 'principal' && x.type === 'exercice');
      const etape = seance.etapes[index]!;
      if (etape.type !== 'exercice') throw new Error('exercice attendu');
      const suite: EntreeGenerateur = ajouterGene(e, seance, etape.exerciceId, 'nuque');
      expect(verifierSeance(seance, suite, seance.etapes.length)).toEqual([]);
      const remplacee = remplacerExercice(seance, index, { type: 'gene', zone: 'nuque' }, e);
      if (!remplacee.ok) throw new Error('refus');
      expect(verifierSeance(remplacee.seance, suite, index)).toEqual([]);
      expect(part(remplacee.seance)).toBeLessThanOrEqual(1.1 * part(e.historique.at(-1)!.seance) + 1e-9);
    }
  });

  test('un remplaçant long est réduit davantage quand le volume est plafonné', () => {
    const P = ['principal'] as const;
    const douces = [exercice('chauffe', 'mobilite', ['echauffement'], [], s(60)), exercice('calme', 'etirement', ['retour_au_calme'], [], s(60))];
    const courts = (['squat', 'pousser', 'gainage'] as const).map((m) => exercice(m, m, P, m === 'squat' ? ['genou'] : [], s(20)));
    const base = reussir(entree({ minutesParSeance: 15 }, { catalogue: [...douces, ...courts] }));
    const catalogue = [...douces, ...courts, exercice('long', 'fente', P, [], s(120))];
    const e = entree({ minutesParSeance: 15 }, { catalogue, historique: [faite(base, '2026-12-27')] });
    const index = base.etapes.findIndex((x) => x.type === 'exercice' && x.exerciceId === 'squat');
    const resultat = remplacerExercice({ ...base, id: 'autre' }, index, { type: 'gene', zone: 'genou' }, e);
    if (!resultat.ok) throw new Error('refus');
    expect(effort(resultat.seance)).toBeLessThanOrEqual(effort(base));
    const long = resultat.seance.etapes.find((x: Etape) => x.type === 'exercice' && x.exerciceId === 'long');
    expect(secondesDe(long!)).toBeLessThanOrEqual(20);
  });

  test('même historique, même graine : même séance', () => {
    const { e } = vivre(1, [facile, dur, {}]);
    expect(genererSeance(e)).toEqual(genererSeance(e));
  });
});

describe('proposerNiveau', () => {
  /** Sans niveau, comme les séances enregistrées avant la phase 3. */
  const base = { ...reussir(entree()) };
  delete base.niveau;
  /** Une séance tous les 2 jours, la dernière il y a 2 jours. */
  const suite = (...passes: Partial<SeanceRealisee>[]) =>
    passes.map((p, i) => faite(base, jour(DEBUT + 2 * (i - passes.length)), p));
  const profil = (p: Partial<Profil> = {}) => entree(p).profil;
  const proposer = (historique: SeanceRealisee[], p: Partial<Profil> = {}, date = jour(DEBUT)) =>
    proposerNiveau(profil(p), historique, date);
  const quatre = [facile, facile, facile, facile];

  test('rien à dire sans historique, après « bien », ou après trois « trop facile »', () => {
    expect(proposer([])).toBeNull();
    expect(proposer(suite(...quatre, {}))).toBeNull();
    expect(proposer(suite(facile, facile, facile))).toBeNull();
  });

  test('quatre « trop facile » de suite : un cran de plus, jamais au-delà de 3', () => {
    expect(proposer(suite(...quatre), { niveau: 1 })).toBe(2);
    expect(proposer(suite({}, ...quatre), { niveau: 2 })).toBe(3);
    expect(proposer(suite(...quatre), { niveau: 3 })).toBeNull();
  });

  test('après un accord, rien de nouveau avant quatre séances au nouveau niveau', () => {
    const au = (niveau: Niveau, passees: SeanceRealisee[]) =>
      passees.map((s) => ({ ...s, seance: { ...s.seance, niveau } }));
    const avant = au(1, suite(...quatre));
    expect(proposer(avant, { niveau: 1 })).toBe(2);
    expect(proposer(avant, { niveau: 2 })).toBeNull();
    expect(proposer([...avant, ...au(2, suite(facile, facile, facile))], { niveau: 2 })).toBeNull();
    expect(proposer([...avant, ...au(2, suite(...quatre))], { niveau: 2 })).toBe(3);
    expect(proposer(au(3, suite(dur, dur)), { niveau: 2 })).toBeNull();
  });

  test('après un refus, la question revient quatre séances plus tard', () => {
    expect(proposer(suite(...quatre, facile))).toBeNull();
    expect(proposer(suite(...quatre, ...quatre))).toBe(3);
  });

  test('jamais plus haut : avis conseillé, gêne récente, séance non faite, abandon, absence', () => {
    expect(proposer(suite(...quatre), { avisMedical: 'conseille' })).toBeNull();
    expect(proposer(suite(...quatre), { avisMedical: 'obtenu' })).toBe(3);
    expect(proposer(suite({ genes: [{ zone: 'dos', exerciceId: 'pont' }] }, ...quatre))).toBeNull();
    expect(proposer(suite(facile, facile, { ...facile, resultats: [] }, facile))).toBeNull();
    expect(proposer(suite(facile, facile, { ...facile, statut: 'abandonnee' }, facile))).toBeNull();
    expect(proposer(suite(...quatre), {}, jour(DEBUT + 14))).toBeNull();
    const espacees = suite(...quatre).map((x, i) => (i === 0 ? { ...x, dateLocale: jour(DEBUT - 40) } : x));
    expect(proposer(espacees)).toBeNull();
  });

  test('deux « trop dur » de suite, même abandonnées : un cran de moins, jamais sous 1', () => {
    expect(proposer(suite(dur))).toBeNull();
    expect(proposer(suite(dur, { ...dur, statut: 'abandonnee' }), { niveau: 3 })).toBe(2);
    expect(proposer(suite(dur, dur), { niveau: 2, avisMedical: 'conseille' })).toBe(1);
    expect(proposer(suite(dur, dur), { niveau: 1 })).toBeNull();
    expect(proposer(suite(dur, dur, dur), { niveau: 3 })).toBeNull();
  });
});
