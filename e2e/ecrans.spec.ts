/**
 * Exercices, suivi, réglages et cas limites. Chaque écran passe axe dans les deux thèmes, les deux
 * apparences et aux deux largeurs. Avec CAPTURES=<dossier>, il est aussi photographié.
 */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFile } from 'node:fs/promises';
import type { EtatLecteur, Profil, SeanceRealisee } from '../src/contrats';
import { proposer } from '../src/ecrans/seanceDuJour';
import { PROFIL_FACTICE } from '../src/exemples/profil';
import { creerLecteur } from '../src/moteur';

const DATE = '2026-12-28';
const PROFIL: Profil = { ...PROFIL_FACTICE, materiel: [] };
const TAILLES = [
  { width: 360, height: 740 },
  { width: 1280, height: 800 },
];

test.beforeEach(async ({ page }) => {
  await page.clock.setSystemTime(new Date(`${DATE}T09:00:00`));
  await page.emulateMedia({ reducedMotion: 'reduce' });
});

const bouton = (page: Page, nom: string | RegExp) =>
  page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
const titre = (page: Page, nom: string | RegExp) =>
  expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();
const onglet = (page: Page, nom: string) => page.getByRole('link', { name: nom }).click();

/** Accessibilité : 2 thèmes, 2 apparences, 2 largeurs. */
async function controler(page: Page, nom: string) {
  for (const taille of TAILLES) {
    await page.setViewportSize(taille);
    for (const theme of ['gymnase', 'elan']) {
      for (const apparence of ['clair', 'sombre']) {
        await page.evaluate(
          ([t, a]) => Object.assign(document.documentElement.dataset, { theme: t, apparence: a }),
          [theme, apparence],
        );
        const { violations } = await new AxeBuilder({ page }).analyze();
        expect
          .soft(
            violations.map((v) => `${v.id} : ${v.nodes.map((n) => n.target).join(', ')}`),
            `${nom} ${taille.width} ${theme} ${apparence}`,
          )
          .toEqual([]);
        if (process.env.CAPTURES && theme === 'gymnase' && apparence === 'clair') {
          await page.screenshot({ path: `${process.env.CAPTURES}/${nom}-${taille.width}.png` });
        }
      }
    }
  }
  await page.setViewportSize(TAILLES[0]!);
}

/* ───── Données posées dans la base de l'application ───── */

type Ligne = [magasin: 'profil' | 'seances' | 'enCours', valeur: unknown];

async function deposer(page: Page, lignes: readonly Ligne[]) {
  await page.evaluate(
    (aEcrire) =>
      new Promise<void>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('fitmaker');
        ouverture.onsuccess = () => {
          const transaction = ouverture.result.transaction(['profil', 'seances', 'enCours'], 'readwrite');
          for (const [magasin, valeur] of aEcrire) transaction.objectStore(magasin).put(valeur);
          transaction.oncomplete = () => {
            ouverture.result.close();
            resoudre();
          };
          transaction.onerror = () => rejeter(transaction.error);
        };
      }),
    lignes,
  );
}

async function lire<T>(page: Page, magasin: 'profil' | 'seances' | 'enCours'): Promise<T[]> {
  return page.evaluate(
    (nom) =>
      new Promise<unknown[]>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('fitmaker');
        ouverture.onsuccess = () => {
          const demande = ouverture.result.transaction(nom).objectStore(nom).getAll();
          demande.onsuccess = () => {
            ouverture.result.close();
            resoudre((demande.result as { valeur: unknown }[]).map((l) => l.valeur));
          };
          demande.onerror = () => rejeter(demande.error);
        };
      }),
    magasin,
  ) as Promise<T[]>;
}

function seanceDuJour() {
  const { resultat } = proposer(PROFIL, [], { date: DATE, variante: 0, minutes: null });
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}

function faite(id: string, dateLocale: string, ajout: Partial<SeanceRealisee> = {}): SeanceRealisee {
  const seance = { ...seanceDuJour(), id, dateLocale };
  return {
    id, seance, dateLocale, statut: 'terminee', actifSecondes: 600,
    resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'faite' as const })),
    ressenti: 'bien', genes: [], ...ajout,
  };
}
const ligneSeance = (s: SeanceRealisee, rang: number): Ligne => [
  'seances', { id: s.id, dateLocale: s.dateLocale, rang, valeur: s },
];
const HISTORIQUE = [
  '2026-10-13', '2026-10-20', '2026-10-22', '2026-11-03', '2026-11-05', '2026-11-07', '2026-11-24', '2026-12-01',
  '2026-12-08', '2026-12-10', '2026-12-22', '2026-12-24',
].map((date) => faite(`s-${date}`, date));
const historique = (liste = HISTORIQUE) => liste.map(ligneSeance);

/** Une personne déjà inscrite, sur la page demandée. */
async function ouvrir(page: Page, chemin: string, lignes: readonly Ligne[] = [], profil = PROFIL) {
  await page.goto('/');
  await expect(page.getByText('Question 1 sur 8')).toBeVisible();
  await deposer(page, [['profil', { cle: 'courant', valeur: profil }], ...lignes]);
  await page.goto(chemin);
}

/* ───── Accessibilité de chaque écran ───── */

const ECRANS: readonly (readonly [string, (page: Page) => Promise<void>])[] = [
  ['p5', async (page) => {
    await ouvrir(page, '/exercices');
    await titre(page, 'Exercices');
  }],
  ['p5-filtrer', async (page) => {
    await ouvrir(page, '/exercices');
    await bouton(page, 'Filtrer').click();
    await page.getByRole('dialog').getByRole('checkbox', { name: 'Jambes' }).click();
  }],
  ['p5-aucun', async (page) => {
    await ouvrir(page, '/exercices?corps=souplesse&niveau=3');
    await expect(page.getByText('Aucun exercice avec tous ces filtres')).toBeVisible();
  }],
  ['p5-fiche', async (page) => {
    await ouvrir(page, '/exercices/demi-squat');
    await titre(page, /squat/i);
  }],
  ['p5-fiche-avis', async (page) => {
    await ouvrir(page, '/exercices/demi-squat', [], { ...PROFIL, zonesSensibles: ['genou'] });
    await expect(page.getByText('Pas dans tes séances')).toBeVisible();
  }],
  ['p5-introuvable', async (page) => {
    await ouvrir(page, '/exercices/disparu');
    await expect(page.getByText('Cet exercice n’est plus dans la liste')).toBeVisible();
  }],
  ['p6', async (page) => {
    await ouvrir(page, '/suivi', historique());
    await expect(page.getByText('Tes 12 dernières semaines')).toBeVisible();
    // Aucun mot de reproche, même avec des semaines vides.
    await page.getByText('Voir les chiffres').click();
    await expect(page.locator('main')).not.toContainText(/manqu|raté|perdu|seulement|échec/i);
  }],
  ['p6-vide', async (page) => {
    await ouvrir(page, '/suivi');
    await expect(page.getByText('Ta première séance s’affichera ici')).toBeVisible();
  }],
  ['p7', async (page) => {
    await ouvrir(page, '/reglages', historique());
    await expect(page.getByText('Tes données', { exact: true })).toBeVisible();
    await expect(page.getByText(/Ton navigateur/)).toBeVisible();
  }],
  ['p7-materiel', async (page) => {
    await ouvrir(page, '/reglages?regler=materiel');
    await expect(page.getByRole('dialog', { name: 'Ton matériel' })).toBeVisible();
  }],
  ['p7-effacer', async (page) => {
    await ouvrir(page, '/reglages?regler=effacer', historique());
    await expect(page.getByRole('dialog', { name: /Tout effacer/ })).toBeVisible();
  }],
  ['p7-importer', async (page) => {
    await ouvrir(page, '/reglages');
    await page.getByLabel('Fichier de sauvegarde').setInputFiles({
      name: 'copie.json', mimeType: 'application/json', buffer: Buffer.from('{}'),
    });
    await expect(page.getByRole('dialog', { name: /Remplacer/ })).toBeVisible();
  }],
  ['p7-sante', async (page) => {
    await ouvrir(page, '/reglages/sante');
    await titre(page, 'Santé');
  }],
  ['p7-securite', async (page) => {
    await ouvrir(page, '/reglages/securite');
    await expect(bouton(page, 'Non, aucune')).toBeVisible();
  }],
  ['p7-securite-avis', async (page) => {
    await ouvrir(page, '/reglages/securite?avis=');
    await expect(bouton(page, 'Garder des séances douces')).toBeVisible();
  }],
  ['p4-niveau', async (page) => {
    const faciles = ['2026-12-20', '2026-12-22', '2026-12-24', DATE].map((date) =>
      faite(`f-${date}`, date, { ressenti: date === DATE ? null : 'trop_facile' }),
    );
    await ouvrir(page, `/fin/f-${DATE}`, historique(faciles));
    await bouton(page, /^Trop facile/).click();
    await expect(bouton(page, 'Passer au niveau Régulier')).toBeVisible();
  }],
  ['p2-reprise', async (page) => {
    const etat: EtatLecteur = { ...creerLecteur(seanceDuJour()), statut: 'pause', dernierTicMs: Date.parse(`${DATE}T08:59:00`), actifMs: 20_000 };
    await ouvrir(page, '/', [['enCours', { cle: 'courant', valeur: etat }]]);
    await titre(page, 'On reprend ?');
  }],
];

for (const [nom, preparer] of ECRANS) {
  test(`accessibilité : ${nom}`, async ({ page }) => {
    await preparer(page);
    await controler(page, nom);
  });
}

/* ───── Navigation ───── */

test('le bouton retour, d’onglet en onglet, d’une fiche et d’une fenêtre', async ({ page }) => {
  await ouvrir(page, '/', historique());
  await titre(page, 'Aujourd’hui');
  await onglet(page, 'Exercices');
  await titre(page, 'Exercices');
  await onglet(page, 'Suivi');
  await titre(page, 'Suivi');
  // Les onglets ne s'empilent pas : « retour » ramène à Aujourd'hui.
  await page.goBack();
  await titre(page, 'Aujourd’hui');

  // Une fiche, puis un autre onglet, puis retour.
  await onglet(page, 'Exercices');
  await bouton(page, 'Filtrer').click();
  await page.getByRole('dialog').getByRole('checkbox', { name: 'Jambes' }).click();
  await bouton(page, /^Voir \d+ exercices/).click();
  const tuile = page.locator('main li button').last();
  const nom = (await tuile.locator('span').nth(1).textContent())!;
  await tuile.click();
  await titre(page, nom);
  await page.goBack();
  // Les filtres et la place dans la liste sont retrouvés.
  await expect(page).toHaveURL(/corps=jambes/);
  await expect(tuile).toBeInViewport();
  await tuile.click();
  await onglet(page, 'Réglages');
  await titre(page, 'Réglages');
  await page.goBack();
  await titre(page, 'Aujourd’hui');

  await onglet(page, 'Réglages');
  await bouton(page, /^Niveau/).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('dialog')).toBeHidden();
  await titre(page, 'Réglages');
  await bouton(page, /^Informations de santé/).click();
  await titre(page, 'Santé');
  await onglet(page, 'Aujourd’hui');
  await titre(page, 'Aujourd’hui');
});

/* ───── Données ───── */

test('une copie enregistrée se réimporte, thème compris', async ({ page }) => {
  await ouvrir(page, '/reglages', historique());
  await bouton(page, /Élan/).click();
  const [telechargement] = await Promise.all([
    page.waitForEvent('download'),
    bouton(page, 'Enregistrer une copie').click(),
  ]);
  expect(telechargement.suggestedFilename()).toBe(`fitmaker-${DATE}.json`);
  const copie = await readFile(await telechargement.path());

  await bouton(page, /Gymnase/).click();
  await page.getByLabel('Fichier de sauvegarde').setInputFiles({
    name: 'copie.json', mimeType: 'application/json', buffer: copie,
  });
  await bouton(page, 'Importer et remplacer').click();
  await expect(page.getByText('Sauvegarde importée')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'elan');
  expect(await lire(page, 'seances')).toHaveLength(HISTORIQUE.length);
});

test('tout effacer : export proposé, accueil initial, et aucun retour vers les données', async ({ page }) => {
  await ouvrir(page, '/', historique());
  await bouton(page, 'Une autre séance').click();
  await onglet(page, 'Suivi');
  await titre(page, 'Suivi');
  await onglet(page, 'Réglages');
  await bouton(page, /Élan/).click();
  await bouton(page, 'Tout effacer').click();
  const fenetre = page.getByRole('dialog');
  await expect(fenetre.getByRole('button', { name: 'Enregistrer une copie d’abord' })).toBeVisible();
  await expect(fenetre.getByRole('button', { name: 'Tout effacer' })).toBeDisabled();
  await fenetre.getByRole('checkbox').click();
  await fenetre.getByRole('button', { name: 'Tout effacer' }).click();

  await expect(page.getByText('Question 1 sur 8')).toBeVisible();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'gymnase');
  for (const magasin of ['profil', 'seances', 'enCours'] as const) expect(await lire(page, magasin)).toEqual([]);
  expect(await page.evaluate(() => localStorage.getItem('fitmaker.jour'))).toBeNull();
  expect(await page.evaluate(() => localStorage.getItem('fitmaker.apparence'))).not.toContain('elan');

  await page.goBack();
  await expect(page.getByText(/séances? (depuis|sur)/)).toHaveCount(0);
});

/* ───── Séance mal terminée ───── */

/** L'historique refuse toute écriture tant que la panne est déclarée. */
async function simulerPanne(page: Page) {
  await page.addInitScript(() => {
    const vrai = IDBObjectStore.prototype.put;
    IDBObjectStore.prototype.put = function (...args: Parameters<typeof vrai>) {
      if (this.name === 'seances' && sessionStorage.getItem('panne')) {
        throw new DOMException('plein', 'QuotaExceededError');
      }
      return vrai.apply(this, args);
    };
  });
}

test('enregistrement raté : retour à l’accueil sans rechargement, rien ne se rejoue ni ne se perd', async ({ page }) => {
  await simulerPanne(page);
  await ouvrir(page, '/');
  await bouton(page, 'Commencer').click();
  await page.evaluate(() => {
    sessionStorage.setItem('panne', '1');
    (window as unknown as { temoin: boolean }).temoin = true;
  });
  // Une gêne que l'historique refuse : elle ne vit plus que dans l'état de la séance.
  await bouton(page, 'Passer').click();
  await bouton(page, 'J’ai mal').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Genou', exact: true }).click();
  await bouton(page, 'Arrêter la séance').click();
  await bouton(page, 'Réessayer plus tard').click();
  await bouton(page, 'Retour à l’accueil').click();

  await expect(page.getByText('Ta dernière séance n’est pas encore rangée')).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { temoin?: boolean }).temoin)).toBe(true);
  await expect(bouton(page, 'Commencer')).toBeVisible();

  await page.evaluate(() => sessionStorage.removeItem('panne'));
  await bouton(page, 'Réessayer').click();
  await expect(page.getByText('Ta dernière séance n’est pas encore rangée')).toBeHidden();
  const [rangee] = await lire<SeanceRealisee>(page, 'seances');
  expect(rangee!.genes.map((g) => g.zone)).toEqual(['genou']);
  expect(await lire(page, 'enCours')).toEqual([]);
  await bouton(page, 'Commencer').click();
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
});
