/**
 * Minuit, changement d'heure, de fuseau, horloge reculée. Les instants qui comptent portent leur
 * décalage : le processus de test n'est pas dans le fuseau du navigateur.
 */
import { expect, test, type Page } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { EtatLecteur, SeanceRealisee } from '../src/contrats';
import { creerLecteur } from '../src/moteur';
import {
  bouton, commencer, faite, figer, installerHorloge, ligneSeance, lire, onglet, ouvrir, passerTout, preuve,
  seancePrevue, titre, toucher,
} from './aide';

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const revenir = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));

test('m · séance commencée dimanche soir, finie après minuit : le bilan ne dit pas « 0 séance »', async ({ page }) => {
  await installerHorloge(page, '2027-01-03T23:40:00+01:00');
  await ouvrir(page);
  await figer(page, '2027-01-03T23:58:00+01:00');
  await commencer(page);
  await page.clock.pauseAt(new Date('2027-01-04T00:05:00+01:00'));
  await passerTout(page);
  await titre(page, 'Séance terminée');
  await preuve(page, 'm-bilan-apres-minuit-zero-seance');
  await expect(page.locator('main')).not.toContainText('0 séance sur');
});

test('l’application restée ouverte jusqu’au lendemain propose la séance du nouveau jour', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-12-28T23:00:00+01:00'));
  await ouvrir(page, '/', [ligneSeance(faite('h', '2026-12-28'), 1)]);
  await titre(page, 'C’est fait pour aujourd’hui');
  await page.clock.setSystemTime(new Date('2026-12-29T07:00:00+01:00'));
  await revenir(page);
  await titre(page, 'Aujourd’hui');
  await commencer(page);
});

test('horloge reculée d’une heure en pleine séance : le compte à rebours continue', async ({ page }) => {
  await installerHorloge(page);
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  const compte = async () => Number(await page.getByRole('timer').locator('span').first().innerText());
  await page.clock.runFor(2000);
  const avant = await compte();
  await page.clock.setSystemTime(new Date('2026-12-28T08:00:00'));
  await page.clock.runFor(3000);
  const apres = await compte();
  expect(avant - apres).toBeGreaterThanOrEqual(2);
  expect(avant - apres).toBeLessThanOrEqual(4);
});

test('horloge reculée d’un mois : la gêne reste écartée et le suivi s’ouvre', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2026-11-28T09:00:00'));
  const gene = faite('g', '2026-12-28', { statut: 'abandonnee', genes: [{ zone: 'genou', exerciceId: 'demi-squat' }] });
  await ouvrir(page, '/', [ligneSeance(faite('h', '2026-12-27'), 1), ligneSeance(gene, 2)]);
  await expect(page.getByRole('heading', { name: 'Au programme' })).toBeVisible();
  await expect(page.locator('main li').filter({ hasText: /^Demi-squat/ })).toHaveCount(0);
  await onglet(page, 'Suivi');
  await titre(page, 'Suivi');
  await expect(page.locator('main')).not.toContainText(/NaN|undefined|-\d/);
});

for (const fuseau of ['Pacific/Tahiti', 'Pacific/Kiritimati']) {
  test.describe(`voyage vers ${fuseau}`, () => {
    test.use({ timezoneId: fuseau });
    test('les jours enregistrés ne changent pas et rien n’est perdu', async ({ page }) => {
      await page.clock.setSystemTime(new Date('2026-12-28T12:00:00Z'));
      await ouvrir(page, '/suivi', [ligneSeance(faite('h', '2026-12-28'), 1)]);
      await titre(page, 'Suivi');
      expect((await lire<SeanceRealisee>(page, 'seances'))[0]!.dateLocale).toBe('2026-12-28');
      await expect(page.locator('main')).toContainText('1');
      await onglet(page, 'Aujourd’hui');
      await expect(bouton(page, 'Commencer').or(bouton(page, 'Faire une autre séance'))).toBeVisible();
    });
  });
}

test('passage à l’heure d’été : la semaine en cours compte les séances du samedi et du dimanche', async ({ page }) => {
  await page.clock.setSystemTime(new Date('2027-03-28T12:00:00'));
  await ouvrir(page, '/', [ligneSeance(faite('a', '2027-03-27'), 1), ligneSeance(faite('b', '2027-03-28'), 2)]);
  await titre(page, 'C’est fait pour aujourd’hui');
  await expect(page.locator('main')).toContainText('2');
  await expect(page.locator('main')).toContainText('séances sur 3');
});

/** Une séance interrompue en plein effort, il y a longtemps. */
function interrompue(date: string, dernierTicMs = Date.parse(`${date}T10:00:00+01:00`)): EtatLecteur {
  const seance = { ...seancePrevue(), id: `seance-${date}-1`, dateLocale: date };
  const index = seance.etapes.findIndex((e) => e.type === 'exercice' && e.phase === 'principal');
  return {
    ...creerLecteur(seance), statut: 'pause', dernierTicMs, actifMs: 120_000, indexEtape: index,
    indexMinimal: 0, resultats: seance.etapes.slice(0, index).map((_, i) => ({ indexEtape: i, resultat: 'faite' })),
  };
}

test('M · séance interrompue il y a 40 jours : on ne reprend pas en plein effort sans échauffement', async ({ page }) => {
  await installerHorloge(page);
  const etat = interrompue('2026-11-18');
  await ouvrir(page, '/', [['enCours', { cle: 'courant', valeur: etat }]]);
  await figer(page);
  const reprendre = bouton(page, 'Reprendre la séance');
  await expect(reprendre.or(bouton(page, 'Commencer'))).toBeVisible();
  await preuve(page, 'M-reprise-apres-40-jours');
  await expect(page.getByText('mieux vaut repartir avec un échauffement. Ce que tu as fait reste dans ton suivi.')).toBeVisible();
  expect((await lire<SeanceRealisee>(page, 'seances'))[0]!.actifSecondes).toBe(120);
  if (await reprendre.isVisible()) {
    await reprendre.click();
    await toucher(page, 'Reprendre');
    const nom = await page.getByRole('heading', { level: 1 }).innerText();
    const premier = etat.seance.etapes[etat.indexEtape]!;
    await preuve(page, 'M-reprise-apres-40-jours-en-seance');
    expect(nom, 'reprise directement dans la partie principale').not.toBe(
      CATALOGUE.find((c) => premier.type === 'exercice' && c.id === premier.exerciceId)!.nom);
  }
});

/* La limite d'une heure, application fermée puis rouverte. */
for (const [nom, decalageMin, reprend] of [
  ['59 minutes plus tard : la séance se reprend', 59, true],
  ['61 minutes plus tard : elle ne se reprend plus', 61, false],
  ['horloge reculée d’un mois : elle ne se reprend plus', -30 * 24 * 60, false],
] as const) {
  test(`limite d’une heure, ${nom}`, async ({ page }) => {
    const depart = Date.parse('2026-12-28T10:00:00+01:00');
    await page.clock.setSystemTime(new Date(depart));
    const etat = interrompue('2026-12-28', depart);
    await ouvrir(page, '/', [['enCours', { cle: 'courant', valeur: etat }]]);
    await titre(page, 'On reprend ?');
    await page.clock.setSystemTime(new Date(depart + decalageMin * 60_000));
    await page.reload();
    if (reprend) {
      await expect(bouton(page, 'Reprendre la séance')).toBeVisible();
    } else {
      await expect(page.getByText('mieux vaut repartir avec un échauffement. Ce que tu as fait reste dans ton suivi.')).toBeVisible();
      await expect(bouton(page, 'Commencer')).toBeVisible();
      expect(await lire(page, 'enCours')).toEqual([]);
      expect(await lire<SeanceRealisee>(page, 'seances')).toHaveLength(1);
    }
  });
}
