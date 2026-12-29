/** Clavier seul, lecteur d'écran (titres et annonces) et mouvement réduit. */
import { expect, test, type Page } from '@playwright/test';
import type { EtatLecteur } from '../src/contrats';
import { creerLecteur } from '../src/moteur';
import { RECENT, bouton, commencer, figer, installerHorloge, onglet, ouvrir, seancePrevue, titre, toucher } from './aide';

/** Tabule jusqu'à la commande nommée, puis l'actionne. */
async function auClavier(page: Page, nom: RegExp, touche = 'Enter') {
  for (let i = 0; i < 60; i++) {
    await page.keyboard.press('Tab');
    const ici = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      return e.getAttribute('aria-label') ?? e.innerText ?? '';
    });
    if (nom.test(ici.trim())) return page.keyboard.press(touche);
  }
  throw new Error(`« ${nom.source} » inatteignable au clavier`);
}

test('au clavier seul : de la première question au bilan', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByText('Question 1 sur 8')).toBeVisible();
  const parcours = [/^Bouger plus/, /^Je débute/, /^10/, /^3/, /^Rien de tout ça/, /^Aucune/, /^Sans saut/, /^Non, aucune/];
  for (const [i, nom] of parcours.entries()) {
    await expect(page.getByText(`Question ${i + 1} sur 8`)).toBeVisible();
    // À chaque nouvelle question le focus va au titre : on tabule une fois qu'il y est.
    if (i > 0) await expect(page.getByRole('heading', { level: 1 })).toBeFocused();
    await auClavier(page, nom);
  }
  await expect(bouton(page, 'Commencer')).toBeVisible();
  await auClavier(page, /^Changer la durée/);
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(bouton(page, 'Changer la durée')).toBeFocused();
  await auClavier(page, /^Commencer/);
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
  // Échap n'est écouté qu'une fois la séance montée : on recommence tant que la fenêtre n'est pas là.
  await expect(async () => {
    if (!(await page.getByRole('dialog').isVisible())) await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 500 });
  }).toPass();
  await expect(page.getByRole('dialog').getByRole('button').first()).toBeFocused();
  await auClavier(page, /^Quitter$/);
  await titre(page, 'C’est noté');
  await auClavier(page, /^Bien/, 'Space');
  await auClavier(page, /^Terminer/);
  await titre(page, /Aujourd’hui/);
});

test('m · chaque écran a son titre de page (WCAG 2.4.2)', async ({ page }) => {
  await ouvrir(page);
  const titres = [await page.title()];
  for (const nom of ['Exercices', 'Suivi', 'Réglages']) {
    await onglet(page, nom);
    await titre(page, nom);
    titres.push(await page.title());
  }
  expect(new Set(titres).size, `titres lus : ${titres.join(' | ')}`).toBe(4);
});

test('m · après un changement d’écran, le focus est placé dans le nouvel écran', async ({ page }) => {
  await ouvrir(page, '/exercices');
  await titre(page, 'Exercices');
  await page.getByRole('button', { name: /^Demi-squat/ }).focus();
  await page.keyboard.press('Enter');
  await titre(page, 'Demi-squat');
  expect(await page.evaluate(() => document.activeElement?.tagName), 'focus perdu sur le corps de page').not.toBe('BODY');
});

test('mouvement réduit : aucun dessin ne bouge, en séance comme sur les fiches', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installerHorloge(page);
  await ouvrir(page);
  const dessins = () => page.evaluate(() => [...document.querySelectorAll('svg path')].map((p) => p.getAttribute('d')).join());
  const immobile = async () => {
    const avant = await dessins();
    await page.clock.runFor(1500);
    expect(await dessins()).toBe(avant);
    expect(await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length)).toBe(0);
  };
  await expect(bouton(page, 'Commencer')).toBeVisible();
  await immobile();
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
  await immobile();
  await page.goto('/exercices/pantins');
  await titre(page, 'Pantins');
  await immobile();
});

for (const [faits, attendu] of [[1, '1 exercice fait sur'], [2, '2 exercices faits sur']] as const) {
  test(`m · reprise, lecteur d’écran : « ${attendu} »`, async ({ page }) => {
    const seance = seancePrevue();
    const rangs = seance.etapes.flatMap((e, i) => (e.type === 'exercice' ? [i] : []));
    const etat: EtatLecteur = {
      ...creerLecteur(seance), statut: 'pause', dernierTicMs: RECENT, actifMs: 30_000, indexEtape: rangs[faits]!,
      resultats: rangs.slice(0, faits).map((indexEtape) => ({ indexEtape, resultat: 'faite' as const })),
    };
    await ouvrir(page, '/', [['enCours', { cle: 'courant', valeur: etat }]]);
    await titre(page, 'On reprend ?');
    await expect(page.locator('main')).toContainText(`${attendu} 12`, { useInnerText: false });
  });
}
