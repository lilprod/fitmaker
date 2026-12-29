/** Le bouton retour du téléphone avec chaque fenêtre ouverte, et les doubles appuis. */
import { expect, test, type Page } from '@playwright/test';
import type { SeanceRealisee } from '../src/contrats';
import {
  DATE, bouton, commencer, faite, figer, installerHorloge, ligneSeance, lire, onglet, ouvrir, preuve, titre, toucher,
} from './aide';

const fenetre = (page: Page) => page.getByRole('dialog');

test('m · « Filtrer » sur Exercices : retour ferme la fenêtre, sans quitter l’écran', async ({ page }) => {
  await ouvrir(page);
  await onglet(page, 'Exercices');
  await titre(page, 'Exercices');
  await bouton(page, 'Filtrer').click();
  await fenetre(page).getByRole('checkbox', { name: 'Jambes' }).click();
  await page.goBack();
  await preuve(page, 'M-filtres-retour');
  await titre(page, 'Exercices');
  await expect(fenetre(page)).toBeHidden();
});

for (const [nom, declencheur] of [
  ['« J’ai mal »', 'J’ai mal'],
  ['« Quitter la séance »', 'Quitter la séance'],
  ['« Sons, voix et vibrations »', 'Sons, voix et vibrations'],
] as const) {
  test(`M · en séance, fenêtre ${nom} : retour la ferme, sans quitter la séance`, async ({ page }) => {
    await installerHorloge(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ouvrir(page);
    await figer(page);
    await commencer(page);
    await toucher(page, 'Passer');
    await toucher(page, declencheur);
    await expect(fenetre(page)).toBeVisible();
    await page.goBack();
    await preuve(page, `M-seance-retour-${declencheur === 'J’ai mal' ? 'gene' : declencheur.startsWith('Quitter') ? 'quitter' : 'son'}`);
    await expect(bouton(page, 'Quitter la séance')).toBeVisible();
    await expect(fenetre(page)).toBeHidden();
  });
}

for (const [regler, titreFenetre] of [
  [/^Zones à ménager/, 'Zones à ménager'],
  [/^Matériel/, 'Ton matériel'],
  [/^Tout effacer$/, 'Tout effacer ?'],
] as const) {
  test(`réglages, fenêtre « ${titreFenetre} » : retour la ferme`, async ({ page }) => {
    await ouvrir(page);
    await onglet(page, 'Réglages');
    await bouton(page, regler).click();
    await expect(page.getByRole('dialog', { name: titreFenetre })).toBeVisible();
    await page.goBack();
    await expect(fenetre(page)).toBeHidden();
    await titre(page, 'Réglages');
  });
}

test('réglages, confirmation d’import : retour la ferme sans rien remplacer', async ({ page }) => {
  await ouvrir(page, '/', [ligneSeance(faite('a', DATE), 1)]);
  await onglet(page, 'Réglages');
  await page.getByLabel('Fichier de sauvegarde').setInputFiles({
    name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from('{}'),
  });
  await expect(page.getByRole('dialog', { name: /Remplacer/ })).toBeVisible();
  await page.goBack();
  await expect(fenetre(page)).toBeHidden();
  await titre(page, 'Réglages');
  expect(await lire(page, 'seances')).toHaveLength(1);
});

test('après le bilan, retour puis avant ne relancent aucune séance', async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await page.clock.runFor(5000);
  await toucher(page, 'Quitter la séance');
  await bouton(page, 'Quitter').click();
  await titre(page, 'C’est noté');
  await page.goBack();
  await titre(page, 'Aujourd’hui');
  await page.goForward();
  await expect(bouton(page, 'Quitter la séance')).toHaveCount(0);
  expect(await lire<SeanceRealisee>(page, 'seances')).toHaveLength(1);
});

/* ───── Doubles appuis ───── */

/** Deux appuis au même endroit, à 120 ms d'écart. */
async function appuyerDeuxFois(page: Page, nom: string | RegExp) {
  const boite = (await bouton(page, nom).boundingBox())!;
  const x = boite.x + boite.width / 2;
  const y = boite.y + boite.height / 2;
  await page.touchscreen.tap(x, y);
  await page.waitForTimeout(120);
  await page.touchscreen.tap(x, y);
}

test('double appui sur « Fermer » d’une fenêtre de réglage : on reste sur Réglages', async ({ page }) => {
  await ouvrir(page);
  await onglet(page, 'Réglages');
  await bouton(page, /^Niveau/).click();
  await expect(fenetre(page)).toBeVisible();
  await appuyerDeuxFois(page, 'Fermer');
  await expect(fenetre(page)).toBeHidden();
  await titre(page, 'Réglages');
});

test('double appui sur « Commencer » : une seule séance, rien de sauté', async ({ page }) => {
  await ouvrir(page);
  await appuyerDeuxFois(page, 'Commencer');
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
  await expect(fenetre(page)).toBeHidden();
  await titre(page, 'Prépare-toi');
});

test('double appui sur « Terminer » du bilan : on reste dans l’application, sur « Aujourd’hui »', async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page);
  await commencer(page);
  await bouton(page, 'Quitter la séance').click();
  await bouton(page, 'Quitter').click();
  await titre(page, 'C’est noté');
  await appuyerDeuxFois(page, 'Terminer');
  await expect(page).toHaveURL(/localhost:\d+\/$/);
  await titre(page, /Aujourd’hui|C’est fait/);
});

test('double appui sur « Faire un autre exercice » : la séance reste en pause', async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await toucher(page, 'J’ai mal');
  await fenetre(page).getByRole('button', { name: 'Genou', exact: true }).click();
  await appuyerDeuxFois(page, 'Faire un autre exercice');
  await expect(fenetre(page)).toBeHidden();
  await titre(page, 'Pause');
});

test('double appui sur « Quitter » : aucun ressenti n’est choisi à la place de la personne', async ({ page }) => {
  await installerHorloge(page);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await page.clock.runFor(8000);
  await toucher(page, 'Quitter la séance');
  await appuyerDeuxFois(page, 'Quitter');
  await titre(page, /C’est noté|Aujourd’hui/);
  const [seance] = await lire<SeanceRealisee>(page, 'seances');
  expect(seance!.ressenti).toBeNull();
});
