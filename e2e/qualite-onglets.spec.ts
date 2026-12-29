/** Deux onglets (ou l'application installée et le navigateur) sur les mêmes données. */
import { expect, test, type Page } from '@playwright/test';
import type { EtatLecteur, SeanceRealisee } from '../src/contrats';
import {
  DATE, PROFIL, bouton, commencer, faite, figer, installerHorloge, lire, ouvrir, passerTout, preuve, titre, toucher,
} from './aide';

test.beforeEach(async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

async function enSeance(page: Page) {
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await page.clock.runFor(8000);
}

async function toutEffacer(page: Page) {
  await page.goto('/reglages');
  await bouton(page, 'Tout effacer').click();
  await page.getByRole('dialog').getByRole('checkbox').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tout effacer' }).click();
  await expect(page.getByText('Question 1 sur 8')).toBeVisible();
}

test('M1 · « Tout effacer » dans un onglet : la séance ouverte dans l’autre ne réécrit rien', async ({ page, context }) => {
  await enSeance(page);
  const autre = await context.newPage();
  await toutEffacer(autre);

  await page.bringToFront();
  await passerTout(page);
  await preuve(page, 'M1-apres-effacement-autre-onglet');
  await autre.reload();
  expect(await lire(autre, 'profil')).toEqual([]);
  expect(await lire(autre, 'seances'), 'séance réécrite après « Tout effacer »').toEqual([]);
  expect(await lire(autre, 'enCours')).toEqual([]);
});

test('M1 · import dans un onglet : la séance ouverte dans l’autre ne s’ajoute pas aux données importées', async ({ page, context }) => {
  await enSeance(page);
  const autre = await context.newPage();
  await autre.goto('/reglages');
  await autre.getByLabel('Fichier de sauvegarde').setInputFiles({
    name: 'copie.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({
      application: 'fitmaker', version: 1, profil: PROFIL,
      preferences: { theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true },
      historique: [faite('importee', '2026-12-01')], seanceEnCours: null,
    })),
  });
  await bouton(autre, 'Importer et remplacer').click();
  await expect(autre.getByText('Sauvegarde importée')).toBeVisible();

  await page.bringToFront();
  await passerTout(page);
  expect((await lire<SeanceRealisee>(autre, 'seances')).map((s) => s.id)).toEqual(['importee']);
});

test('m · séance finie dans un onglet puis quittée dans l’autre : elle reste « terminée »', async ({ page, context }) => {
  await enSeance(page);
  const autre = await context.newPage();
  await autre.goto('/');
  await titre(autre, 'On reprend ?');
  await bouton(autre, 'Reprendre la séance').click();
  await expect(bouton(autre, 'Quitter la séance')).toBeVisible();

  await page.bringToFront();
  await passerTout(page);
  await titre(page, 'Séance terminée');
  await bouton(page, /^Bien/).click();
  await expect(page.getByText('Parfait, on continue comme ça.')).toBeVisible();

  await autre.bringToFront();
  await bouton(autre, 'Quitter la séance').click();
  await bouton(autre, 'Quitter').click();
  // Le bilan montre la séance telle qu'elle est gardée : terminée.
  await titre(autre, 'Séance terminée');
  await preuve(autre, 'm-seance-terminee-devenue-abandonnee');
  const [seance] = await lire<SeanceRealisee>(autre, 'seances');
  expect({ statut: seance!.statut, ressenti: seance!.ressenti }).toEqual({ statut: 'terminee', ressenti: 'bien' });
});

test('autre séance lancée dans un second onglet : les gênes et les minutes de la première sont gardées', async ({ page, context }) => {
  await enSeance(page);
  await bouton(page, 'J’ai mal').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Genou', exact: true }).click();
  await bouton(page, 'Faire un autre exercice').click();
  await expect.poll(async () => (await lire<SeanceRealisee>(page, 'seances'))[0]?.genes.length).toBe(1);

  const autre = await context.newPage();
  await autre.goto('/');
  await titre(autre, 'On reprend ?');
  await bouton(autre, /nouvelle séance|autre séance/i).click();
  await commencer(autre);
  await expect.poll(async () => (await lire<EtatLecteur>(autre, 'enCours'))[0]?.statut).toBe('en_cours');
  const historique = await lire<SeanceRealisee>(autre, 'seances');
  expect(historique).toHaveLength(1);
  expect(historique[0]).toMatchObject({ dateLocale: DATE, genes: [{ zone: 'genou' }] });
  expect(historique[0]!.actifSecondes).toBeGreaterThan(0);

  // La première se termine : la seconde doit rester à reprendre.
  const seconde = (await lire<EtatLecteur>(autre, 'enCours'))[0]!.seance.id;
  await page.bringToFront();
  await passerTout(page);
  const enCours = await lire<EtatLecteur>(autre, 'enCours');
  expect(enCours.map((e) => e.seance.id), 'état de la seconde séance effacé ou écrasé').toEqual([seconde]);
});
