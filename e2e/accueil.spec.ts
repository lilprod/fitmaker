import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

test('l’accueil s’affiche, sans défaut d’accessibilité détecté ni requête externe', async ({ page, baseURL }) => {
  const externes: string[] = [];
  page.on('request', (requete) => {
    const url = new URL(requete.url());
    if (url.protocol.startsWith('http') && url.origin !== baseURL) externes.push(url.href);
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1, name: 'FitMaker' })).toBeVisible();

  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations).toEqual([]);
  expect(externes).toEqual([]);
});

test('après la première visite, l’accueil se recharge hors ligne', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  // La première visite n'est pas encore contrôlée par le service worker.
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'FitMaker' })).toBeVisible();
});
