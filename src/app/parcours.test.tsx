/** Phase 3 : ce qui ne doit jamais se perdre ni se rejouer. */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, test, vi } from 'vitest';
import type { Depot, EtatLecteur, Preferences, SeanceRealisee } from '../contrats';
import { creerDepotMemoire, dateLocaleDe, ErreurDepot, TAILLE_MAX_IMPORT } from '../donnees';
import { PROFIL_FACTICE } from '../exemples';
import { creerLecteur } from '../moteur';
import { proposer } from '../ecrans/seanceDuJour';
import { App } from './App';

const PREFERENCES: Preferences = { theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true };
const AUJOURDHUI = dateLocaleDe(new Date());
const GENE = { zone: 'genou', exerciceId: 'absent' } as const;

afterEach(() => localStorage.clear());

function ouvrir(depot: Depot, chemin = '/') {
  const rendu = render(
    <MemoryRouter initialEntries={[chemin]}>
      <App depot={depot} preferencesInitiales={PREFERENCES} />
    </MemoryRouter>,
  );
  return { personne: userEvent.setup(), ...rendu };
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

const realisee = (ajout: Partial<SeanceRealisee> = {}): SeanceRealisee => {
  const seance = seanceDuJour();
  return {
    id: seance.id, seance, dateLocale: AUJOURDHUI, statut: 'terminee', actifSecondes: 420,
    resultats: seance.etapes.map((_, indexEtape) => ({ indexEtape, resultat: 'faite' as const })),
    ressenti: null, genes: [], ...ajout,
  };
};

const etat = (ajout: Partial<EtatLecteur>): EtatLecteur => ({
  ...creerLecteur(seanceDuJour()), statut: 'pause', actifMs: 30_000, dernierTicMs: Date.now(), ...ajout,
});

const titre = (nom: string | RegExp) => screen.findByRole('heading', { level: 1, name: nom });
const bouton = (nom: string | RegExp) => screen.findByRole('button', { name: nom });

describe('séance restée « en cours »', () => {
  test('finie : elle est rangée, et « Commencer » ouvre une nouvelle séance', async () => {
    const depot = await depotAvecProfil();
    await depot.enregistrerSeanceEnCours(etat({ statut: 'abandonnee', genes: [GENE] }));
    const { personne } = ouvrir(depot);
    await personne.click(await bouton('Commencer'));
    expect(await bouton('Quitter la séance')).toBeInTheDocument();
    expect(await depot.lireHistorique()).toMatchObject([{ id: seanceDuJour().id, genes: [GENE] }]);
    expect((await depot.lireSeanceEnCours())?.seance.id).not.toBe(seanceDuJour().id);
  });

  test('finie mais impossible à ranger : l’erreur est dite, et le vieux bilan ne se rejoue pas', async () => {
    const depot = await depotAvecProfil();
    await depot.enregistrerSeanceEnCours(etat({ statut: 'abandonnee' }));
    const bloque: Depot = {
      ...depot,
      enregistrerSeanceEnCours: () => Promise.reject(new ErreurDepot('stockage_plein')),
    };
    const { personne } = ouvrir(bloque);
    expect(await screen.findByRole('alert')).toHaveTextContent('stockage de ton appareil est plein');
    // La séance restée coincée compte déjà : une autre est proposée, sous un autre identifiant.
    await personne.click(await bouton('Commencer'));
    expect(await bouton('Quitter la séance')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Fin de séance' })).not.toBeInTheDocument();
  });

  test('écartée : les gênes de l’état et celles de l’historique sont réunies', async () => {
    const depot = await depotAvecProfil();
    const autre = { zone: 'dos', exerciceId: 'disparu' } as const;
    await depot.enregistrerSeance(realisee({ statut: 'abandonnee', genes: [GENE] }));
    await depot.enregistrerSeanceEnCours(etat({ genes: [autre] }));
    const { personne } = ouvrir(depot);
    await personne.click(await bouton('Commencer une autre séance'));
    expect(await titre('Aujourd’hui')).toBeInTheDocument();
    expect(await depot.lireHistorique()).toMatchObject([{ genes: [GENE, autre] }]);
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });

  test('devenue contraire aux réglages : rangée, gêne comprise, et on le dit', async () => {
    const depot = await depotAvecProfil();
    const seance = seanceDuJour();
    await depot.enregistrerSeanceEnCours(
      etat({
        seance: {
          ...seance,
          etapes: seance.etapes.map((e) => (e.type === 'exercice' ? { ...e, exerciceId: 'disparu' } : e)),
        },
        genes: [GENE],
      }),
    );
    ouvrir(depot);
    expect(await screen.findByText(/ne correspond plus à tes réglages/)).toBeInTheDocument();
    expect(await depot.lireHistorique()).toMatchObject([{ statut: 'abandonnee', genes: [GENE] }]);
    expect(await depot.lireSeanceEnCours()).toBeNull();
  });
});

describe('proposition de niveau', () => {
  async function troisFaciles() {
    const depot = await depotAvecProfil();
    const jour = (recul: number) => dateLocaleDe(new Date(Date.now() - recul * 86_400_000));
    for (const recul of [6, 4, 2]) {
      await depot.enregistrerSeance(
        realisee({ id: `avant-${recul}`, dateLocale: jour(recul), ressenti: 'trop_facile' }),
      );
    }
    await depot.enregistrerSeance(realisee());
    return depot;
  }
  const fin = `/fin/${realisee().id}`;

  test('après le ressenti, une seule fois ; refuser ne change rien', async () => {
    const depot = await troisFaciles();
    const premier = ouvrir(depot, fin);
    await premier.personne.click(await bouton(/^Trop facile/));
    await premier.personne.click(await bouton('Rester au niveau Débutant'));
    expect(screen.queryByRole('button', { name: /au niveau/ })).not.toBeInTheDocument();
    expect((await depot.lireProfil())?.niveau).toBe(1);
    premier.unmount();

    ouvrir(depot, fin);
    await bouton(/^Trop facile/);
    expect(screen.queryByRole('button', { name: /au niveau/ })).not.toBeInTheDocument();
  });

  test('le niveau change sur accord', async () => {
    const depot = await troisFaciles();
    const { personne } = ouvrir(depot, fin);
    await personne.click(await bouton(/^Trop facile/));
    expect((await depot.lireProfil())?.niveau).toBe(1);
    await personne.click(await bouton('Passer au niveau Régulier'));
    expect(await screen.findByText('Tes prochaines séances sont au niveau Régulier.')).toBeInTheDocument();
    expect((await depot.lireProfil())?.niveau).toBe(2);
  });
});

test('un exercice inconnu dans l’historique ne casse aucun écran', async () => {
  const depot = await depotAvecProfil();
  const seance = seanceDuJour();
  await depot.enregistrerSeance(
    realisee({
      seance: { ...seance, etapes: seance.etapes.map((e) => (e.type === 'exercice' ? { ...e, exerciceId: 'disparu' } : e)) },
      genes: [{ zone: 'dos', exerciceId: 'disparu' }],
      ressenti: 'bien',
    }),
  );
  // Un texte que l'écran n'affiche qu'une fois ses données lues.
  for (const [chemin, attendu] of [
    ['/', 'C’est fait pour aujourd’hui'],
    ['/?autre', 'Commencer'],
    ['/suivi', 'Tes 12 dernières semaines'],
    [`/fin/${seance.id}`, 'Séance terminée'],
    ['/reglages', 'Tes données'],
    ['/exercices/disparu', 'Cet exercice n’est plus dans la liste'],
  ] as const) {
    const { unmount } = ouvrir(depot, chemin);
    expect(await screen.findByText(attendu)).toBeInTheDocument();
    expect(screen.queryByText('Quelque chose n’a pas marché')).not.toBeInTheDocument();
    unmount();
  }
});

describe('réglages', () => {
  const fichier = (contenu: string, taille?: number) => {
    const f = new File([contenu], 'copie.json', { type: 'application/json' });
    if (taille) Object.defineProperty(f, 'size', { value: taille });
    return f;
  };

  test('un fichier trop gros est refusé sans être lu', async () => {
    const depot = await depotAvecProfil();
    const importer = vi.spyOn(depot, 'importer');
    const { personne } = ouvrir(depot, '/reglages');
    await personne.upload(await screen.findByLabelText('Fichier de sauvegarde'), fichier('{}', TAILLE_MAX_IMPORT + 1));
    expect(await screen.findByRole('alert')).toHaveTextContent('trop volumineux');
    expect(importer).not.toHaveBeenCalled();
  });

  test('un import demande confirmation, puis applique données et thème', async () => {
    const source = await depotAvecProfil({ ...PROFIL_FACTICE, niveau: 2 });
    await source.enregistrerPreferences({ ...PREFERENCES, theme: 'elan' });
    const copie = await source.exporter();
    const depot = await depotAvecProfil();
    const { personne } = ouvrir(depot, '/reglages');
    await personne.upload(await screen.findByLabelText('Fichier de sauvegarde'), fichier(copie));
    expect((await depot.lireProfil())?.niveau).toBe(1);
    await personne.click(await bouton('Importer et remplacer'));
    expect(await screen.findByText('Sauvegarde importée')).toBeInTheDocument();
    expect(await bouton('Niveau Régulier')).toBeInTheDocument();
    expect(document.documentElement.dataset.theme).toBe('elan');
  });

  test('fichier refusé, puis panne du dépôt : les deux sont dites', async () => {
    const depot = await depotAvecProfil();
    const premier = ouvrir(depot, '/reglages');
    await premier.personne.upload(await screen.findByLabelText('Fichier de sauvegarde'), fichier('oups'));
    await premier.personne.click(await bouton('Importer et remplacer'));
    expect(await screen.findByRole('alert')).toHaveTextContent('illisible');
    premier.unmount();

    const bloque: Depot = { ...depot, importer: () => Promise.reject(new ErreurDepot('stockage_plein')) };
    const second = ouvrir(bloque, '/reglages');
    await second.personne.upload(await screen.findByLabelText('Fichier de sauvegarde'), fichier('{}'));
    await second.personne.click(await bouton('Importer et remplacer'));
    expect(await screen.findByRole('alert')).toHaveTextContent('stockage de ton appareil est plein');
  });

  test('un effacement raté le dit et garde tout', async () => {
    const depot = await depotAvecProfil();
    const bloque: Depot = { ...depot, toutEffacer: () => Promise.reject(new ErreurDepot('inconnue')) };
    const { personne } = ouvrir(bloque, '/reglages');
    await personne.click(await bouton('Tout effacer'));
    expect(screen.getByRole('button', { name: 'Enregistrer une copie d’abord' })).toBeInTheDocument();
    await personne.click(screen.getByRole('checkbox', { name: /définitif/ }));
    const boutons = screen.getAllByRole('button', { name: 'Tout effacer' });
    await personne.click(boutons.at(-1)!);
    expect(await screen.findByRole('alert')).toHaveTextContent('Rien n’a été effacé');
    expect(await depot.lireProfil()).not.toBeNull();
  });

  test('refaire les questions de sécurité n’enregistre que la conclusion', async () => {
    const depot = await depotAvecProfil();
    const { personne } = ouvrir(depot, '/reglages/securite');
    await personne.click(await bouton('Oui, au moins une'));
    await personne.click(await bouton('Garder des séances douces'));
    // Le titre seul est aussi celui du chargement : on attend les réglages eux-mêmes.
    expect(await bouton(/^Informations de santé/)).toBeInTheDocument();
    expect(await depot.lireProfil()).toEqual({ ...PROFIL_FACTICE, avisMedical: 'conseille' });
  });
});
