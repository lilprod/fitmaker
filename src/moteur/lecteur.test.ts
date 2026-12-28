import { describe, expect, test } from 'vitest';
import type { ActionLecteur, EtatLecteur, Etape, Seance, SignalLecteur } from '../contrats';
import { creerAleatoire } from './aleatoire';
import { CATALOGUE, entree, r, s } from './essais/catalogue';
import { creerLecteur, genererSeance, reduireLecteur, remplacerExercice } from '.';

const effort = (secondes: number): Etape => ({
  type: 'exercice', phase: 'principal', exerciceId: `e${secondes}`, serie: 1, series: 1, cote: null, cible: s(secondes),
});
const reps: Etape = {
  type: 'exercice', phase: 'principal', exerciceId: 'reps', serie: 1, series: 1, cote: null, cible: r(10),
};
const repos = (secondes: number): Etape => ({ type: 'repos', phase: 'principal', secondes });
const seanceDe = (...etapes: Etape[]): Seance => ({
  id: 'x', dateLocale: '2026-12-28', graine: 0, objectif: 'cardio', etapes, dureeEstimeeSecondes: 0,
});

/** Joue des actions horodatées et rassemble les signaux. */
function jouer(seance: Seance, ...actions: [ActionLecteur['type'] | ActionLecteur, number][]) {
  let etat = creerLecteur(seance);
  const signaux: SignalLecteur[] = [];
  for (const [action, t] of actions) {
    const suite = reduireLecteur(etat, typeof action === 'string' ? ({ type: action } as ActionLecteur) : action, t);
    etat = suite.etat;
    signaux.push(...suite.signaux);
  }
  return { etat, signaux: signaux.map(court) };
}
const court = (x: SignalLecteur) =>
  x.type === 'debut_etape' ? `debut ${x.indexEtape}` : x.type === 'compte_a_rebours' ? String(x.secondes) : x.type;
const tics = (de: number, a: number, pas: number): ['tic', number][] =>
  Array.from({ length: Math.floor((a - de) / pas) }, (_, i) => ['tic', de + (i + 1) * pas]);

describe('temps', () => {
  const seance = seanceDe(effort(20), repos(10), effort(8));
  const attendu = [
    'debut 0', 'mi_temps', '3', '2', '1', 'debut 1', '3', '2', '1', 'debut 2', 'mi_temps', '3', '2', '1', 'fin_seance',
  ];

  test.each([16, 100, 250, 999, 1000, 3700, 7000, 10_000])('tic toutes les %i ms : mêmes signaux, dans l’ordre', (pas) => {
    const { etat, signaux } = jouer(seance, ['demarrer', 500], ...tics(500, 500 + 38_000 + pas, pas));
    expect(signaux).toEqual(attendu);
    expect(etat).toMatchObject({ statut: 'terminee', actifMs: 28_000 });
    expect(etat.resultats.map((x) => x.resultat)).toEqual(['faite', 'faite', 'faite']);
  });

  test('un tic en retard franchit plusieurs étapes et garde le reliquat', () => {
    const courte = seanceDe(effort(2), repos(2), effort(2), effort(60));
    const { etat, signaux } = jouer(courte, ['demarrer', 0], ['tic', 9000]);
    expect(etat).toMatchObject({ indexEtape: 3, ecouleEtapeMs: 3000, actifMs: 7000 });
    expect(signaux.filter((x) => x.startsWith('debut'))).toEqual(['debut 0', 'debut 1', 'debut 2', 'debut 3']);
  });

  test('plus de 10 s sans tic : pause au dernier tic, temps non compté ; 10 s pile compte', () => {
    const { etat, signaux } = jouer(seance, ['demarrer', 0], ['tic', 1000], ['tic', 11_001]);
    expect(etat).toMatchObject({ statut: 'pause', ecouleEtapeMs: 1000, actifMs: 1000 });
    expect(signaux).toEqual(['debut 0', 'pause_automatique']);
    expect(jouer(seance, ['demarrer', 0], ['tic', 1000], ['tic', 11_000]).etat).toMatchObject({
      statut: 'en_cours', ecouleEtapeMs: 11_000,
    });
  });

  test('la suspension est vue même si le premier événement n’est pas un tic', () => {
    const apres = (action: ActionLecteur['type']) => jouer(seance, ['demarrer', 0], [action, 60_000]);
    expect(apres('pause')).toMatchObject({ etat: { statut: 'pause' }, signaux: ['debut 0', 'pause_automatique'] });
    expect(apres('reprendre').etat).toMatchObject({ statut: 'pause', ecouleEtapeMs: 0 });
    expect(apres('passer')).toMatchObject({
      etat: { statut: 'pause', indexEtape: 1, actifMs: 0 }, signaux: ['debut 0', 'pause_automatique', 'debut 1'],
    });
    expect(apres('abandonner').etat.statut).toBe('abandonnee');
  });

  test('l’horloge recule : rien n’est perdu ni compté deux fois', () => {
    const { etat, signaux } = jouer(seance, ['demarrer', 100_000], ['tic', 105_000], ['tic', 40_000], ['tic', 41_000]);
    expect(etat).toMatchObject({ statut: 'en_cours', ecouleEtapeMs: 6000, actifMs: 6000, dernierTicMs: 41_000 });
    expect(signaux).toEqual(['debut 0']);
  });

  test('la pause ne compte pas, mais le temps avant elle si', () => {
    const { etat } = jouer(seance, ['demarrer', 0], ['pause', 400], ['tic', 5000], ['reprendre', 900_000], ['tic', 900_600]);
    expect(etat).toMatchObject({ statut: 'en_cours', ecouleEtapeMs: 1000, actifMs: 1000 });
  });

  test('horodatages fractionnaires : l’étape finit exactement à sa durée', () => {
    const { etat } = jouer(seance, ['demarrer', 0.1], ...tics(0.1, 38_100, 16.6667));
    expect(etat.statut).toBe('terminee');
    expect(etat.actifMs).toBeCloseTo(28_000, 3);
  });
});

describe('préparation avant le premier exercice', () => {
  const seance = seanceDe({ type: 'repos', phase: 'echauffement', secondes: 10 }, effort(20), repos(5), effort(20));

  test('compte à rebours puis premier exercice, sans temps actif', () => {
    const { etat, signaux } = jouer(seance, ['demarrer', 0], ...tics(0, 10_000, 250));
    expect(signaux).toEqual(['debut 0', '3', '2', '1', 'debut 1']);
    expect(etat).toMatchObject({ indexEtape: 1, ecouleEtapeMs: 0, actifMs: 0 });
  });

  test('pause et suspension ne la font pas avancer', () => {
    expect(jouer(seance, ['demarrer', 0], ['pause', 4000], ['reprendre', 60_000], ['tic', 61_000]).etat).toMatchObject({
      statut: 'en_cours', indexEtape: 0, ecouleEtapeMs: 5000,
    });
    expect(jouer(seance, ['demarrer', 0], ['tic', 4000], ['tic', 30_000])).toMatchObject({
      etat: { statut: 'pause', indexEtape: 0, ecouleEtapeMs: 4000 }, signaux: ['debut 0', 'pause_automatique'],
    });
  });

  test('passer lance l’exercice ; précédent y ramène depuis le premier exercice, pas depuis le suivant', () => {
    const { etat } = jouer(seance, ['demarrer', 0], ['tic', 2000], ['passer', 2000]);
    expect(etat).toMatchObject({ indexEtape: 1, actifMs: 0 });
    const retour = (depuis: EtatLecteur) => reduireLecteur(depuis, { type: 'precedent' }, 2000).etat;
    expect(retour(etat)).toMatchObject({ indexEtape: 0, ecouleEtapeMs: 0, resultats: [] });
    expect(retour(retour(etat)).indexEtape).toBe(0);
    const plusLoin = jouer(seance, ['demarrer', 0], ['passer', 0], ['passer', 0], ['passer', 0]).etat;
    expect(retour(plusLoin).indexEtape).toBe(1);
  });

  test('remplacement pendant elle : elle continue où elle en était', () => {
    const nouvelle = { ...seance, etapes: [seance.etapes[0]!, effort(30), ...seance.etapes.slice(2)] };
    const { etat, signaux } = jouer(seance, ['demarrer', 0], ['pause', 6000], [{ type: 'remplacer', seance: nouvelle }, 7000]);
    expect(etat).toMatchObject({ statut: 'pause', seance: nouvelle, indexEtape: 0, indexMinimal: 0, ecouleEtapeMs: 6000 });
    expect(signaux).toEqual(['debut 0']);
  });
});

describe('actions', () => {
  test('une étape en répétitions n’avance que par valider ou passer', () => {
    const seance = seanceDe(reps, reps, effort(20));
    const debut = [['demarrer', 0], ...tics(0, 600_000, 5000)] as Parameters<typeof jouer>[1][];
    const { etat, signaux } = jouer(seance, ...debut);
    expect(etat).toMatchObject({ indexEtape: 0, ecouleEtapeMs: 600_000, actifMs: 600_000 });
    expect(signaux).toEqual(['debut 0']);
    const fin = jouer(seance, ...debut, ['valider', 600_500], ['passer', 601_000]);
    expect(fin.etat).toMatchObject({ indexEtape: 2, actifMs: 601_000 });
    expect(fin.etat.resultats).toEqual([{ indexEtape: 0, resultat: 'faite' }, { indexEtape: 1, resultat: 'passee' }]);
  });

  test('valider ne coupe ni un effort minuté ni un repos, et ne perd aucun signal', () => {
    const { etat, signaux } = jouer(seanceDe(effort(5), repos(5)), ['demarrer', 0], ['valider', 2700], ['valider', 5200]);
    expect(etat).toMatchObject({ indexEtape: 1, ecouleEtapeMs: 200 });
    expect(signaux).toEqual(['debut 0', '3', 'mi_temps', '2', '1', 'debut 1']);
  });

  test('passer vise l’étape affichée, même si elle finissait entre deux tics', () => {
    const { etat } = jouer(seanceDe(effort(5), effort(20), effort(20)), ['demarrer', 0], ['tic', 4900], ['passer', 5300]);
    expect(etat).toMatchObject({ indexEtape: 1, ecouleEtapeMs: 0, actifMs: 5000 });
  });

  test('passer la dernière étape termine la séance ; ensuite plus rien ne change', () => {
    const { etat, signaux } = jouer(seanceDe(effort(5)), ['demarrer', 0], ['passer', 100]);
    expect(etat.statut).toBe('terminee');
    expect(signaux.at(-1)).toBe('fin_seance');
    for (const type of ['tic', 'demarrer', 'reprendre', 'precedent', 'abandonner'] as const) {
      expect(reduireLecteur(etat, { type }, 200)).toEqual({ etat, signaux: [] });
    }
  });

  test('la fin naturelle l’emporte sur une pause arrivée trop tard', () => {
    expect(jouer(seanceDe(effort(5)), ['demarrer', 0], ['pause', 6000]).etat.statut).toBe('terminee');
  });

  test('précédent saute les repos, efface les résultats à refaire, garde le temps actif', () => {
    const seance = seanceDe(effort(5), repos(5), effort(20));
    const { etat, signaux } = jouer(seance, ['demarrer', 0], ['passer', 1000], ['passer', 1000], ['tic', 3000], ['precedent', 3000]);
    expect(etat).toMatchObject({ indexEtape: 0, ecouleEtapeMs: 0, resultats: [], actifMs: 3000 });
    expect(signaux.at(-1)).toBe('debut 0');
    expect(jouer(seance, ['demarrer', 0], ['tic', 2000], ['precedent', 2000]).etat).toMatchObject({ indexEtape: 0, ecouleEtapeMs: 0 });
  });

  test('avant le départ, seules les actions utiles agissent', () => {
    const seance = seanceDe(effort(5));
    const pret = creerLecteur(seance);
    for (const type of ['tic', 'pause', 'reprendre', 'valider', 'passer', 'precedent'] as const) {
      expect(reduireLecteur(pret, { type }, 5)).toEqual({ etat: pret, signaux: [] });
    }
    expect(jouer(seance, ['abandonner', 0]).etat.statut).toBe('abandonnee');
    const autre = seanceDe(reps);
    expect(jouer(seance, [{ type: 'remplacer', seance: autre }, 0])).toMatchObject({ etat: { statut: 'pret', seance: autre }, signaux: [] });
    expect(jouer(seanceDe(), ['demarrer', 0]).etat.statut).toBe('pret');
  });

  test('démarrer ou reprendre en cours de route ne fait que laisser passer le temps', () => {
    expect(jouer(seanceDe(effort(20)), ['demarrer', 0], ['demarrer', 1000], ['reprendre', 2000]).etat).toMatchObject({
      statut: 'en_cours', ecouleEtapeMs: 2000,
    });
  });

  test('remplacer : le nouvel exercice repart de zéro, un repos continue, une séance trop courte est ignorée', () => {
    const seance = seanceDe(effort(20), repos(10), effort(20));
    const debut = [['demarrer', 0], ['tic', 4000], ['pause', 4000]] as Parameters<typeof jouer>[1][];
    const nouvelle = seanceDe(effort(30), repos(10), effort(20));
    expect(jouer(seance, ...debut, [{ type: 'remplacer', seance: nouvelle }, 5000])).toMatchObject({
      etat: { statut: 'pause', seance: nouvelle, ecouleEtapeMs: 0, actifMs: 4000 }, signaux: ['debut 0', 'debut 0'],
    });
    const auRepos = [['demarrer', 0], ['passer', 0], ['tic', 6000]] as Parameters<typeof jouer>[1][];
    expect(jouer(seance, ...auRepos, [{ type: 'remplacer', seance: nouvelle }, 6000]).etat.ecouleEtapeMs).toBe(6000);
    const reposCourt = seanceDe(effort(30), repos(5), effort(20));
    expect(jouer(seance, ...auRepos, [{ type: 'remplacer', seance: reposCourt }, 6000]).etat.ecouleEtapeMs).toBe(5000);
    expect(jouer(seance, ...auRepos, [{ type: 'remplacer', seance: seanceDe(reps) }, 6000]).etat.seance).toBe(seance);
  });
});

test('j’ai mal, remplacement, précédent : l’exercice gênant ne revient pas', () => {
  let cas = 0;
  for (let graine = 0; graine < 20; graine++) {
    const e = entree({ minutesParSeance: 10 }, { graine });
    const generee = genererSeance(e);
    if (!generee.ok) throw new Error('insuffisant');
    const { seance } = generee;
    seance.etapes.forEach((etape, index) => {
      if (etape.type === 'repos') return;
      const zone = CATALOGUE.find((x) => x.id === etape.exerciceId)!.zonesSollicitees[0];
      if (!zone) return;
      const resultat = remplacerExercice(seance, index, { type: 'gene', zone }, e);
      if (!resultat.ok) throw new Error('remplacement refusé');
      cas++;
      let etat = reduireLecteur(creerLecteur(seance), { type: 'demarrer' }, 0).etat;
      const agir = (action: ActionLecteur) => { etat = reduireLecteur(etat, action, 0).etat; };
      while (etat.indexEtape < index) agir({ type: 'passer' });
      agir({ type: 'pause' });
      agir({ type: 'remplacer', seance: resultat.seance });
      agir({ type: 'reprendre' });
      // D'abord sur place, puis après avoir avancé : jamais avant l'étape remplacée.
      for (const avance of [0, 1, 3]) {
        for (let i = 0; i < avance && etat.indexEtape < etat.seance.etapes.length - 1; i++) agir({ type: 'passer' });
        for (let i = 0; i < 5; i++) {
          agir({ type: 'precedent' });
          expect(etat.indexEtape).toBeGreaterThanOrEqual(index);
          expect(etat.seance.etapes[etat.indexEtape]).not.toMatchObject({ exerciceId: etape.exerciceId });
        }
        expect(etat).toMatchObject({ statut: 'en_cours', indexEtape: index, indexMinimal: index });
      }
    });
  }
  expect(cas).toBeGreaterThan(100);
});

/** Tout ce qui doit être vrai d'un état, quelle que soit la suite d'actions. */
function defauts(avant: EtatLecteur, etat: EtatLecteur): string[] {
  const { etapes } = etat.seance;
  const etape = etapes[etat.indexEtape];
  const fautes: string[] = [];
  const exiger = (vrai: boolean, message: string) => { if (!vrai) fautes.push(message); };
  exiger(etape !== undefined, 'index hors séance');
  exiger(etat.indexMinimal >= avant.indexMinimal && etat.indexMinimal <= etat.indexEtape, 'retour avant la limite');
  exiger(Number.isFinite(etat.ecouleEtapeMs) && etat.ecouleEtapeMs >= 0, 'temps d’étape invalide');
  if (etape?.type === 'repos') exiger(etat.ecouleEtapeMs <= etape.secondes * 1000, 'repos dépassé');
  if (etape?.type === 'exercice' && etape.cible.type === 'duree') {
    exiger(etat.ecouleEtapeMs <= etape.cible.secondes * 1000, 'effort dépassé');
  }
  exiger(etat.actifMs >= avant.actifMs, 'temps actif en baisse');
  exiger((etat.dernierTicMs === null) === (avant.dernierTicMs === null && etat.statut !== 'en_cours'), 'dernier tic incohérent');
  const attendus = etat.statut === 'terminee' ? etapes.length : etat.indexEtape;
  exiger(etat.resultats.length === attendus && etat.resultats.every((x, i) => x.indexEtape === i), 'résultats incohérents');
  if (avant.statut === 'terminee' || avant.statut === 'abandonnee') exiger(etat === avant, 'état final modifié');
  return fautes;
}

test('10 000 suites d’actions aléatoires : jamais d’état invalide', { timeout: 120_000 }, () => {
  const types = ['tic', 'tic', 'tic', 'tic', 'tic', 'tic', 'demarrer', 'pause', 'reprendre', 'reprendre', 'valider', 'valider', 'passer', 'passer', 'passer', 'precedent', 'remplacer'] as const;
  const modeles = Array.from({ length: 40 }, (_, graine) => {
    const e = entree({ minutesParSeance: 10 }, { graine });
    const resultat = genererSeance(e);
    if (!resultat.ok) throw new Error('insuffisant');
    return { e, seance: resultat.seance };
  });
  const finaux = { pret: 0, en_cours: 0, pause: 0, terminee: 0, abandonnee: 0 };
  for (let graine = 0; graine < 10_000; graine++) {
    const hasard = creerAleatoire(graine);
    const { e, seance } = modeles[graine % modeles.length]!;
    let t = hasard() * 1e6;
    let etat = reduireLecteur(creerLecteur(seance), { type: hasard() < 0.95 ? 'demarrer' : 'tic' }, t).etat;
    for (let n = 0; n < 80; n++) {
      const tirage = hasard();
      // Tic normal, en retard, application suspendue ou horloge qui recule.
      t += tirage < 0.8 ? hasard() * 10_000 : tirage < 0.9 ? hasard() * 60_000 : -hasard() * 60_000;
      const type = hasard() < 0.002 ? 'abandonner' : types[Math.floor(hasard() * types.length)]!;
      let action: ActionLecteur;
      if (type === 'remplacer') {
        if (hasard() > 0.2) continue;
        const resultat = remplacerExercice(etat.seance, etat.indexEtape, { type: 'trop_dur' }, e);
        if (!resultat.ok) continue;
        action = { type, seance: resultat.seance };
      } else action = { type };

      const avant = etat;
      const suite = reduireLecteur(avant, action, t);
      etat = suite.etat;
      const fautes = defauts(avant, etat);
      const fins = suite.signaux.filter((x) => x.type === 'fin_seance').length;
      if (type === 'remplacer' && avant.statut !== 'terminee' && avant.statut !== 'abandonnee' && etat.indexMinimal !== avant.indexEtape) {
        fautes.push('limite non posée au remplacement');
      } else if (type !== 'remplacer' && etat.indexMinimal !== avant.indexMinimal) fautes.push('limite déplacée sans remplacement');
      if (fins !== (etat.statut === 'terminee' && avant.statut !== 'terminee' ? 1 : 0)) fautes.push('fin mal signalée');
      const debuts = suite.signaux.flatMap((x) => (x.type === 'debut_etape' ? [x.indexEtape] : []));
      if (new Set(debuts).size !== debuts.length) fautes.push('début répété');
      if (etat.indexEtape !== avant.indexEtape && debuts.at(-1) !== etat.indexEtape) fautes.push('début perdu');
      if (fautes.length > 0) throw new Error(`suite ${graine}, action ${n} (${type}) : ${fautes.join(', ')}`);
    }
    finaux[etat.statut]++;
  }
  // Les suites sont assez variées pour finir de toutes les façons possibles.
  for (const statut of ['en_cours', 'pause', 'terminee', 'abandonnee'] as const) expect(finaux[statut]).toBeGreaterThan(100);
});
