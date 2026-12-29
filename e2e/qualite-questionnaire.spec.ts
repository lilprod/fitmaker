/**
 * Le questionnaire de sécurité : les quatre phrases et la mention « adultes » doivent être à l'écran
 * quand « Non, aucune » est sous le pouce. Elles sont le seul garde-fou médical.
 */
import { expect, test, type Page } from '@playwright/test';
import { bouton, ouvrir, preuve } from './aide';

/** Recopiées de l'écran (src/ecrans/questions.tsx ne s'importe pas hors de Vite). */
const PHRASES = [
  'Un professionnel de santé m’a déconseillé l’effort, ou signalé un problème cardiaque.',
  'J’ai des douleurs à la poitrine, des vertiges ou des pertes de connaissance.',
  'Je suis enceinte, ou j’ai accouché ou été opéré(e) récemment.',
  'J’ai une maladie ou une blessure qu’un effort pourrait aggraver.',
  // SANTE_SECURITE.md, section 1 : « l'écran le précise ».
  'FitMaker s’adresse aux adultes.',
];

async function jusquaLaSante(page: Page) {
  await page.goto('/');
  for (const nom of [/Bouger plus/, /Je débute/, /^10/, /^3/, 'Rien de tout ça', 'Aucune', /Sans saut/]) {
    await bouton(page, nom).click();
  }
  await expect(page.getByText('Question 8 sur 8')).toBeVisible();
}

/** Les phrases entièrement lisibles sans défiler. */
const lisibles = (page: Page) =>
  page.evaluate((phrases) => phrases.filter((texte) => {
    const p = [...document.querySelectorAll('p')].find((e) => e.textContent === texte)!;
    const r = p.getBoundingClientRect();
    // Six pixels de marge : on juge les lettres, pas l’interligne.
    return [r.top + 6, r.bottom - 6].every((y) => {
      const dessus = document.elementFromPoint(r.left + 4, y);
      return dessus !== null && p.contains(dessus);
    });
  }).length, PHRASES);

for (const [largeur, hauteur] of [[360, 740], [360, 640], [320, 568], [740, 360]] as const) {
  for (const [nom, preparer] of [
    ['premier lancement', jusquaLaSante],
    ['depuis les réglages', async (page: Page) => {
      await ouvrir(page, '/reglages/securite');
      await expect(bouton(page, 'Non, aucune')).toBeVisible();
    }],
  ] as const) {
    test(`M · ${nom}, ${largeur} × ${hauteur} : les phrases et la mention « adultes » sont visibles avec « Non, aucune »`, async ({ page }) => {
      await page.setViewportSize({ width: largeur, height: hauteur });
      await preparer(page);
      await page.evaluate(() => document.fonts.ready);
      await preuve(page, `M-questionnaire-${nom === 'premier lancement' ? 'accueil' : 'reglages'}-${largeur}x${hauteur}`);
      expect(await lisibles(page)).toBe(PHRASES.length);
    });
  }
}
