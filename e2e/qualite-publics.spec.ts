/**
 * P1 à P7 pour les trois publics de PRODUIT.md. Les règles R1 à R7 sont contrôlées sur ce qui est
 * affiché : le programme d'« Aujourd'hui », puis chaque écran de la séance.
 */
import { expect, test, type Page } from '@playwright/test';
import { CATALOGUE } from '../src/contenu';
import type { Exercice, Materiel, ZoneSensible } from '../src/contrats';
import { DATE, bouton, figer, installerHorloge, onglet, surveillerDomaines, titre, toucher } from './aide';

interface Public {
  reponses: readonly [RegExp, RegExp, RegExp, RegExp];
  materiel: readonly (readonly [Materiel, string])[];
  zones: readonly (readonly [ZoneSensible, string])[];
  sauts: boolean;
  niveau: number;
  minutes: number;
  rythme: number;
}

const PUBLICS: Record<string, Public> = {
  reprise: {
    reponses: [/Bouger plus/, /Je débute/, /^10/, /^3/], materiel: [], zones: [], sauts: false,
    niveau: 1, minutes: 10, rythme: 3,
  },
  regulier: {
    reponses: [/Me renforcer/, /Je bouge régulièrement/, /^20/, /^3/],
    materiel: [['tapis', 'Un tapis'], ['chaise', 'Une chaise stable'], ['halteres', 'Des haltères']],
    zones: [], sauts: true, niveau: 2, minutes: 20, rythme: 3,
  },
  contraint: {
    reponses: [/Gagner en souplesse/, /Je bouge régulièrement/, /^15/, /^2/],
    materiel: [['chaise', 'Une chaise stable'], ['mur', 'Un mur dégagé']],
    zones: [['genou', 'Genou'], ['dos', 'Dos']], sauts: false, niveau: 2, minutes: 15, rythme: 2,
  },
};

const parNom = new Map(CATALOGUE.map((e) => [e.nom, e]));

/** Les règles que cet exercice enfreint pour ce public. */
function fautes(e: Exercice, p: Public): string[] {
  return [
    e.zonesSollicitees.some((z) => p.zones.some(([zone]) => zone === z)) && `R1 ${e.nom}`,
    !p.sauts && e.impact === 'saut' && `R2 ${e.nom}`,
    e.niveau > p.niveau && `R3 ${e.nom}`,
    e.materiel.some((m) => !p.materiel.some(([mien]) => mien === m)) && `R4 ${e.nom}`,
  ].filter((f): f is string => f !== false);
}

// `click` et non `tap` : des appuis enchaînés au même endroit sont pris, à dessein, pour un double appui.
async function p1(page: Page, p: Public) {
  await page.goto('/');
  const question = (rang: number) => expect(page.getByText(`Question ${rang} sur 8`)).toBeVisible();
  for (const [i, nom] of p.reponses.entries()) {
    await question(i + 1);
    await bouton(page, nom).click();
  }
  await question(5);
  for (const [, libelle] of p.materiel) await page.getByRole('checkbox', { name: libelle }).click();
  await bouton(page, p.materiel.length ? 'Continuer' : 'Rien de tout ça').click();
  await question(6);
  // Retour possible : la réponse précédente est retrouvée.
  await bouton(page, 'Question précédente').click();
  await question(5);
  for (const [, libelle] of p.materiel) await expect(page.getByRole('checkbox', { name: libelle })).toBeChecked();
  await bouton(page, p.materiel.length ? 'Continuer' : 'Rien de tout ça').click();
  await question(6);
  for (const [, libelle] of p.zones) await page.getByRole('checkbox', { name: libelle }).click();
  await bouton(page, p.zones.length ? 'Continuer' : 'Aucune').click();
  await question(7);
  await bouton(page, p.sauts ? /Avec des sauts/ : /Sans saut/).click();
  await question(8);
  await bouton(page, 'Non, aucune').click();
  await expect(bouton(page, 'Commencer')).toBeVisible();
}

async function p2(page: Page, p: Public) {
  await titre(page, 'Aujourd’hui');
  await expect(page.locator('main section').first()).toContainText(`0 séance sur ${p.rythme} cette semaine`);
  const lireMinutes = async () =>
    Number(/(\d+)\s*minutes/.exec(await page.locator('main section').first().innerText())![1]);
  expect(Math.abs((await lireMinutes()) - p.minutes)).toBeLessThanOrEqual(Math.ceil(p.minutes * 0.1));
  for (const partie of ['Échauffement', 'Séance', 'Retour au calme']) {
    await expect(page.getByRole('heading', { level: 3, name: partie, exact: true })).toBeVisible();
  }
  const programme = async () =>
    (await page.locator('main li').allInnerTexts()).map((l) => parNom.get(l.split('\n')[0]!.trim())!);
  expect((await programme()).every(Boolean)).toBe(true);
  expect((await programme()).flatMap((e) => fautes(e, p))).toEqual([]);
  const avant = (await programme()).map((e) => e.id).join();
  await bouton(page, 'Une autre séance').click();
  await expect.poll(async () => (await programme()).map((e) => e.id).join()).not.toBe(avant);
  expect((await programme()).flatMap((e) => fautes(e, p))).toEqual([]);
}

/** Fait la séance comme une personne ; rend les exercices vus, dans l'ordre des efforts. */
async function p3(page: Page, p: Public) {
  await figer(page);
  await bouton(page, 'Commencer').click();
  await titre(page, 'Prépare-toi');
  const efforts: Exercice[] = [];
  const vus = new Set<string>();
  let adapte = false;
  for (let i = 0; i < 400 && !page.url().includes('/fin/'); i++) {
    for (const nom of await page.locator('main h1, main b, main figcaption b').allInnerTexts()) vus.add(nom.trim());
    const courant = parNom.get((await page.locator('main h1').innerText()).trim());
    if (courant && efforts.at(-1) !== courant) efforts.push(courant);
    if (courant && !adapte && efforts.length === 4) {
      adapte = true;
      if (p.zones.length) {
        await toucher(page, 'J’ai mal');
        await expect(page.getByRole('dialog')).toContainText('112');
        await page.getByRole('dialog').getByRole('button', { name: 'Hanche', exact: true }).click();
        await bouton(page, 'Faire un autre exercice').click();
        await titre(page, 'Pause');
        await bouton(page, 'Reprendre').click();
      } else {
        await toucher(page, 'Trop dur');
      }
    }
    await page.clock.runFor(4000);
    if (await bouton(page, 'C’est fait').isVisible()) await bouton(page, 'C’est fait').click();
  }
  expect([...vus].flatMap((n) => (parNom.has(n) ? fautes(parNom.get(n)!, p) : []))).toEqual([]);
  // R7 : jamais trois efforts de suite du même mouvement dans la partie principale.
  const suite = efforts.filter((e) => e.phases.includes('principal') && !['mobilite', 'etirement'].includes(e.mouvement));
  for (let i = 2; i < suite.length; i++) {
    expect(new Set(suite.slice(i - 2, i + 1).map((e) => e.mouvement)).size, suite.map((e) => e.nom).join(', ')).toBeGreaterThan(1);
  }
}

for (const [nom, p] of Object.entries(PUBLICS)) {
  test(`P1 à P7 · public « ${nom} »`, async ({ page, context, baseURL }) => {
    test.setTimeout(60_000);
    const externes = surveillerDomaines(context, baseURL!);
    const erreurs: string[] = [];
    page.on('pageerror', (e) => erreurs.push(e.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await installerHorloge(page);

    await p1(page, p);
    await p2(page, p);
    await p3(page, p);

    // P4
    await titre(page, 'Séance terminée');
    await expect(page.locator('main')).toContainText(`1 séance sur ${p.rythme} cette semaine`);
    await bouton(page, /^Bien/).click();
    await expect(page.getByText('Parfait, on continue comme ça.')).toBeVisible();
    await bouton(page, 'Terminer').click();
    await titre(page, 'C’est fait pour aujourd’hui');
    await page.clock.resume();

    // P5
    await onglet(page, 'Exercices');
    await expect(page.getByRole('status')).toContainText('68 exercices');
    await bouton(page, 'Filtrer').click();
    for (const filtre of ['Sans saut', 'Jambes']) {
      await page.getByRole('dialog').getByRole('checkbox', { name: filtre }).click();
      await expect(page.getByRole('dialog').getByRole('checkbox', { name: filtre })).toBeChecked();
    }
    await bouton(page, /^Voir \d+ exercices/).click();
    await page.getByRole('button', { name: /(Débutant|Régulier|Confirmé)/ }).first().click();
    await expect(page.getByRole('heading', { name: 'Comment faire' })).toBeVisible();
    await expect(page.locator('main')).toContainText('Respiration.');

    // P6
    await onglet(page, 'Suivi');
    await titre(page, 'Suivi');
    await expect(page.locator('main')).toContainText(new RegExp(`1\\s*séance sur ${p.rythme}`));

    // P7
    await onglet(page, 'Réglages');
    await bouton(page, /Élan/).click();
    await bouton(page, 'Sombre').click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'elan');
    await bouton(page, /^Informations de santé/).click();
    await expect(page.locator('main')).toContainText('112');
    await bouton(page, 'Retour aux réglages').click();
    const [copie] = await Promise.all([page.waitForEvent('download'), bouton(page, 'Enregistrer une copie').tap()]);
    expect(copie.suggestedFilename()).toBe(`fitmaker-${DATE}.json`);
    await bouton(page, 'Tout effacer').click();
    await page.getByRole('dialog').getByRole('checkbox').click();
    await page.getByRole('dialog').getByRole('button', { name: 'Tout effacer' }).click();
    await expect(page.getByText('Question 1 sur 8')).toBeVisible();
    await page.goto('/suivi');
    await expect(page.getByText('Question 1 sur 8')).toBeVisible();

    expect(externes).toEqual([]);
    expect(erreurs).toEqual([]);
  });
}
