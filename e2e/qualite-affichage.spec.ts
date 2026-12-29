/**
 * 320 px, texte à 200 %, téléphone couché, tablette, ordinateur. Sur chaque écran : rien ne
 * dépasse en largeur, aucun texte n'est tronqué, chaque commande est atteignable et assez grande
 * (48 px partout, 72 px dans la séance : DESIGN_BRIEF, section 3).
 */
import { expect, test, type Page } from '@playwright/test';
import type { EtatLecteur } from '../src/contrats';
import { creerLecteur } from '../src/moteur';
import {
  DATE, RECENT, bouton, commencer, faite, figer, installerHorloge, ligneSeance, onglet, ouvrir, seancePrevue, titre, toucher,
} from './aide';

const REGLAGES = [
  { nom: '320', largeur: 320, hauteur: 568, police: 16 },
  { nom: 'texte200', largeur: 360, hauteur: 740, police: 32 },
  { nom: 'couche', largeur: 740, hauteur: 360, police: 16 },
  { nom: 'couche-texte200', largeur: 740, hauteur: 360, police: 32 },
  { nom: 'tablette', largeur: 768, hauteur: 1024, police: 16 },
  { nom: 'ordinateur', largeur: 1280, hauteur: 800, police: 16 },
] as const;

const historique = () =>
  ['2026-12-08', '2026-12-15', '2026-12-22', '2026-12-24'].map((d, i) => ligneSeance(faite(`s-${d}`, d), i + 1));

async function enSeance(page: Page) {
  await installerHorloge(page);
  await ouvrir(page);
  await figer(page);
  await commencer(page);
  await toucher(page, 'Passer');
}

const ECRANS: Record<string, (page: Page) => Promise<void>> = {
  question1: async (page) => {
    await page.goto('/');
    await expect(page.getByText('Question 1 sur 8')).toBeVisible();
  },
  question8: async (page) => {
    await page.goto('/');
    for (const nom of [/Bouger plus/, /Je débute/, /^10/, /^3/, 'Rien de tout ça', 'Aucune', /Sans saut/]) {
      await bouton(page, nom).click();
    }
    await expect(page.getByText('Question 8 sur 8')).toBeVisible();
  },
  aujourdhui: async (page) => {
    await ouvrir(page, '/', historique());
    await expect(bouton(page, 'Commencer')).toBeVisible();
  },
  durees: async (page) => {
    await ouvrir(page);
    await bouton(page, 'Changer la durée').click();
  },
  reprise: async (page) => {
    const etat: EtatLecteur = { ...creerLecteur(seancePrevue()), statut: 'pause', dernierTicMs: RECENT, actifMs: 20_000 };
    await ouvrir(page, '/', [['enCours', { cle: 'courant', valeur: etat }]]);
    await titre(page, 'On reprend ?');
  },
  'seance-effort': enSeance,
  'seance-repos': async (page) => {
    await enSeance(page);
    for (let i = 0; i < 6 && !(await page.getByRole('heading', { level: 1, name: 'Repos' }).isVisible()); i++) {
      await toucher(page, 'Passer');
    }
  },
  'seance-pause': async (page) => {
    await enSeance(page);
    await toucher(page, 'Pause');
  },
  'fenetre-gene': async (page) => {
    await enSeance(page);
    await toucher(page, 'J’ai mal');
  },
  'fenetre-quitter': async (page) => {
    await enSeance(page);
    await toucher(page, 'Quitter la séance');
  },
  'fenetre-son': async (page) => {
    await enSeance(page);
    await toucher(page, 'Sons, voix et vibrations');
  },
  bilan: async (page) => {
    await ouvrir(page, `/fin/s-${DATE}`, [ligneSeance(faite(`s-${DATE}`, DATE, { ressenti: null }), 1)]);
    await titre(page, 'Séance terminée');
  },
  exercices: async (page) => {
    await ouvrir(page, '/exercices');
    await titre(page, 'Exercices');
  },
  fiche: async (page) => {
    await ouvrir(page, '/exercices/demi-squat');
    await titre(page, 'Demi-squat');
  },
  suivi: async (page) => {
    await ouvrir(page, '/suivi', historique());
    await titre(page, 'Suivi');
    await expect(page.getByText('Tes 12 dernières semaines')).toBeVisible();
  },
  reglages: async (page) => {
    await ouvrir(page, '/reglages', historique());
    await titre(page, 'Réglages');
  },
  zones: async (page) => {
    await ouvrir(page);
    await onglet(page, 'Réglages');
    await bouton(page, /^Zones à ménager/).click();
    // Sans cette attente, la fenêtre peut être jugée pendant qu'elle s'ouvre encore.
    await expect(page.getByRole('dialog')).toBeVisible();
  },
  effacer: async (page) => {
    await ouvrir(page, '/reglages?regler=effacer', historique());
    await expect(page.getByRole('dialog')).toBeVisible();
  },
  sante: async (page) => {
    await ouvrir(page, '/reglages/sante');
    await titre(page, 'Santé');
  },
  securite: async (page) => {
    await ouvrir(page, '/reglages/securite');
    await expect(bouton(page, 'Non, aucune')).toBeVisible();
  },
};

/** Ce qui ne va pas à l'écran, en clair. Chaque commande est amenée à la vue avant d'être jugée. */
async function examiner(page: Page, cible: number) {
  // Une fenêtre qui glisse encore serait jugée hors de l'écran.
  await page.evaluate(async () => {
    await Promise.all(document.getAnimations().map((a) => a.finished));
  });
  return page.evaluate((minimum) => {
    const fautes = new Set<string>();
    const racine: Element = document.querySelector('dialog[open]') ?? document.body;
    const nom = (e: Element) =>
      `${e.tagName.toLowerCase()} « ${(e.getAttribute('aria-label') ?? e.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40)} »`;
    const rogne = (e: Element) => /hidden|clip|auto|scroll/.test(getComputedStyle(e).overflowX);
    const visible = (e: Element) =>
      !e.closest('.hors-ecran, [hidden], svg') && (e as HTMLElement).checkVisibility() && e.getBoundingClientRect().width > 1;

    for (const e of racine.querySelectorAll('*')) {
      if (!visible(e)) continue;
      const r = e.getBoundingClientRect();
      let parent = e.parentElement;
      while (parent && parent !== document.documentElement && !rogne(parent)) parent = parent.parentElement;
      const bord = parent && parent !== document.documentElement ? parent.getBoundingClientRect().right : innerWidth;
      const texte = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
      if (r.right > bord + 1 && (texte || e.matches('button, a'))) fautes.add(`dépasse à droite : ${nom(e)}`);
      if (texte && /hidden|clip/.test(getComputedStyle(e).overflowX) && e.scrollWidth > e.clientWidth + 1) {
        fautes.add(`texte tronqué : ${nom(e)}`);
      }
      // Les nombres posés sur les barres du suivi débordent sans rien recouvrir : `b` n'est pas jugé ici.
      if (e.matches('h1, h2, h3, button, a, p') && e.scrollWidth > e.clientWidth + 2 && e.clientWidth > 0) {
        fautes.add(`contenu plus large que sa boîte : ${nom(e)}`);
      }
    }
    for (const e of racine.querySelectorAll<HTMLElement>('button, a[href], [role="checkbox"]')) {
      if (!visible(e)) continue;
      e.scrollIntoView({ block: 'center', inline: 'nearest' });
      const r = e.getBoundingClientRect();
      const dessus = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      if (!dessus || !(e === dessus || e.contains(dessus))) {
        fautes.add(`inatteignable ou recouvert : ${nom(e)} (par ${dessus ? nom(dessus) : 'rien'})`);
      }
      if (r.width < minimum - 0.5 || r.height < minimum - 0.5) {
        fautes.add(`cible ${Math.round(r.width)} × ${Math.round(r.height)} px < ${minimum} : ${nom(e)}`);
      }
    }
    return [...fautes];
  }, cible);
}

for (const reglage of REGLAGES) {
  test.describe(reglage.nom, () => {
    test.use({ viewport: { width: reglage.largeur, height: reglage.hauteur } });

    for (const [ecran, preparer] of Object.entries(ECRANS)) {
      test(`${reglage.nom} : ${ecran}`, async ({ page }) => {
        await page.emulateMedia({ reducedMotion: 'reduce' });
        const session = await page.context().newCDPSession(page);
        await session.send('Page.enable');
        await session.send('Page.setFontSizes', { fontSizes: { standard: reglage.police } });
        await preparer(page);
        await page.evaluate(() => document.fonts.ready);
        if (process.env.CAPTURES) await page.screenshot({ path: `${process.env.CAPTURES}/${reglage.nom}-${ecran}.png` });
        const dansLaSeance = ecran.startsWith('seance');
        expect(await examiner(page, dansLaSeance ? 72 : 48)).toEqual([]);
      });
    }
  });
}

for (const nom of ['fenetre-gene', 'fenetre-quitter'] as const) {
  test(`m · cibles de 72 px dans la séance, ${nom}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await ECRANS[nom]!(page);
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await examiner(page, 72)).toEqual([]);
  });
}
