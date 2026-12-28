import { describe, expect, test } from 'vitest';
import type { EntreeGenerateur, Etape, Exercice, Mouvement, Seance, ZoneSensible } from '../contrats';
import { creerAleatoire } from './aleatoire';
import { CATALOGUE, COMBINAISONS_ZONES, entree, exercice, passee, r, s } from './essais/catalogue';
import { ajouterGene, exerciceConcerne, genererSeance, remplacerExercice, verifierSeance } from '.';

const fiche = (id: string, catalogue: readonly Exercice[] = CATALOGUE) => catalogue.find((e) => e.id === id)!;
function generer(e: EntreeGenerateur): Seance {
  const resultat = genererSeance(e);
  if (!resultat.ok) throw new Error('insuffisant');
  return resultat.seance;
}
function remplacer(seance: Seance, index: number, motif: Parameters<typeof remplacerExercice>[2], e: EntreeGenerateur): Seance {
  const resultat = remplacerExercice(seance, index, motif, e);
  if (!resultat.ok) throw new Error(`insuffisant : ${resultat.mouvementsManquants.join()}`);
  return resultat.seance;
}
const idsApres = (seance: Seance, index: number) =>
  seance.etapes.slice(index).flatMap((e) => (e.type === 'exercice' ? [e.exerciceId] : []));
/** Entrée telle qu'elle sera à la prochaine séance, gêne enregistrée et zone déclarée. */
const apresGene = (e: EntreeGenerateur, zone: ZoneSensible, exerciceId: string): EntreeGenerateur => ({
  ...e,
  profil: { ...e.profil, zonesSensibles: [...e.profil.zonesSensibles, zone] },
  historique: [...e.historique, passee(e.dateLocale, { zone, exerciceId })],
});

test('à chaque étape de séances variées : règles, passé intact, durée tenue', { timeout: 120_000 }, () => {
  const hasard = creerAleatoire(11);
  let remplacees = 0;
  let refus = 0;
  let horsDuree = 0;
  for (let graine = 0; graine < 240; graine++) {
    const e = entree({
      niveau: ([1, 2, 3] as const)[graine % 3]!,
      minutesParSeance: ([10, 15, 20, 30] as const)[graine % 4]!,
      objectif: (['bouger_plus', 'renforcement', 'cardio', 'mobilite'] as const)[Math.floor(graine / 4) % 4]!,
      materiel: graine % 5 === 0 ? [] : ['tapis', 'chaise', 'mur', 'halteres'],
      zonesSensibles: COMBINAISONS_ZONES[graine % 8]!,
      avisMedical: graine % 7 === 0 ? 'conseille' : 'obtenu',
    }, { graine });
    const seance = generer(e);
    seance.etapes.forEach((etape, index) => {
      if (etape.type === 'repos') return;
      const origine = fiche(etape.exerciceId);
      const zones = origine.zonesSollicitees;
      const zone = zones[Math.floor(hasard() * zones.length)] ?? 'dos';
      for (const motif of [{ type: 'trop_dur' }, { type: 'gene', zone }] as const) {
        const resultat = remplacerExercice(seance, index, motif, e);
        if (!resultat.ok) { refus++; continue; }
        remplacees++;
        const { seance: apres } = resultat;
        const juge = motif.type === 'gene' ? apresGene(e, zone, origine.id) : e;
        expect(verifierSeance(apres, juge, index)).toEqual([]);
        expect(apres.etapes.slice(0, index)).toEqual(seance.etapes.slice(0, index));
        expect(idsApres(apres, index)).not.toContain(origine.id);
        const ecart = apres.dureeEstimeeSecondes / (e.profil.minutesParSeance * 60) - 1;
        if (Math.abs(ecart) > 0.1) horsDuree++;
      }
    });
  }
  expect(remplacees).toBeGreaterThan(5000);
  expect({ refus, horsDuree }).toEqual({ refus: 0, horsDuree: 0 });
});

test('gêne pendant la préparation : vise le premier exercice, la préparation reste intacte', () => {
  for (let graine = 0; graine < 50; graine++) {
    const e = entree({}, { graine });
    const seance = generer(e);
    const premier = idsApres(seance, 0)[0]!;
    expect(exerciceConcerne(seance, 0)).toBe(premier);
    const zone = fiche(premier).zonesSollicitees[0] ?? 'dos';
    const apres = remplacer(seance, 0, { type: 'gene', zone }, e);
    expect(apres.etapes[0]).toEqual(seance.etapes[0]);
    expect(idsApres(apres, 0)).not.toContain(premier);
    expect(verifierSeance(apres, apresGene(e, zone, premier))).toEqual([]);
  }
});

describe('cas précis', () => {
  const P = ['principal'] as const;
  const douces = [
    exercice('chauffe', 'mobilite', ['echauffement'], [], s(60)),
    exercice('calme', 'etirement', ['retour_au_calme'], [], s(60)),
  ];
  /** Deux séries de chaque exercice cité, échauffement et retour au calme compris. */
  function seanceDe(...ids: string[]): Seance {
    const etapes: Etape[] = [1, 2].map((serie) => etapeDe('chauffe', 'echauffement', serie));
    for (const serie of [1, 2]) {
      for (const id of ids) etapes.push({ type: 'repos', phase: 'principal', secondes: 30 }, etapeDe(id, 'principal', serie));
    }
    etapes.push({ ...etapeDe('calme', 'retour_au_calme', 1), series: 1 } as Etape);
    return {
      id: 'x', dateLocale: '2026-12-28', graine: 1, objectif: 'bouger_plus', etapes,
      dureeEstimeeSecondes: 180 + ids.length * 2 * 60,
    };
  }
  const etapeDe = (exerciceId: string, phase: Extract<Etape, { type: 'exercice' }>['phase'], serie: number): Etape => ({
    type: 'exercice', phase, exerciceId, serie, series: 2, cote: null,
    cible: phase === 'principal' ? s(30) : s(60),
  });
  const simple = (id: string, mouvement: Mouvement, zones: ZoneSensible[] = [], options = {}) =>
    exercice(id, mouvement, P, zones, s(30), options);
  const avec = (...exercices: Exercice[]) => entree({ minutesParSeance: 10 }, { catalogue: [...douces, ...exercices] });

  test('trop dur : la variante plus facile, sur toutes les séries restantes', () => {
    const e = avec(
      simple('dur', 'squat', [], { plusFacileId: 'facile' }), simple('facile', 'squat'),
      simple('voisin', 'squat'), simple('autre', 'gainage'),
    );
    const seance = seanceDe('dur', 'autre');
    expect(idsApres(remplacer(seance, 3, { type: 'trop_dur' }, e), 3)).toEqual(['facile', 'autre', 'facile', 'autre', 'calme']);
    // À la deuxième série, la première reste dans le passé.
    const tard = remplacer(seance, 7, { type: 'trop_dur' }, e);
    expect(idsApres(tard, 0)).toEqual(['chauffe', 'chauffe', 'dur', 'autre', 'facile', 'autre', 'calme']);
    expect(tard.etapes[7]).toMatchObject({ exerciceId: 'facile', serie: 1, series: 1 });
  });

  test('variante facile interdite : on descend la chaîne, même en boucle, jamais vers plus dur', () => {
    const e = avec(
      simple('dur', 'squat', [], { niveau: 2, plusFacileId: 'moyen' }),
      simple('moyen', 'squat', ['genou'], { niveau: 2, plusFacileId: 'doux' }),
      simple('doux', 'squat', [], { plusFacileId: 'moyen' }),
      simple('extreme', 'squat', [], { niveau: 3 }), simple('autre', 'gainage'),
    );
    const prudent = { ...e, profil: { ...e.profil, niveau: 3 as const, zonesSensibles: ['genou'] as const } };
    expect(idsApres(remplacer(seanceDe('dur', 'autre'), 3, { type: 'trop_dur' }, prudent), 3)).toContain('doux');
    const sansDoux = { ...prudent, catalogue: prudent.catalogue.filter((x) => x.id !== 'doux').concat(simple('leger', 'pousser')) };
    const resultat = remplacer(seanceDe('dur', 'autre'), 3, { type: 'trop_dur' }, sansDoux);
    expect(idsApres(resultat, 3)).toEqual(['leger', 'autre', 'leger', 'autre', 'calme']);
  });

  test('gêne : les autres exercices à venir qui chargent la zone changent aussi', () => {
    const e = avec(
      simple('a', 'squat', ['genou']), simple('b', 'fente', ['genou']), simple('c', 'gainage'),
      simple('d', 'squat'), simple('f', 'pousser'),
    );
    const apres = remplacer(seanceDe('a', 'b', 'c'), 3, { type: 'gene', zone: 'genou' }, e);
    expect(new Set(idsApres(apres, 3))).toEqual(new Set(['d', 'f', 'c', 'calme']));
    expect(verifierSeance(apres, apresGene(e, 'genou', 'a'), 3)).toEqual([]);
  });

  test('aucun remplaçant permis : refus avec le mouvement manquant', () => {
    const e = avec(simple('a', 'squat', ['genou']), simple('b', 'fente', ['genou']));
    expect(remplacerExercice(seanceDe('a', 'b'), 3, { type: 'gene', zone: 'genou' }, e)).toEqual({
      ok: false, raison: 'catalogue_insuffisant', mouvementsManquants: ['squat', 'fente'],
    });
  });

  test('seul remplaçant contraire à R7 : refus', () => {
    const e = avec(simple('a', 'squat', ['genou']), simple('b', 'gainage'));
    expect(remplacerExercice(seanceDe('a', 'b'), 3, { type: 'gene', zone: 'genou' }, e).ok).toBe(false);
  });

  test('un remplaçant plus long est raccourci, de moitié au plus ; le repos en cours ne bouge pas', () => {
    const e = avec(simple('a', 'squat', ['genou']), simple('b', 'gainage'), exercice('long', 'squat', P, [], r(20, 3)));
    const seance = seanceDe('a', 'b');
    const apres = remplacer(seance, 3, { type: 'gene', zone: 'genou' }, e);
    expect(apres.etapes[3]).toMatchObject({ exerciceId: 'long', cible: { nombre: 10 } });
    expect(apres.dureeEstimeeSecondes).toBe(seance.dureeEstimeeSecondes);
    const tresLong = { ...e, catalogue: [...e.catalogue.filter((x) => x.id !== 'long'), exercice('long', 'squat', P, [], s(100))] };
    expect(remplacer(seance, 3, { type: 'gene', zone: 'genou' }, tresLong).etapes[3]).toMatchObject({ cible: { secondes: 50 } });
  });

  test('pendant un repos : l’exercice qui vient d’être fait ; le repos en cours est conservé', () => {
    const e = avec(simple('a', 'squat', ['genou']), simple('b', 'gainage'), simple('d', 'squat'));
    const seance = seanceDe('a', 'b');
    const apres = remplacer(seance, 4, { type: 'gene', zone: 'genou' }, e);
    expect(idsApres(apres, 4)).toEqual(['b', 'd', 'b', 'calme']);
    expect(apres.etapes[4]).toEqual(seance.etapes[4]);
  });

  test('retour en arrière après un remplacement au second côté : le côté resté seul est complété', () => {
    const deux = exercice('deux', 'fente', P, [], s(15), { unilateral: true });
    const e = avec(deux, simple('b', 'gainage'), simple('d', 'squat'), simple('f', 'pousser'));
    const modele = seanceDe('b');
    const cote = (c: 'gauche' | 'droite'): Etape => ({ ...etapeDe('deux', 'principal', 1), series: 1, cote: c, cible: s(15) } as Etape);
    const etapes = [...modele.etapes.slice(0, 4), cote('gauche'), cote('droite'), ...modele.etapes.slice(4)];
    const seance = { ...modele, etapes, dureeEstimeeSecondes: modele.dureeEstimeeSecondes + 30 };
    const premier = remplacer(seance, 5, { type: 'trop_dur' }, e);
    expect(premier.etapes[4]).toEqual(cote('gauche'));
    expect(idsApres(premier, 5)).not.toContain('deux');
    const second = remplacer(premier, 3, { type: 'trop_dur' }, e);
    expect(verifierSeance(second, e, 3)).toEqual([]);
    expect(idsApres(second, 3).filter((id) => id === 'deux')).toHaveLength(2);
  });

  test('deux gênes dans la même séance : la première reste exclue grâce à ajouterGene', () => {
    const e = avec(
      simple('a', 'squat', ['genou']), simple('b', 'gainage', ['dos']), simple('d', 'squat'), simple('f', 'pousser'),
      simple('g', 'cardio'),
    );
    const seance = seanceDe('a', 'b');
    const apresUne = remplacer(seance, 3, { type: 'gene', zone: 'genou' }, e);
    const memoire = ajouterGene(e, seance, exerciceConcerne(seance, 3), 'genou');
    const apresDeux = remplacer(apresUne, 5, { type: 'gene', zone: 'dos' }, memoire);
    expect(idsApres(apresDeux, 5)).not.toContain('a');
    expect(verifierSeance(apresDeux, apresGene(memoire, 'dos', 'b'), 5)).toEqual([]);
  });

  test('plus rien à remplacer : séance inchangée', () => {
    const e = avec(simple('a', 'squat', ['genou']), simple('b', 'gainage'));
    const seance = seanceDe('a', 'b');
    expect(remplacer(seance, 8, { type: 'trop_dur' }, e)).toBe(seance);
  });

  test('séance commençant par un repos : l’exercice suivant est concerné', () => {
    const e = avec(simple('a', 'squat'), simple('b', 'gainage'));
    const seance = seanceDe('a', 'b');
    const decalee: Seance = { ...seance, etapes: [seance.etapes[2]!, ...seance.etapes] };
    const seul = remplacerExercice(decalee, 0, { type: 'trop_dur' }, e);
    expect(seul).toEqual({ ok: false, raison: 'catalogue_insuffisant', mouvementsManquants: ['mobilite'] });
  });

  test('étape hors séance ou exercice disparu du catalogue : erreur explicite', () => {
    const e = avec(simple('a', 'squat'));
    expect(() => remplacerExercice(seanceDe('a'), 99, { type: 'trop_dur' }, e)).toThrow(RangeError);
    expect(() => remplacerExercice(seanceDe('zzz'), 3, { type: 'trop_dur' }, e)).toThrow(/absent du catalogue/);
  });
});
