import { describe, expect, test } from 'vitest';
import type { EtatLecteur, Profil, SeanceRealisee, ZoneSensible } from '../contrats';
import { ajouterGene, creerLecteur, ecourterSeance, remplacerExercice } from '../moteur';
import { CATALOGUE } from '../contenu';
import { PROFIL_FACTICE } from '../exemples';
import {
  autreVariante, conforme, DELAI_REPRISE_MS, dose, dureesPossibles, graineDuJour, motifCaduque, programme,
  proposer, repriseSure, sansSesGenes, secondesRestantes,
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

const MAINTENANT = Date.parse(`${DATE}T09:00:00Z`);

const interrompue = (ajout: Partial<EtatLecteur> = {}): EtatLecteur => ({
  ...creerLecteur(seanceDe()), statut: 'pause', actifMs: 1000, dernierTicMs: MAINTENANT - 60_000, ...ajout,
});

/** Première étape d'effort de la partie principale. */
function effort(etat: EtatLecteur) {
  const index = etat.seance.etapes.findIndex((e) => e.type === 'exercice' && e.phase === 'principal');
  const etape = etat.seance.etapes[index]!;
  if (etape.type !== 'exercice') throw new Error('exercice attendu');
  const fiche = CATALOGUE.find((c) => c.id === etape.exerciceId)!;
  return { index, fiche };
}

const sur = (etat: EtatLecteur, profil = PROFIL_FACTICE, historique: readonly SeanceRealisee[] = []) =>
  repriseSure(etat, profil, historique, MAINTENANT);

describe('séance interrompue', () => {
  test('est proposée tant qu’elle respecte les règles', () => {
    const etat = interrompue();
    expect(sur(etat)).toBe(etat);
    expect(secondesRestantes(etat)).toBeCloseTo(etat.seance.dureeEstimeeSecondes);
  });

  test('ne l’est plus après une gêne sur l’un de ses exercices', () => {
    const etat = interrompue();
    const { fiche } = effort(etat);
    const genee = { ...realisee(etat.seance, [{ zone: 'genou', exerciceId: fiche.id }]), id: 'autre' };
    expect(sur(etat, PROFIL_FACTICE, [genee])).toBeNull();
    expect(motifCaduque(etat, PROFIL_FACTICE, [genee], MAINTENANT)).toBe('reglages');
  });

  test('ne l’est pas si elle n’a pas commencé ou a été terminée', () => {
    expect(sur(creerLecteur(seanceDe()))).toBeNull();
    expect(sur(interrompue(), PROFIL_FACTICE, [realisee()])).toBeNull();
  });

  test('reste proposée quand seule une gêne est notée sous son identifiant', () => {
    const etat = interrompue();
    const gene: SeanceRealisee = { ...realisee(etat.seance), statut: 'abandonnee' };
    expect(sur(etat, PROFIL_FACTICE, [gene])).toBe(etat);
  });
});

describe('B1 : le profil actuel s’impose à la séance', () => {
  const zoneChargee = () => effort(interrompue()).fiche.zonesSollicitees[0]!;

  test('zone déclarée depuis : la séance neuve comme la reprise sont refusées', () => {
    const profil = { ...PROFIL_FACTICE, zonesSensibles: [zoneChargee()] };
    expect(conforme(seanceDe(), 0, profil, [])).toBe(false);
    expect(sur(interrompue(), profil)).toBeNull();
  });

  test('avis médical devenu conseillé : une séance à sauts ou de niveau 2 est refusée', () => {
    const profil: Profil = { ...PROFIL_FACTICE, niveau: 2, sansSaut: false, objectif: 'cardio' };
    const seance = seanceDe(profil);
    expect(conforme(seance, 0, profil, [])).toBe(true);
    expect(conforme(seance, 0, { ...profil, avisMedical: 'conseille' }, [])).toBe(false);
  });

  test('une autre durée de profil ne condamne pas la séance choisie', () => {
    expect(conforme(seanceDe(), 0, { ...PROFIL_FACTICE, minutesParSeance: 30 }, [])).toBe(true);
  });

  /** Gêne signalée en séance : ce que le lecteur écrit alors, avec la séance adaptée. */
  function apresGene() {
    const depart = interrompue();
    const { index, fiche } = effort(depart);
    const zone = fiche.zonesSollicitees[0]!;
    const entree = proposer(PROFIL_FACTICE, [], choix).entree;
    const note: SeanceRealisee = {
      ...realisee(depart.seance, [{ zone, exerciceId: fiche.id }]), statut: 'abandonnee',
    };
    return { depart: { ...depart, indexEtape: index, indexMinimal: index }, index, fiche, zone, entree, note };
  }

  test('ne rejette pas une séance dont un exercice a été remplacé après une gêne', () => {
    const { depart, index, zone, entree, note } = apresGene();
    const resultat = remplacerExercice(depart.seance, index, { type: 'gene', zone }, entree);
    if (!resultat.ok) throw new Error('remplacement attendu');
    const etat = { ...depart, seance: resultat.seance };
    expect(sur(etat, PROFIL_FACTICE, [note])).toBe(etat);
    expect(conforme(etat.seance, index, PROFIL_FACTICE, sansSesGenes([note], etat.seance.id))).toBe(true);
  });

  test('ne rejette pas une séance écourtée après une gêne', () => {
    const { depart, index, fiche, zone, entree, note } = apresGene();
    const resultat = ecourterSeance(depart.seance, index, ajouterGene(entree, depart.seance, fiche.id, zone));
    if (!resultat.ok) throw new Error('retour au calme attendu');
    const etat = { ...depart, seance: resultat.seance };
    expect(sur(etat, PROFIL_FACTICE, [note])).toBe(etat);
  });

  test('en séance, sa propre gêne ne la condamne pas : le lecteur s’en charge', () => {
    const { depart, index, note } = apresGene();
    expect(conforme(depart.seance, index, PROFIL_FACTICE, sansSesGenes([note], depart.seance.id))).toBe(true);
    // La même gêne venue d’une autre séance, elle, l’écarte.
    expect(conforme(depart.seance, index, PROFIL_FACTICE, [{ ...note, id: 'autre' }])).toBe(false);
  });
});

describe('M4 : pas de reprise à froid', () => {
  test.each([
    ['à l’instant', 0],
    ['depuis une heure juste', DELAI_REPRISE_MS],
    ['une heure dans le futur (horloge reculée)', -DELAI_REPRISE_MS],
  ])('interrompue %s : proposée', (_, age) => {
    const etat = interrompue({ dernierTicMs: MAINTENANT - age });
    expect(sur(etat)).toBe(etat);
  });

  test.each([
    ['depuis plus d’une heure', DELAI_REPRISE_MS + 1],
    ['depuis 40 jours', 40 * 86_400_000],
    ['à plus d’une heure dans le futur', -DELAI_REPRISE_MS - 1],
  ])('interrompue %s : refusée', (_, age) => {
    const etat = interrompue({ dernierTicMs: MAINTENANT - age });
    expect(sur(etat)).toBeNull();
    expect(motifCaduque(etat, PROFIL_FACTICE, [], MAINTENANT)).toBe('anciennete');
  });

  test('heure inconnue : refusée', () => {
    expect(sur(interrompue({ dernierTicMs: null }))).toBeNull();
  });

  test('une autre séance reste possible le jour même', () => {
    const rangee: SeanceRealisee = { ...realisee(), statut: 'abandonnee' };
    expect(seanceDe(PROFIL_FACTICE, [rangee]).id).not.toBe(rangee.id);
  });
});
