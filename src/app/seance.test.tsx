/** L'écran de séance revérifie toujours : profil actuel, époque des données, ancienneté. */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Preferences, Profil, SeanceRealisee, ZoneSensible } from '../contrats';
import { CATALOGUE } from '../contenu';
import { creerDepotMemoire, dateLocaleDe } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { creerLecteur } from '../moteur';
import { signalerEcart, proposer } from '../ecrans/seanceDuJour';
import { App } from './App';

const PREFERENCES: Preferences = { theme: 'gymnase', apparence: 'systeme', sons: false, voix: false, vibrations: false };
const AUJOURDHUI = dateLocaleDe(new Date());
const CHANGEE = /Ta séance a changé/;

afterEach(() => {
  vi.restoreAllMocks();
  signalerEcart(null);
  localStorage.clear();
});

function seanceDuJour() {
  const { resultat } = proposer(PROFIL_FACTICE, [], { date: AUJOURDHUI, variante: 0, minutes: null });
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}

/** Une zone que la séance du jour charge. */
const zoneChargee = (): ZoneSensible => {
  for (const etape of seanceDuJour().etapes) {
    const zone = etape.type === 'exercice' && CATALOGUE.find((c) => c.id === etape.exerciceId)!.zonesSollicitees[0];
    if (zone) return zone;
  }
  throw new Error('zone attendue');
};
const menagee = (): Profil => ({ ...PROFIL_FACTICE, zonesSensibles: [zoneChargee()] });

async function depotAvecProfil() {
  const depot = creerDepotMemoire();
  await depot.enregistrerProfil(PROFIL_FACTICE);
  return depot;
}

function ouvrir(depot: ReturnType<typeof creerDepotMemoire>) {
  render(
    <MemoryRouter>
      <App depot={depot} preferencesInitiales={PREFERENCES} />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom });
const revenirSurLaFenetre = () => act(async () => void window.dispatchEvent(new Event('focus')));

async function enSeance() {
  const depot = await depotAvecProfil();
  const personne = ouvrir(depot);
  await personne.click(await bouton('Commencer'));
  await bouton('Quitter la séance');
  return { depot, personne };
}

describe('B1', () => {
  test('réglages changés avant « Commencer » : retour à l’accueil, et on le dit', async () => {
    const depot = await depotAvecProfil();
    const personne = ouvrir(depot);
    const commencer = await bouton('Commencer');
    await depot.enregistrerProfil(menagee());
    await personne.click(commencer);
    expect(await screen.findByText(CHANGEE)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitter la séance' })).not.toBeInTheDocument();
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });

  test('réglages changés pendant la séance : ce qui est fait est rangé, retour à l’accueil', async () => {
    const { depot } = await enSeance();
    const etat = (await depot.lireSeanceEnCours())!;
    await depot.enregistrerSeanceEnCours({ ...etat, actifMs: 45_000 });
    await depot.enregistrerProfil(menagee());
    await revenirSurLaFenetre();
    expect(await screen.findByText(CHANGEE)).toHaveTextContent('reste dans ton suivi');
    expect(await depot.lireHistorique()).toMatchObject([{ statut: 'abandonnee', actifSecondes: 45 }]);
    // Le lecteur qui se ferme ne remet pas la séance « en cours ».
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });

  test('rien n’a changé : la séance reste là', async () => {
    await enSeance();
    const avant = screen.getByRole('button', { name: 'Quitter la séance' });
    await revenirSurLaFenetre();
    // Le même bouton : le lecteur n'a pas été recréé.
    expect(screen.getByRole('button', { name: 'Quitter la séance' })).toBe(avant);
  });

  test('rechargée avec sa propre gêne notée : la séance reste jouable', async () => {
    const depot = await depotAvecProfil();
    const seance = seanceDuJour();
    const index = seance.etapes.findIndex((e) => e.type === 'exercice' && e.phase === 'principal');
    const etape = seance.etapes[index]!;
    if (etape.type !== 'exercice') throw new Error('exercice attendu');
    const genes = [{ zone: zoneChargee(), exerciceId: etape.exerciceId }];
    const etat = {
      ...creerLecteur(seance), statut: 'pause' as const, indexEtape: index, actifMs: 30_000,
      dernierTicMs: Date.now(), genes,
      resultats: seance.etapes.slice(0, index).map((_, indexEtape) => ({ indexEtape, resultat: 'faite' as const })),
    };
    await depot.enregistrerSeanceEnCours(etat);
    const notee: SeanceRealisee = {
      id: seance.id, seance, dateLocale: AUJOURDHUI, statut: 'abandonnee', actifSecondes: 30,
      resultats: etat.resultats, ressenti: null, genes,
    };
    await depot.enregistrerSeance(notee);
    render(
      <MemoryRouter
        initialEntries={[{
          pathname: '/seance',
          state: { seance, minutes: PROFIL_FACTICE.minutesParSeance, epoque: await depot.lireEpoque() },
        }]}
      >
        <App depot={depot} preferencesInitiales={PREFERENCES} />
      </MemoryRouter>,
    );
    expect(await bouton('Quitter la séance')).toBeInTheDocument();
    await revenirSurLaFenetre();
    expect(screen.getByRole('button', { name: 'Quitter la séance' })).toBeInTheDocument();
  });
});

describe('M1', () => {
  test('tout effacé ailleurs pendant la séance : retour à l’accueil, rien n’est réécrit', async () => {
    const { depot, personne } = await enSeance();
    await depot.toutEffacer();
    await revenirSurLaFenetre();
    await personne.click(await bouton('Retour à l’accueil'));
    expect(await screen.findByText('Question 1 sur 8')).toBeInTheDocument();
    expect(await depot.lireSeanceEnCours()).toBeNull();
    expect(await depot.lireHistorique()).toEqual([]);
  });

  test('tout effacé puis réinscrit : « Commencer » d’un ancien écran ne relance rien', async () => {
    const depot = await depotAvecProfil();
    const personne = ouvrir(depot);
    const commencer = await bouton('Commencer');
    await depot.toutEffacer();
    await depot.enregistrerProfil(PROFIL_FACTICE);
    await personne.click(commencer);
    await waitFor(() => expect(screen.getByRole('heading', { level: 1, name: 'Aujourd’hui' })).toBeInTheDocument());
    expect(await bouton('Commencer')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Quitter la séance' })).not.toBeInTheDocument();
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });
});

test('M4 : retour sur la fenêtre après deux heures masquée : accueil, sans reproche', async () => {
  const { depot } = await enSeance();
  const visibilite = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
  // Après l'écriture faite au masquage : un peu d'effort à garder.
  const etat = (await depot.lireSeanceEnCours())!;
  await depot.enregistrerSeanceEnCours({ ...etat, actifMs: 45_000 });
  vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 2 * 3_600_000);
  visibilite.mockReturnValue('visible');
  await act(async () => void document.dispatchEvent(new Event('visibilitychange')));
  expect(await screen.findByText(/date d’un moment/)).toBeInTheDocument();
  expect(await depot.lireHistorique()).toMatchObject([{ statut: 'abandonnee' }]);
  expect(await depot.lireSeanceEnCours()).toBeNull();
  expect(await bouton('Commencer')).toBeInTheDocument();
});

test('séance sans aucun exercice fait : pas de « Bien joué »', async () => {
  const depot = await depotAvecProfil();
  const seance = seanceDuJour();
  await depot.enregistrerSeance({
    id: seance.id, seance, dateLocale: AUJOURDHUI, statut: 'terminee', actifSecondes: 0,
    resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'passee' as const })),
    ressenti: null, genes: [],
  });
  render(
    <MemoryRouter initialEntries={[`/fin/${seance.id}`]}>
      <App depot={depot} preferencesInitiales={PREFERENCES} />
    </MemoryRouter>,
  );
  expect(await screen.findByText(/Aucun exercice fait cette fois/)).toBeInTheDocument();
  expect(screen.queryByText(/Bien joué/)).not.toBeInTheDocument();
});
