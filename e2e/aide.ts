/** Outils communs aux épreuves de la phase 4 (fichiers `qualite-*.spec.ts`). */
import { expect, type BrowserContext, type Page } from '@playwright/test';
import type { Profil, SeanceRealisee } from '../src/contrats';
import { proposer, type ChoixDuJour } from '../src/ecrans/seanceDuJour';
import { PROFIL_FACTICE } from '../src/exemples/profil';

/** Un lundi. */
export const DATE = '2026-12-28';
export const PROFIL: Profil = { ...PROFIL_FACTICE, materiel: [] };

export const bouton = (page: Page, nom: string | RegExp) =>
  page.getByRole('button', { name: nom, exact: typeof nom === 'string' });
export const titre = (page: Page, nom: string | RegExp) =>
  expect(page.getByRole('heading', { level: 1, name: nom })).toBeVisible();
export const onglet = (page: Page, nom: string) => page.getByRole('link', { name: nom }).click();
export const h1 = (page: Page) => page.getByRole('heading', { level: 1 });

/** À mettre dans `dernierTicMs` : « interrompue il y a cinq minutes », à l'heure de la page. */
export const RECENT = -1;

export type Magasin = 'profil' | 'preferences' | 'seances' | 'enCours';
export type Ligne = [magasin: Magasin, valeur: unknown];

export async function deposer(page: Page, lignes: readonly Ligne[]) {
  await page.evaluate(
    (aEcrire) =>
      new Promise<void>((resoudre, rejeter) => {
        const ouverture = indexedDB.open('fitmaker');
        ouverture.onsuccess = () => {
          const transaction = ouverture.result.transaction(['profil', 'preferences', 'seances', 'enCours'], 'readwrite');
          for (const [magasin, valeur] of aEcrire) {
            const etat = (valeur as { valeur?: { dernierTicMs?: number } | null }).valeur;
            if (magasin === 'enCours' && etat?.dernierTicMs === -1) etat.dernierTicMs = Date.now() - 5 * 60_000;
            transaction.objectStore(magasin).put(valeur);
          }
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

export async function lire<T>(page: Page, magasin: Magasin): Promise<T[]> {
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

export const ligneProfil = (profil: Profil): Ligne => ['profil', { cle: 'courant', valeur: profil }];
export const ligneSeance = (s: SeanceRealisee, rang: number): Ligne => [
  'seances', { id: s.id, dateLocale: s.dateLocale, rang, valeur: s },
];

/** Une personne déjà inscrite, sur la page demandée. */
export async function ouvrir(page: Page, chemin = '/', lignes: readonly Ligne[] = [], profil = PROFIL) {
  await page.goto('/');
  await expect(page.getByText('Question 1 sur 8')).toBeVisible();
  await deposer(page, [ligneProfil(profil), ...lignes]);
  await page.goto(chemin);
}

export function seancePrevue(profil = PROFIL, historique: readonly SeanceRealisee[] = [], choix: Partial<ChoixDuJour> = {}) {
  const { resultat } = proposer(profil, historique, { date: DATE, variante: 0, minutes: null, ...choix });
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}

export function faite(id: string, dateLocale: string, ajout: Partial<SeanceRealisee> = {}): SeanceRealisee {
  const seance = { ...seancePrevue(), id, dateLocale };
  return {
    id, seance, dateLocale, statut: 'terminee', actifSecondes: 600,
    resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'faite' as const })),
    ressenti: 'bien', genes: [], ...ajout,
  };
}

/** Avec PREUVES=<dossier>, garde une capture de ce qui est à l'écran au moment du contrôle. */
export async function preuve(page: Page, nom: string) {
  if (process.env.PREUVES) await page.screenshot({ path: `${process.env.PREUVES}/${nom}.png` });
}

/** Toutes les requêtes du contexte qui visent un autre domaine. */
export function surveillerDomaines(contexte: BrowserContext, base: string): string[] {
  const externes: string[] = [];
  const origine = new URL(base).origin;
  contexte.on('request', (requete) => {
    const url = new URL(requete.url());
    if (/^(https?|wss?):$/.test(url.protocol) && url.origin !== origine) externes.push(url.href);
  });
  return externes;
}

/* ───── Séance, à horloge simulée ───── */

/** À appeler avant la première page : l'horloge n'avance ensuite que sur ordre après `figer`. */
export const installerHorloge = (page: Page, heure = `${DATE}T08:50:00`) =>
  page.clock.install({ time: new Date(heure) });
export const figer = (page: Page, heure = `${DATE}T09:00:00`) => page.clock.pauseAt(new Date(heure));

/** « Commencer » depuis « Aujourd'hui ». */
export async function commencer(page: Page) {
  await bouton(page, 'Commencer').click();
  await expect(bouton(page, 'Quitter la séance')).toBeVisible();
}

/** Laisse passer le délai anti double appui, puis touche. */
export async function toucher(page: Page, nom: string) {
  await page.clock.runFor(700);
  await bouton(page, nom).click();
}

/**
 * Passe toutes les étapes restantes et rend tous les noms montrés à l'écran (en cours ou à venir).
 * S'arrête à la fin, ou dès qu'une fenêtre s'ouvre (la séance refuse d'avancer).
 */
export async function passerTout(page: Page): Promise<Set<string>> {
  const vus = new Set<string>();
  for (let i = 0; i < 80; i++) {
    await page.clock.runFor(700);
    if (page.url().includes('/fin/')) break;
    if (await page.getByRole('dialog').isVisible()) break;
    if (await bouton(page, 'Reprendre').isVisible()) await bouton(page, 'Reprendre').click();
    for (const nom of await page.locator('main h1, main b, main figure figcaption').allInnerTexts()) vus.add(nom.trim());
    if (await bouton(page, 'Passer').isVisible()) await bouton(page, 'Passer').click();
  }
  return vus;
}
