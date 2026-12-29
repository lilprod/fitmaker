/** Stockage refusé ou en panne, réseau coupé, requêtes vers l'extérieur, politique de sécurité. */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import {
  DATE, PROFIL, bouton, commencer, faite, ligneSeance, lire, onglet, ouvrir, preuve, surveillerDomaines, titre,
} from './aide';

test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime(new Date(`${DATE}T09:00:00`));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});


test('stockage refusé par le navigateur : un message clair, pas d’écran blanc', async ({ page }) => {
  await page.addInitScript(() => {
    IDBFactory.prototype.open = () => {
      throw new DOMException('refusé', 'SecurityError');
    };
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('refusé', 'SecurityError');
      },
    });
  });
  const erreurs: string[] = [];
  page.on('pageerror', (e) => erreurs.push(e.message));
  for (const chemin of ['/', '/suivi', '/reglages']) {
    await page.goto(chemin);
    await expect(page.getByRole('alert')).toContainText(/Impossible d.accéder au stockage/);
    await expect(bouton(page, 'Réessayer')).toBeVisible();
  }
  await page.goto('/exercices');
  await titre(page, 'Exercices');
  expect(erreurs).toEqual([]);
});

test('localStorage seul refusé : accueil, séance du jour et séance fonctionnent', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window, 'localStorage', {
      get: () => {
        throw new DOMException('refusé', 'SecurityError');
      },
    });
  });
  await ouvrir(page);
  await bouton(page, 'Une autre séance').click();
  await commencer(page);
});

test('stockage plein à la fin de l’accueil : les réponses sont annoncées non gardées, puis réessayables', async ({ page }) => {
  await page.addInitScript(() => {
    const vrai = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof vrai>) {
      if (this.name === 'profil' && !sessionStorage.getItem('libre')) throw new DOMException('plein', 'QuotaExceededError');
      return vrai.apply(this, args);
    };
  });
  await page.goto('/');
  for (const nom of [/Bouger plus/, /Je débute/, /^10/, /^3/, 'Rien de tout ça', 'Aucune', /Sans saut/, 'Non, aucune']) {
    await bouton(page, nom).click();
  }
  await expect(page.getByRole('alert')).toContainText('plein');
  await page.evaluate(() => sessionStorage.setItem('libre', '1'));
  await bouton(page, 'Non, aucune').click();
  await expect(bouton(page, 'Commencer')).toBeVisible();
});

/** La lecture pour l'export échoue tant que la panne est déclarée. */
async function panneExport(page: Page) {
  await page.addInitScript(() => {
    const vrai = IDBObjectStore.prototype.get;
    IDBObjectStore.prototype.get = function (...args: Parameters<typeof vrai>) {
      if (this.name === 'preferences' && sessionStorage.getItem('panne')) throw new DOMException('x', 'UnknownError');
      return vrai.apply(this, args);
    };
  });
}

test('m · copie ratée dans « Tout effacer » : le titre parle de la copie, pas de l’effacement', async ({ page }) => {
  await panneExport(page);
  await ouvrir(page, '/reglages', [ligneSeance(faite('a', DATE), 1)]);
  await bouton(page, 'Tout effacer').click();
  await page.evaluate(() => sessionStorage.setItem('panne', '1'));
  await page.getByRole('dialog').getByRole('button', { name: 'Enregistrer une copie d’abord' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible();
  await preuve(page, 'M-copie-ratee-rien-n-a-ete-efface');
  await expect(page.getByRole('dialog').getByRole('alert')).not.toContainText('Rien n’a été effacé');
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText(/copie/i);
});

test('m · après une copie ratée, « Tout effacer » ne s’ouvre pas sur un échec d’effacement', async ({ page }) => {
  await panneExport(page);
  await ouvrir(page, '/reglages', [ligneSeance(faite('a', DATE), 1)]);
  await expect(bouton(page, 'Enregistrer une copie')).toBeVisible();
  await page.evaluate(() => sessionStorage.setItem('panne', '1'));
  await bouton(page, 'Enregistrer une copie').click();
  await expect(page.getByText('Copie pas enregistrée')).toBeVisible();
  await bouton(page, 'Tout effacer').click();
  await expect(page.getByRole('dialog', { name: 'Tout effacer ?' })).toBeVisible();
  await expect(page.getByRole('dialog')).not.toContainText('Rien n’a été effacé');
});

test('effacement raté : rien n’est perdu et c’est dit', async ({ page }) => {
  await page.addInitScript(() => {
    IDBObjectStore.prototype.clear = () => {
      throw new DOMException('x', 'UnknownError');
    };
  });
  await ouvrir(page, '/reglages', [ligneSeance(faite('a', DATE), 1)]);
  await bouton(page, 'Tout effacer').click();
  await page.getByRole('dialog').getByRole('checkbox').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Tout effacer' }).click();
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Rien n’a été effacé');
  expect(await lire(page, 'seances')).toHaveLength(1);
});

for (const [nom, motif] of [['le script de l’application', '**/assets/*.js'], ['tous les scripts', '**/*.js']] as const) {
  test(`m · réseau coupé au premier lancement (${nom}) : un message et « Réessayer » qui ouvre l’application`, async ({ page }) => {
    await page.route(motif, (route) => route.abort('internetdisconnected'));
    await page.goto('/');
    await preuve(page, `m8-reseau-coupe-${motif.includes('assets') ? 'script' : 'tous-les-scripts'}`);
    // Sans aucun script, seul un délai de 12 s (index.html) peut le montrer.
    await expect(page.getByRole('heading', { name: 'FitMaker ne s’est pas chargé' })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText('Vérifie ta connexion, puis réessaie.')).toBeVisible();
    const reessayer = page.getByRole('link', { name: 'Réessayer' });
    await expect(reessayer).toBeVisible();
    expect((await reessayer.boundingBox())!.height).toBeGreaterThanOrEqual(48);
    // Le réseau revient.
    await page.unroute(motif);
    await reessayer.click();
    await expect(page.getByText('Question 1 sur 8')).toBeVisible();
    await expect(page.locator('#secours')).toBeHidden();
  });
}

test('hors ligne dès la fin de la première visite : chaque écran s’ouvre, polices comprises', async ({ page, context }) => {
  await ouvrir(page, '/', [ligneSeance(faite('a', DATE), 1)]);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  const ratees: string[] = [];
  page.on('requestfailed', (r) => ratees.push(r.url()));
  for (const chemin of ['/', '/exercices', '/exercices/demi-squat', '/suivi', '/reglages', '/reglages/sante', '/reglages/securite', '/fin/a', '/bienvenue/1']) {
    await page.goto(chemin);
    await expect(page.getByRole('heading', { level: 1 }).first()).toBeAttached();
  }
  expect(ratees).toEqual([]);
  expect(await page.evaluate(async () => { await document.fonts.ready; return [...document.fonts].filter((f) => f.status === 'error').length; })).toBe(0);
});

test('aucune requête vers un autre domaine sur tous les parcours, service worker compris', async ({ page, context, baseURL }) => {
  const externes = surveillerDomaines(context, baseURL!);
  await ouvrir(page);
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await bouton(page, 'Une autre séance').click();
  await commencer(page);
  await bouton(page, 'Passer').click();
  await bouton(page, 'Quitter la séance').click();
  await bouton(page, 'Quitter').click();
  await titre(page, 'C’est noté');
  await bouton(page, 'Terminer').click();
  for (const nom of ['Exercices', 'Suivi', 'Réglages']) {
    await onglet(page, nom);
    await titre(page, nom);
  }
  await Promise.all([page.waitForEvent('download'), bouton(page, 'Enregistrer une copie').click()]);
  await bouton(page, /^Informations de santé/).click();
  await titre(page, 'Santé');
  expect(externes).toEqual([]);
});

test.describe('sous la politique de sécurité publiée (netlify.toml)', () => {
  test.use({ serviceWorkers: 'block' });

  test('aucune violation pendant les parcours', async ({ page }) => {
    const politique = /Content-Security-Policy = "([^"]+)"/.exec(readFileSync('netlify.toml', 'utf8'))![1]!;
    await page.route('**/*', async (route) => {
      const reponse = await route.fetch();
      await route.fulfill({ response: reponse, headers: { ...reponse.headers(), 'content-security-policy': politique } });
    });
    const violations: string[] = [];
    page.on('console', (m) => {
      if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
    });
    await ouvrir(page, '/', [], { ...PROFIL, objectif: 'mobilite' });
    await commencer(page);
    await bouton(page, 'Passer').click();
    await bouton(page, 'Quitter la séance').click();
    await bouton(page, 'Quitter').click();
    await titre(page, 'C’est noté');
    await bouton(page, 'Terminer').click();
    await onglet(page, 'Réglages');
    await bouton(page, /Élan/).click();
    await Promise.all([page.waitForEvent('download'), bouton(page, 'Enregistrer une copie').click()]);
    await onglet(page, 'Exercices');
    await titre(page, 'Exercices');
    expect(violations).toEqual([]);
  });
});

test('m · message d’erreur : la même apostrophe que le reste de l’interface', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'indexedDB', { get: () => { throw new DOMException('refus', 'SecurityError'); } }));
  await page.goto('/');
  const message = page.getByText(/Impossible d.accéder au stockage/);
  await expect(message).toBeVisible();
  await expect(message).not.toContainText("'");
});
