import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Depot, Preferences, SeanceRealisee } from '../contrats';
import { creerDepotMemoire, dateLocaleDe, ErreurDepot } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { creerLecteur } from '../moteur';
import { proposer } from '../ecrans/seanceDuJour';
import { App } from './App';

const PREFERENCES: Preferences = { theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true };
const AUJOURDHUI = dateLocaleDe(new Date());

afterEach(() => localStorage.clear());

function ouvrir(depot: Depot, chemin = '/') {
  render(
    <MemoryRouter initialEntries={[chemin]}>
      <App depot={depot} preferencesInitiales={PREFERENCES} />
    </MemoryRouter>,
  );
  return userEvent.setup();
}

async function depotAvecProfil(profil = PROFIL_FACTICE) {
  const depot = creerDepotMemoire();
  await depot.enregistrerProfil(profil);
  return depot;
}

function seanceDuJour() {
  const { resultat } = proposer(PROFIL_FACTICE, [], { date: AUJOURDHUI, variante: 0, minutes: null });
  if (!resultat.ok) throw new Error('séance attendue');
  return resultat.seance;
}

const faite = (): SeanceRealisee => {
  const seance = seanceDuJour();
  return {
    id: seance.id, seance, dateLocale: AUJOURDHUI, statut: 'terminee', actifSecondes: 420,
    resultats: [{ indexEtape: 0, resultat: 'faite' }], ressenti: null, genes: [],
  };
};

const titre = (nom: string | RegExp) => screen.findByRole('heading', { level: 1, name: nom });

describe('parcours', () => {
  test('sans profil, l’accueil initial pose la première question', async () => {
    ouvrir(creerDepotMemoire());
    expect(await titre(/ferait du bien/)).toBeInTheDocument();
  });

  test('le questionnaire enregistre le profil, avec la seule conclusion de sécurité', async () => {
    const depot = creerDepotMemoire();
    const personne = ouvrir(depot);
    const toucher = async (nom: RegExp) => personne.click(await screen.findByRole('button', { name: nom }));
    await toucher(/Bouger plus/);
    await toucher(/Je débute/);
    await toucher(/^10/);
    await toucher(/^3/);
    await toucher(/Rien de tout ça/);
    await toucher(/Aucune$/);
    await toucher(/Sans saut/);
    await toucher(/Oui, au moins une/);
    await toucher(/Voir ma séance douce/);
    expect(await screen.findByRole('button', { name: 'Commencer' })).toBeInTheDocument();
    expect(await depot.lireProfil()).toEqual({ ...PROFIL_FACTICE, materiel: [], avisMedical: 'conseille' });
  });

  test('une erreur de stockage est affichée, sans repli', async () => {
    const depot = { ...creerDepotMemoire(), lireProfil: () => Promise.reject(new ErreurDepot('indisponible')) };
    ouvrir(depot);
    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible d’accéder au stockage');
  });

  test('une séance interrompue est proposée, puis abandonnée à la demande', async () => {
    const depot = await depotAvecProfil();
    await depot.enregistrerSeanceEnCours({ ...creerLecteur(seanceDuJour()), statut: 'pause', actifMs: 30_000, dernierTicMs: Date.now() });
    const personne = ouvrir(depot);
    expect(await titre('On reprend ?')).toBeInTheDocument();
    await personne.click(screen.getByRole('button', { name: 'Commencer une autre séance' }));
    expect(await titre('Aujourd’hui')).toBeInTheDocument();
    expect(await depot.lireSeanceEnCours()).toBeNull();
    expect(await depot.lireHistorique()).toMatchObject([{ statut: 'abandonnee', actifSecondes: 30 }]);
  });

  test('repartir sur une nouvelle séance garde les gênes déjà notées', async () => {
    const depot = await depotAvecProfil();
    // Une gêne sur un exercice absent de la suite : la séance reste proposée.
    const genes = [{ zone: 'genou', exerciceId: 'absent' }] as const;
    await depot.enregistrerSeance({ ...faite(), statut: 'abandonnee', genes });
    await depot.enregistrerSeanceEnCours({ ...creerLecteur(seanceDuJour()), statut: 'pause', actifMs: 30_000, dernierTicMs: Date.now() });
    const personne = ouvrir(depot);
    await personne.click(await screen.findByRole('button', { name: 'Commencer une autre séance' }));
    expect(await titre('Aujourd’hui')).toBeInTheDocument();
    expect(await depot.lireHistorique()).toMatchObject([{ genes, actifSecondes: 30 }]);
  });

  test('séance du jour faite : repos proposé, une autre reste possible', async () => {
    const depot = await depotAvecProfil();
    await depot.enregistrerSeance(faite());
    const personne = ouvrir(depot);
    expect(await titre('C’est fait pour aujourd’hui')).toBeInTheDocument();
    await personne.click(screen.getByRole('button', { name: 'Faire une autre séance' }));
    expect(await screen.findByRole('button', { name: 'Commencer' })).toBeInTheDocument();
  });

  test('catalogue insuffisant : cause et recours, sans toucher aux zones', async () => {
    const depot = await depotAvecProfil({
      ...PROFIL_FACTICE,
      zonesSensibles: ['nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville'],
    });
    ouvrir(depot);
    expect(await screen.findByText('Pas assez d’exercices pour cette séance')).toBeInTheDocument();
    expect(screen.getByText(/professionnel de santé/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /zone/i })).not.toBeInTheDocument();
  });

  test('P4 ajoute le ressenti à la même séance', async () => {
    const depot = await depotAvecProfil();
    await depot.enregistrerSeance(faite());
    const personne = ouvrir(depot, `/fin/${faite().id}`);
    await personne.click(await screen.findByRole('button', { name: /^Bien/ }));
    expect(await depot.lireHistorique()).toMatchObject([{ id: faite().id, ressenti: 'bien' }]);
  });

  test('« Commencer » ouvre le lecteur, et quitter mène au bilan', async () => {
    const depot = await depotAvecProfil();
    const personne = ouvrir(depot);
    await personne.click(await screen.findByRole('button', { name: 'Commencer' }));
    await personne.click(await screen.findByRole('button', { name: 'Quitter la séance' }));
    await personne.click(screen.getByRole('button', { name: 'Quitter' }));
    expect(await titre('C’est noté')).toBeInTheDocument();
    expect(await depot.lireHistorique()).toMatchObject([{ statut: 'abandonnee' }]);
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });

  test('le thème change tout de suite et il est enregistré', async () => {
    const depot = await depotAvecProfil();
    const personne = ouvrir(depot, '/reglages');
    await personne.click(await screen.findByRole('button', { name: /Élan/ }));
    expect(document.documentElement.dataset.theme).toBe('elan');
    expect((await depot.lirePreferences()).theme).toBe('elan');
  });

  test('un réglage non enregistré est signalé', async () => {
    const enregistrerPreferences = vi.fn(() => Promise.reject(new ErreurDepot('stockage_plein')));
    const personne = ouvrir({ ...(await depotAvecProfil()), enregistrerPreferences }, '/reglages');
    await personne.click(await screen.findByRole('button', { name: 'Sombre' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('stockage de ton appareil est plein');
  });
});
