import { afterEach, describe, expect, it, vi } from 'vitest';
import type { SeanceRealisee } from '../contrats';
import { HISTORIQUE_FACTICE, PROFIL_FACTICE } from '../exemples';
import { dateLocaleDe, numeroJour } from './dates';
import { calculerSuivi } from './suivi';

let numero = 0;
function seance(dateLocale: string, changements: Partial<SeanceRealisee> = {}): SeanceRealisee {
  numero += 1;
  return { ...HISTORIQUE_FACTICE[0]!, id: `s${numero}`, dateLocale, actifSecondes: 600, ...changements };
}

/** Objectif : 3 séances par semaine. 2026-12-28 est un lundi. */
const profil = PROFIL_FACTICE;
const semaineReussie = (...jours: [string, string, string]) => jours.map((jour) => seance(jour));

describe('calculerSuivi', () => {
  it('rend un suivi à zéro sans historique', () => {
    const suivi = calculerSuivi([], profil, '2026-12-28');
    expect(suivi.semaine).toEqual({ seances: 0, objectif: 3, minutesActives: 0 });
    expect(suivi.semainesReussies).toBe(0);
    expect(suivi.totalSeances).toBe(0);
    expect(suivi.parSemaine).toHaveLength(12);
    expect(suivi.parSemaine[0]).toEqual({ lundi: '2026-10-12', seances: 0, minutesActives: 0 });
    expect(suivi.parSemaine[11]!.lundi).toBe('2026-12-28');
  });

  it("compte un abandon dans les minutes, pas dans les séances", () => {
    const suivi = calculerSuivi(
      [seance('2026-12-28'), seance('2026-12-29', { statut: 'abandonnee', actifSecondes: 120 })],
      profil,
      '2026-12-30',
    );
    expect(suivi.semaine).toEqual({ seances: 1, objectif: 3, minutesActives: 12 });
    expect(suivi.parSemaine[11]).toEqual({ lundi: '2026-12-28', seances: 1, minutesActives: 12 });
    expect(suivi.totalSeances).toBe(1);
  });

  it('ne compte pas une séance dont tout a été passé', () => {
    const suivi = calculerSuivi([seance('2026-12-28', { actifSecondes: 0 })], profil, '2026-12-30');
    expect(suivi.semaine.seances).toBe(0);
    expect(suivi.totalSeances).toBe(0);
  });

  it('additionne les secondes avant d\'arrondir en minutes', () => {
    const courtes = [1, 2, 3].map(() => seance('2026-12-28', { actifSecondes: 25 }));
    expect(calculerSuivi(courtes, profil, '2026-12-28').semaine.minutesActives).toBe(1);
  });

  it('coupe la semaine entre dimanche et lundi', () => {
    const historique = [seance('2027-01-03'), seance('2027-01-04')];
    expect(calculerSuivi(historique, profil, '2027-01-03').semaine.seances).toBe(1);
    const lundi = calculerSuivi(historique, profil, '2027-01-04');
    expect(lundi.semaine.seances).toBe(1);
    expect(lundi.parSemaine[10]).toMatchObject({ lundi: '2026-12-28', seances: 1 });
  });

  it("garde entière la semaine à cheval sur deux années", () => {
    const suivi = calculerSuivi(
      semaineReussie('2026-12-28', '2026-12-31', '2027-01-01'),
      profil,
      '2027-01-02',
    );
    expect(suivi.semaine.seances).toBe(3);
    expect(suivi.semainesReussies).toBe(1);
  });

  it('gère les passages à l\'heure d\'été et d\'hiver', () => {
    for (const [dimanche, lundiSuivant] of [
      ['2027-03-28', '2027-03-29'],
      ['2027-10-31', '2027-11-01'],
    ] as const) {
      const suivi = calculerSuivi([seance(dimanche), seance(lundiSuivant)], profil, lundiSuivant);
      expect(suivi.semaine.seances).toBe(1);
      expect(suivi.parSemaine[10]!.seances).toBe(1);
      expect(numeroJour(lundiSuivant) - numeroJour(dimanche)).toBe(1);
    }
  });

  const troisSemaines = [
    ...semaineReussie('2026-12-07', '2026-12-09', '2026-12-11'),
    ...semaineReussie('2026-12-14', '2026-12-16', '2026-12-18'),
    ...semaineReussie('2026-12-21', '2026-12-23', '2026-12-27'),
  ];

  it('ne casse pas la série avec la semaine en cours', () => {
    expect(calculerSuivi(troisSemaines, profil, '2026-12-28').semainesReussies).toBe(3);
  });

  it("arrête la série à la première semaine manquée", () => {
    const trouee = troisSemaines.filter((s) => s.dateLocale !== '2026-12-16');
    expect(calculerSuivi(trouee, profil, '2026-12-28').semainesReussies).toBe(1);
  });

  it('compte une série de plus de 12 semaines', () => {
    const longue = Array.from({ length: 20 }, (_, i) =>
      new Date(Date.UTC(2026, 7, 10 + 7 * i)).toISOString().slice(0, 10),
    ).flatMap((lundi) => semaineReussie(lundi, lundi, lundi));
    expect(calculerSuivi(longue, profil, '2026-12-27').semainesReussies).toBe(20);
  });

  it("applique l'objectif actuel à tout l'historique", () => {
    const exigeant = calculerSuivi(troisSemaines, { ...profil, seancesParSemaine: 5 }, '2026-12-28');
    expect(exigeant.semaine.objectif).toBe(5);
    expect(exigeant.semainesReussies).toBe(0);
    const doux = calculerSuivi(troisSemaines, { ...profil, seancesParSemaine: 2 }, '2026-12-28');
    expect(doux.semainesReussies).toBe(3);
  });

  it("supporte une séance datée du futur après un changement de fuseau", () => {
    const suivi = calculerSuivi([seance('2027-01-04')], profil, '2027-01-03');
    expect(suivi.semaine.seances).toBe(0);
    expect(suivi.totalSeances).toBe(1);
  });

  it('ne modifie pas ses entrées et refuse une date du jour invalide', () => {
    const historique = Object.freeze([seance('2026-12-28')]);
    expect(() => calculerSuivi(historique, profil, '2026-12-28')).not.toThrow();
    expect(() => calculerSuivi(historique, profil, '2027-02-30')).toThrow(RangeError);
  });
});

describe('dateLocaleDe', () => {
  afterEach(() => vi.unstubAllEnvs());

  it("change de jour à minuit, heure de l'appareil", () => {
    vi.stubEnv('TZ', 'Europe/Paris');
    expect(dateLocaleDe(new Date('2026-12-31T22:59:59.999Z'))).toBe('2026-12-31');
    expect(dateLocaleDe(new Date('2026-12-31T23:00:00Z'))).toBe('2027-01-01');
  });

  it("suit le changement d'heure", () => {
    vi.stubEnv('TZ', 'Europe/Paris');
    // Hiver : UTC+1. Été : UTC+2.
    expect(dateLocaleDe(new Date('2027-03-27T22:30:00Z'))).toBe('2027-03-27');
    expect(dateLocaleDe(new Date('2027-03-28T22:30:00Z'))).toBe('2027-03-29');
    expect(dateLocaleDe(new Date('2027-10-30T22:30:00Z'))).toBe('2027-10-31');
    expect(dateLocaleDe(new Date('2027-10-31T22:30:00Z'))).toBe('2027-10-31');
  });

  it('suit le fuseau du moment', () => {
    const instant = new Date('2026-12-28T11:00:00Z');
    vi.stubEnv('TZ', 'Pacific/Kiritimati');
    expect(dateLocaleDe(instant)).toBe('2026-12-29');
    vi.stubEnv('TZ', 'Pacific/Pago_Pago');
    expect(dateLocaleDe(instant)).toBe('2026-12-28');
    vi.stubEnv('TZ', 'Pacific/Honolulu');
    expect(dateLocaleDe(new Date('2026-12-28T09:00:00Z'))).toBe('2026-12-27');
  });
});
