import { describe, expect, test } from 'vitest';
import type { EtatLecteur, Profil, SeanceRealisee, ZoneSensible } from '../contrats';
import { creerLecteur } from '../moteur';
import { PROFIL_FACTICE } from '../exemples';
import {
  autreVariante, dose, dureesPossibles, graineDuJour, programme, proposer, repriseSure, secondesRestantes,
} from './seanceDuJour';

const DATE = '2026-12-28';
const choix = { date: DATE, variante: 0, minutes: null };

function seanceDe(profil: Profil = PROFIL_FACTICE, historique: readonly SeanceRealisee[] = []) {
  const { resultat } = proposer(profil, historique, choix);
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}
const realisee = (seance = seanceDe(), genes: SeanceRealisee['genes'] = []): SeanceRealisee => ({
  id: seance.id, seance, dateLocale: DATE, statut: 'terminee', actifSecondes: 300, resultats: [], ressenti: null, genes,
});

describe('séance du jour', () => {
  test('même date et même variante : même séance', () => {
    expect(seanceDe()).toEqual(seanceDe());
  });

  test('une séance enregistrée ne voit pas son identifiant resservir', () => {
    const faite = realisee();
    expect(seanceDe(PROFIL_FACTICE, [faite]).id).not.toBe(faite.id);
    expect(graineDuJour(DATE, 0, [faite])).toBe(faite.seance.graine + 1);
  });

  test('« une autre séance » propose un autre contenu', () => {
    const avant = seanceDe();
    const suivant = autreVariante(PROFIL_FACTICE, [], choix, avant);
    const { resultat } = proposer(PROFIL_FACTICE, [], suivant);
    expect(resultat.ok && resultat.seance.etapes).not.toEqual(avant.etapes);
  });

  test.each([2, 3] as const)('niveau %i : une séance sort avec le catalogue actuel', (niveau) => {
    expect(seanceDe({ ...PROFIL_FACTICE, niveau }).etapes.length).toBeGreaterThan(0);
  });

  test('catalogue insuffisant : seules les durées qui marchent sont proposées', () => {
    const zones: ZoneSensible[] = ['nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville'];
    const profil = { ...PROFIL_FACTICE, zonesSensibles: zones };
    expect(proposer(profil, [], choix).resultat.ok).toBe(false);
    for (const minutes of dureesPossibles(profil, [], choix)) {
      expect(proposer(profil, [], { ...choix, minutes }).resultat.ok).toBe(true);
    }
  });

  test('le programme réunit les séries et les deux côtés', () => {
    const lignes = programme(seanceDe());
    expect(new Set(lignes.map((l) => `${l.phase}/${l.exerciceId}`)).size).toBe(lignes.length);
    for (const ligne of lignes) expect(dose(ligne)).toMatch(/^(\d × )?\d+ (s|fois)( par côté)?$/);
  });
});

describe('séance interrompue', () => {
  const interrompue = (): EtatLecteur => ({ ...creerLecteur(seanceDe()), statut: 'pause', actifMs: 1000 });

  test('est proposée tant qu’elle respecte les règles', () => {
    const etat = interrompue();
    expect(repriseSure(etat, PROFIL_FACTICE, [])).toBe(etat);
    expect(secondesRestantes(etat)).toBeCloseTo(etat.seance.dureeEstimeeSecondes);
  });

  test('ne l’est plus après une gêne sur l’un de ses exercices', () => {
    const etat = interrompue();
    const etape = etat.seance.etapes.find((e) => e.type === 'exercice' && e.phase === 'principal');
    if (etape?.type !== 'exercice') throw new Error('exercice attendu');
    const genee = { ...realisee(etat.seance, [{ zone: 'genou', exerciceId: etape.exerciceId }]), id: 'autre' };
    expect(repriseSure(etat, PROFIL_FACTICE, [genee])).toBeNull();
  });

  test('ne l’est pas si elle n’a pas commencé ou a été terminée', () => {
    expect(repriseSure(creerLecteur(seanceDe()), PROFIL_FACTICE, [])).toBeNull();
    expect(repriseSure(interrompue(), PROFIL_FACTICE, [realisee()])).toBeNull();
  });

  test('reste proposée quand seule une gêne est notée sous son identifiant', () => {
    const etat = interrompue();
    const gene: SeanceRealisee = { ...realisee(etat.seance), statut: 'abandonnee' };
    expect(repriseSure(etat, PROFIL_FACTICE, [gene])).toBe(etat);
  });
});
