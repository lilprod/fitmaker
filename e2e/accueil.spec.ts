/**
 * Écrans hors séance. Avec CAPTURES=<dossier>, chaque écran vérifié est aussi photographié
 * à 360 et 1280 px.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { SeanceRealisee } from '../src/contrats';
import { proposer } from '../src/ecrans/seanceDuJour';
import { creerLecteur } from '../src/moteur';
import { PROFIL_FACTICE } from '../src/exemples/profil';

const TAILLES = [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
];
const DATE = '2026-12-28';

test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime(new Date(`${DATE}T09:00:00`));
});

/** Accessibilité aux deux largeurs, et capture si demandée. */
async function controler(page: Page, nom: string) {
  for (const taille of TAILLES) {
    await page.setViewportSize(taille);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect.soft(violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(', ')}`), `${nom} ${taille.width}`).toEqual([]);
    if (process.env.CAPTURES) {
      await page.screenshot({ path: `${process.env.CAPTURES}/${nom}-${taille.width}.png` });
    }
  }
  await page.setViewportSize(TAILLES[0]!);
}

const question = (page: Page, rang: number) => expect(page.getByText(`Question ${rang} sur 8`)).toBeVisible();
const bouton = (page: Page, nom: string | RegExp) => page.getByRole('button', { name: nom });
const titre = (page: Page, nom: string | RegExp) => expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();

/** Les huit réponses les plus courtes. */
const PARCOURS: readonly (string | RegExp)[] = [
  /Bouger plus/, /Je débute/, /^10/, /^3/, 'Rien de tout ça', 'Aucune', /Sans saut/, 'Non, aucune',
];

async function inscrire(page: Page) {
  await page.goto('/');
  for (const [i, nom] of PARCOURS.entries()) {
    await question(page, i + 1);
    await bouton(page, nom).click();
  }
  await expect(bouton(page, 'Commencer')).toBeVisible();
}

/** Écrit directement dans la base de l'application, déjà créée par la première visite. */
async function deposer(page: Page, magasin: 'seances' | 'enCours', ligne: unknown) {
  await page.evaluate(
    ([nom, valeur]) =>
      new Promise<void>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('fitmaker');
        ouverture.onsuccess = () => {
          const transaction = ouverture.result.transaction(nom as string, 'readwrite');
          transaction.objectStore(nom as string).put(valeur);
          transaction.oncomplete = () => {
            ouverture.result.close();
            resoudre();
          };
          transaction.onerror = () => rejeter(transaction.error);
        };
      }),
    [magasin, ligne] as const,
  );
}

function seanceDuJour() {
  const { resultat } = proposer(
    { ...PROFIL_FACTICE, materiel: [] }, [], { date: DATE, variante: 0, minutes: null },
  );
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}

test('premier lancement jusqu’à « Commencer » en 12 touches au plus, sans requête externe', async ({ page, baseURL }) => {
  const externes: string[] = [];
  page.on('request', (requete) => {
    const url = new URL(requete.url());
    if (url.protocol.startsWith('http') && url.origin !== baseURL) externes.push(url.href);
  });
  await page.goto('/');
  let touches = 0;
  const toucher = async (nom: string | RegExp) => {
    await bouton(page, nom).tap();
    touches += 1;
  };
  for (const [i, nom] of PARCOURS.entries()) {
    await question(page, i + 1);
    await controler(page, `p1-${i + 1}`);
    await toucher(nom);
  }
  await titre(page, 'Aujourd’hui');
  await expect(bouton(page, 'Commencer')).toBeVisible();
  await controler(page, 'p2');
  await toucher('Commencer');
  await expect(page).toHaveURL(/\/seance$/);
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
  expect(touches).toBeLessThanOrEqual(12);
  expect(externes).toEqual([]);
});

test('le bouton retour : questions, fenêtre de durée, réglages, séance interrompue', async ({ page }) => {
  await page.goto('/');
  await bouton(page, /Bouger plus/).click();
  await question(page, 2);
  await bouton(page, /Je débute/).click();
  await question(page, 3);
  await page.goBack();
  await question(page, 2);
  await page.goBack();
  await question(page, 1);

  await inscrire(page);
  // Les questions ne sont plus derrière « Aujourd'hui ».
  await expect(page).toHaveURL(/\/$/);

  await bouton(page, 'Changer la durée').click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await controler(page, 'p2-duree');
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await bouton(page, 'Changer la durée').click();
  await page.getByRole('dialog').getByRole('button', { name: /^20/ }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await expect(page.locator('main section').first()).toContainText(/(19|20|21)\s*minutes/);

  await page.getByRole('link', { name: 'Réglages' }).click();
  await titre(page, 'Réglages');
  await page.goBack();
  await titre(page, 'Aujourd’hui');

  await bouton(page, 'Commencer').click();
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
  await page.clock.fastForward(5000);
  await page.goBack();
  await titre(page, 'On reprend ?');
  await controler(page, 'p2-reprise');
  await bouton(page, 'Reprendre la séance').click();
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
});

test('la séance du jour survit au rechargement ; « une autre séance » la change', async ({ page }) => {
  await inscrire(page);
  const programme = () => page.locator('li').allInnerTexts();
  const avant = await programme();
  await page.reload();
  await expect(bouton(page, 'Commencer')).toBeVisible();
  expect(await programme()).toEqual(avant);
  await bouton(page, 'Une autre séance').click();
  await expect.poll(programme).not.toEqual(avant);
  const apres = await programme();
  await page.reload();
  await expect(bouton(page, 'Commencer')).toBeVisible();
  expect(await programme()).toEqual(apres);
});

test('quitter la séance mène au bilan, qui garde le ressenti', async ({ page }) => {
  await inscrire(page);
  await bouton(page, 'Commencer').click();
  await bouton(page, 'Quitter la séance').click();
  await page.getByRole('button', { name: 'Quitter', exact: true }).click();
  await titre(page, 'C’est noté');
  await controler(page, 'p4-arretee');
  await bouton(page, /^Bien/).click();
  await expect(page.getByText('Parfait, on continue comme ça.')).toBeVisible();
  await page.reload();
  await expect(bouton(page, /^Bien/)).toHaveAttribute('aria-pressed', 'true');
  await bouton(page, 'Terminer').click();
  await titre(page, 'Aujourd’hui');
});

test('bilan d’une séance terminée, puis jour de repos', async ({ page }) => {
  await inscrire(page);
  const seance = seanceDuJour();
  const faite: SeanceRealisee = {
    id: seance.id, seance, dateLocale: DATE, statut: 'terminee', actifSecondes: 420,
    resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'faite' as const })),
    ressenti: null, genes: [],
  };
  await deposer(page, 'seances', { id: faite.id, dateLocale: DATE, rang: 1, valeur: faite });
  await page.goto(`/fin/${faite.id}`);
  await titre(page, 'Séance terminée');
  await controler(page, 'p4');
  await bouton(page, 'Terminer').click();
  await titre(page, 'C’est fait pour aujourd’hui');
  await controler(page, 'p2-fait');
});

test('une séance interrompue est proposée au retour', async ({ page }) => {
  await inscrire(page);
  const etat = { ...creerLecteur(seanceDuJour()), statut: 'pause' as const, dernierTicMs: Date.parse(`${DATE}T08:59:00`), actifMs: 20_000 };
  await deposer(page, 'enCours', { cle: 'courant', valeur: etat });
  await page.reload();
  await titre(page, 'On reprend ?');
});

test('questionnaire positif, puis réglages qui ne permettent aucune séance', async ({ page }) => {
  await page.goto('/');
  for (const nom of PARCOURS.slice(0, 5)) await bouton(page, nom).click();
  await question(page, 6);
  for (const zone of ['Nuque', 'Épaule', 'Poignet', 'Dos', 'Hanche', 'Genou', 'Cheville']) {
    await page.getByRole('checkbox', { name: zone }).click();
  }
  await bouton(page, 'Continuer').click();
  await bouton(page, /Sans saut/).click();
  await bouton(page, 'Oui, au moins une').click();
  await titre(page, /professionnel de santé/);
  await controler(page, 'p1-avis');
  await bouton(page, 'Voir ma séance douce').click();
  await expect(page.getByText('Pas assez d’exercices pour cette séance')).toBeVisible();
  await controler(page, 'p2-impossible');
});

test('le thème choisi s’applique sans rechargement, et dès le premier affichage ensuite', async ({ page }) => {
  await inscrire(page);
  await page.getByRole('link', { name: 'Réglages' }).click();
  await titre(page, 'Réglages');
  await controler(page, 'reglages');
  const fond = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const avant = await fond();
  await bouton(page, /Élan/).click();
  await bouton(page, 'Sombre').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'elan');
  expect(await fond()).not.toBe(avant);
  await controler(page, 'reglages-elan-sombre');
  const choisi = await fond();

  // Relevé au moment où le premier écran apparaît.
  await page.addInitScript(() => {
    new MutationObserver((_, observateur) => {
      if (!document.querySelector('#racine > *')) return;
      (window as unknown as { premierFond: string }).premierFond = getComputedStyle(document.body).backgroundColor;
      observateur.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  await page.reload();
  await titre(page, 'Réglages');
  expect(await page.evaluate(() => (window as unknown as { premierFond: string }).premierFond)).toBe(choisi);
  await expect(page.locator('html')).toHaveAttribute('data-apparence', 'sombre');
  await page.getByRole('link', { name: 'Aujourd’hui' }).click();
  await titre(page, 'Aujourd’hui');
  await controler(page, 'p2-elan-sombre');
});

test('après la première visite, l’application se recharge hors ligne', async ({ page, context }) => {
  await inscrire(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  // La première visite n'est pas encore contrôlée par le service worker.
  await page.reload();
  await page.waitForFunction(() => navigator.serviceWorker.controller !== null);

  await context.setOffline(true);
  await page.reload();
  await titre(page, 'Aujourd’hui');
  await expect(page.getByText('Tu es hors ligne. Ta séance fonctionne quand même.')).toBeVisible();
});

test('sur grand écran, l’action principale reste visible sans défiler', async ({ page }) => {
  await inscrire(page);
  for (const taille of [{ width: 1280, height: 800 }, { width: 1000, height: 620 }]) {
    await page.setViewportSize(taille);
    for (const nom of ['Commencer', 'Changer la durée', 'Une autre séance']) {
      await expect(bouton(page, nom)).toBeInViewport({ ratio: 1 });
    }
  }
});

test('le thème mémorisé est posé avant le chargement de l’application', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('fitmaker.apparence', JSON.stringify({ theme: 'elan', apparence: 'sombre' }));
  });
  await page.route('**/assets/*.js', (route) => route.abort());
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'elan');
  await expect(page.locator('html')).toHaveAttribute('data-apparence', 'sombre');
});
