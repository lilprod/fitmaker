import { describe, expect, test } from 'vitest';
import type { EntreeGenerateur, Seance } from '../contrats';
import { CATALOGUE as REEL } from '../contenu';
import { CATALOGUE, COMBINAISONS_ZONES, ZONES, entree, exercice, passee, s } from './essais/catalogue';
import {
  ajouterGene, creerLecteur, ecourterSeance, genererSeance, reduireLecteur, remplacerExercice, verifierSeance,
} from '.';

const CALME = 'retour_au_calme';
function generer(e: EntreeGenerateur): Seance {
  const resultat = genererSeance(e);
  if (!resultat.ok) throw new Error('insuffisant');
  return resultat.seance;
}
function ecourter(seance: Seance, index: number, e: EntreeGenerateur): Seance {
  const resultat = ecourterSeance(seance, index, e);
  if (!resultat.ok) throw new Error('refus');
  return resultat.seance;
}
/** Contrôle fait ici à la main, sans le vérificateur. */
function dureeCalme(seance: Seance): number {
  return seance.etapes.reduce((t, e) => {
    if (e.type === 'repos' || e.phase !== CALME) return t;
    return t + (e.cible.type === 'duree' ? e.cible.secondes : e.cible.nombre * e.cible.secondesParRepetition);
  }, 0);
}

test('vrai catalogue, 0 à 2 zones, chaque étape, chaque gêne : retour au calme sûr, joué par le lecteur', { timeout: 600_000 }, () => {
  const bilan = { cas: 0, refus: 0, seancesRefusees: 0, remplacementsRefuses: 0, sansIssue: 0 };
  const exercicesRefuses = new Set<string>();
  for (const zonesSensibles of COMBINAISONS_ZONES) {
    for (const minutesParSeance of [10, 30] as const) {
      const e = entree({ niveau: 1, materiel: [], zonesSensibles, minutesParSeance }, { catalogue: REEL });
      const generee = genererSeance(e);
      if (!generee.ok) { bilan.seancesRefusees++; continue; }
      const { seance } = generee;
      seance.etapes.forEach((etape, index) => {
        if (etape.type === 'repos') return;
        for (const zone of ZONES) {
          bilan.cas++;
          const apresGene = ajouterGene(e, seance, etape.exerciceId, zone);
          const remplacee = remplacerExercice(seance, index, { type: 'gene', zone }, e);
          if (!remplacee.ok) bilan.remplacementsRefuses++;
          const resultat = ecourterSeance(seance, index, apresGene);
          if (!resultat.ok) {
            bilan.refus++;
            exercicesRefuses.add(etape.exerciceId);
            if (!remplacee.ok) bilan.sansIssue++;
            continue;
          }
          const courte = resultat.seance;
          expect(verifierSeance(courte, apresGene, index, true)).toEqual([]);
          expect(dureeCalme(courte)).toBeGreaterThanOrEqual(60);
          expect(courte.etapes.slice(0, index)).toEqual(seance.etapes.slice(0, index));
          for (const suivante of courte.etapes.slice(index)) {
            if (suivante.type === 'repos') throw new Error('repos inattendu');
            const fiche = REEL.find((x) => x.id === suivante.exerciceId)!;
            expect(suivante.phase).toBe(CALME);
            expect(suivante.exerciceId).not.toBe(etape.exerciceId);
            for (const z of [...zonesSensibles, zone]) expect(fiche.zonesSollicitees).not.toContain(z);
          }

          let etat = reduireLecteur(creerLecteur(seance), { type: 'demarrer' }, 0).etat;
          while (etat.indexEtape < index) etat = reduireLecteur(etat, { type: 'passer' }, 0).etat;
          etat = reduireLecteur(etat, { type: 'pause' }, 0).etat;
          etat = reduireLecteur(etat, { type: 'remplacer', seance: courte }, 0).etat;
          expect(etat).toMatchObject({ seance: courte, indexEtape: index, indexMinimal: index, statut: 'pause' });
          etat = reduireLecteur(etat, { type: 'reprendre' }, 0).etat;
          for (let t = 1; etat.statut === 'en_cours' && t < 1000; t++) etat = reduireLecteur(etat, { type: 'tic' }, t * 1000).etat;
          expect(etat.statut).toBe('terminee');
          expect(etat.resultats).toHaveLength(courte.etapes.length);
        }
      });
    }
  }
  expect(bilan.cas).toBeGreaterThan(5000);
  console.log(JSON.stringify(bilan), [...exercicesRefuses]);
});

describe('cas précis', () => {
  const e = entree();
  const seance = generer(e);
  const debutCalme = seance.etapes.findIndex((x) => x.phase === CALME);

  test('déjà dans le retour au calme : seuls les exercices interdits disparaissent', () => {
    const catalogue = [
      ...CATALOGUE.filter((x) => !x.phases.includes(CALME)),
      exercice('un', 'etirement', [CALME], ['dos'], s(60)),
      exercice('deux', 'etirement', [CALME], [], s(60)),
      exercice('trois', 'etirement', [CALME], ['nuque'], s(60)),
    ];
    const f = entree({ minutesParSeance: 30 }, { catalogue });
    const longue = generer(f);
    const debut = longue.etapes.findIndex((x) => x.phase === CALME);
    const calme = longue.etapes.slice(debut);
    expect(calme).toHaveLength(3);
    const apres = ecourter(longue, debut, { ...f, profil: { ...f.profil, zonesSensibles: ['dos'] } });
    const ids = (etapes: Seance['etapes']) => etapes.flatMap((x) => (x.type === 'exercice' ? [x.exerciceId] : []));
    expect(ids(apres.etapes.slice(debut))).toEqual(ids(calme).filter((id) => id !== 'un'));
    expect(apres.dureeEstimeeSecondes).toBe(longue.dureeEstimeeSecondes - 60);
    // Rien d'interdit : rien ne change.
    expect(ecourter(longue, debut + 1, f)).toEqual(longue);
  });

  test('dès la première étape, puis nouvelle gêne : on peut encore remplacer', () => {
    const courte = ecourter(seance, 0, e);
    expect(courte.etapes.every((x) => x.phase === CALME)).toBe(true);
    // Le contrôle ordinaire refuse toujours une séance sans échauffement.
    expect(verifierSeance(courte, e).map((v) => v.regle)).toContain('R6');
    expect(remplacerExercice(courte, 0, { type: 'gene', zone: 'dos' }, e).ok).toBe(true);
  });

  test('une séance dite écourtée qui garde de l’effort est refusée', () => {
    expect(verifierSeance(seance, e, debutCalme, true)).toEqual([]);
    expect(verifierSeance(seance, e, debutCalme - 1, true).map((v) => v.regle)).toEqual(['R6']);
  });

  test('aucun retour au calme permis : refus ; étape hors séance : erreur', () => {
    const catalogue = CATALOGUE.map((x) => (x.phases.includes(CALME) ? { ...x, zonesSollicitees: ['dos'] as const } : x));
    const gene = { ...e, catalogue, historique: ['a', 'b'].map((id) => passee('2026-12-27', { zone: 'dos', exerciceId: id })) };
    expect(ecourterSeance(seance, 3, gene)).toEqual({
      ok: false, raison: 'catalogue_insuffisant', mouvementsManquants: ['etirement', 'mobilite'],
    });
    expect(() => ecourterSeance(seance, 999, e)).toThrow(RangeError);
  });
});
