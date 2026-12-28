import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Depot, EtatLecteur, Preferences, Profil, SeanceRealisee } from '../contrats';
import { HISTORIQUE_FACTICE, PROFIL_FACTICE, SEANCE_FACTICE } from '../exemples';
import { creerDepotDexie } from './depot-dexie';
import { creerDepotMemoire } from './depot-memoire';
import { ErreurDepot } from './erreurs';

const ETAT_EN_COURS: EtatLecteur = {
  statut: 'en_cours',
  seance: SEANCE_FACTICE,
  indexEtape: 3,
  indexMinimal: 0,
  ecouleEtapeMs: 12_500,
  dernierTicMs: 1_800_000_000_000,
  actifMs: 95_000,
  resultats: [
    { indexEtape: 0, resultat: 'faite' },
    { indexEtape: 1, resultat: 'passee' },
  ],
};

function seance(id: string, dateLocale: string, changements: Partial<SeanceRealisee> = {}): SeanceRealisee {
  return { ...HISTORIQUE_FACTICE[0]!, id, dateLocale, ...changements };
}

const PREFERENCES_DEFAUT: Preferences = {
  theme: 'gymnase',
  apparence: 'systeme',
  sons: true,
  voix: true,
  vibrations: true,
};

const PREFERENCES_CHOISIES: Preferences = {
  theme: 'elan',
  apparence: 'sombre',
  sons: false,
  voix: false,
  vibrations: false,
};

/** Valeurs abîmées, et ce qu'on doit relire : le défaut champ par champ. */
const ABIMEES: [string, unknown, Preferences][] = [
  ['vide', {}, PREFERENCES_DEFAUT],
  ['pas un objet', 'elan', PREFERENCES_DEFAUT],
  ['incomplète', { theme: 'elan', voix: false }, { ...PREFERENCES_DEFAUT, theme: 'elan', voix: false }],
  [
    'inconnue',
    { ...PREFERENCES_CHOISIES, theme: 'neon', sons: 'non', autre: 1 },
    { ...PREFERENCES_CHOISIES, theme: 'gymnase', sons: true },
  ],
];

const ids = async (depot: Depot) => (await depot.lireHistorique()).map((s) => s.id);

/** `ouvrir` rend un dépôt sur le même stockage, comme après une réouverture de l'application. */
const VERSIONS: [string, () => () => Depot][] = [
  [
    'mémoire',
    () => {
      const depot = creerDepotMemoire();
      return () => depot;
    },
  ],
  [
    'Dexie',
    () => {
      const indexedDB = new IDBFactory();
      return () => creerDepotDexie({ indexedDB, IDBKeyRange });
    },
  ],
];

describe.each(VERSIONS)('dépôt %s', (_nom, preparer) => {
  const nouveau = () => preparer()();

  it('est vide au départ', async () => {
    const depot = nouveau();
    expect(await depot.lireProfil()).toBeNull();
    expect(await depot.lireHistorique()).toEqual([]);
    expect(await depot.lireSeanceEnCours()).toBeNull();
    expect(await depot.lirePreferences()).toStrictEqual(PREFERENCES_DEFAUT);
  });

  it('enregistre les préférences et les retrouve à la réouverture', async () => {
    const ouvrir = preparer();
    await ouvrir().enregistrerPreferences(PREFERENCES_CHOISIES);
    expect(await ouvrir().lirePreferences()).toStrictEqual(PREFERENCES_CHOISIES);
  });

  it.each(ABIMEES)('complète une préférence %s', async (_cas, valeur, attendu) => {
    const depot = nouveau();
    await depot.enregistrerPreferences(valeur as Preferences);
    expect(await depot.lirePreferences()).toStrictEqual(attendu);
  });

  it('enregistre puis remplace le profil, et le retrouve à la réouverture', async () => {
    const ouvrir = preparer();
    await ouvrir().enregistrerProfil(PROFIL_FACTICE);
    await ouvrir().enregistrerProfil({ ...PROFIL_FACTICE, niveau: 2, zonesSensibles: ['genou'] });
    expect(await ouvrir().lireProfil()).toEqual({ ...PROFIL_FACTICE, niveau: 2, zonesSensibles: ['genou'] });
  });

  it('ne stocke jamais les réponses au questionnaire de sécurité', async () => {
    const depot = nouveau();
    const avecReponses = { ...PROFIL_FACTICE, reponses: [true, false, false, false] } as Profil;
    await depot.enregistrerProfil(avecReponses);
    expect(await depot.lireProfil()).toStrictEqual(PROFIL_FACTICE);
  });

  it("rend l'historique de la plus ancienne à la plus récente", async () => {
    const depot = nouveau();
    await depot.enregistrerSeance(seance('c', '2027-01-02'));
    await depot.enregistrerSeance(seance('a', '2026-12-30'));
    await depot.enregistrerSeance(seance('b', '2026-12-31'));
    expect(await ids(depot)).toEqual(['a', 'b', 'c']);
  });

  it("garde l'ordre d'enregistrement le même jour, même après ajout du ressenti", async () => {
    const depot = nouveau();
    await depot.enregistrerSeance(seance('z-matin', '2026-12-28', { ressenti: null }));
    await depot.enregistrerSeance(seance('a-soir', '2026-12-28'));
    await depot.enregistrerSeance(seance('z-matin', '2026-12-28', { ressenti: 'trop_dur' }));
    const historique = await depot.lireHistorique();
    expect(historique.map((s) => [s.id, s.ressenti])).toEqual([
      ['z-matin', 'trop_dur'],
      ['a-soir', 'bien'],
    ]);
  });

  it('ne perd aucune séance quand les écritures sont simultanées', async () => {
    const depot = nouveau();
    await Promise.all(['a', 'b', 'c', 'd'].map((id) => depot.enregistrerSeance(seance(id, '2026-12-28'))));
    expect(await ids(depot)).toEqual(['a', 'b', 'c', 'd']);
  });

  it('restitue une séance réalisée à l\'identique', async () => {
    const depot = nouveau();
    for (const s of HISTORIQUE_FACTICE) await depot.enregistrerSeance(s);
    expect(await depot.lireHistorique()).toEqual(HISTORIQUE_FACTICE);
  });

  it('reprend une séance interrompue après réouverture, puis l\'oublie', async () => {
    const ouvrir = preparer();
    await ouvrir().enregistrerSeanceEnCours({ ...ETAT_EN_COURS, indexEtape: 2 });
    await ouvrir().enregistrerSeanceEnCours(ETAT_EN_COURS);
    expect(await ouvrir().lireSeanceEnCours()).toEqual(ETAT_EN_COURS);
    await ouvrir().enregistrerSeanceEnCours(null);
    expect(await ouvrir().lireSeanceEnCours()).toBeNull();
  });

  it('ne partage aucune référence avec l\'appelant', async () => {
    const depot = nouveau();
    const profil = structuredClone(PROFIL_FACTICE);
    await depot.enregistrerProfil(profil);
    (profil.materiel as string[]).push('halteres');
    const lu = await depot.lireProfil();
    (lu!.materiel as string[]).push('elastique');
    expect(await depot.lireProfil()).toEqual(PROFIL_FACTICE);
  });

  it.each([
    ['exporter', (d: Depot) => d.exporter()],
    ['importer', (d: Depot) => d.importer('{}')],
    ['toutEffacer', (d: Depot) => d.toutEffacer()],
  ])('%s échoue clairement tant que la phase 3 n\'est pas faite', async (_methode, appeler) => {
    await expect(appeler(nouveau())).rejects.toMatchObject({ code: 'pas_encore_disponible' });
  });
});

describe('préférences déjà abîmées en base (Dexie)', () => {
  it.each(ABIMEES)('relit une valeur %s', async (_cas, valeur, attendu) => {
    const indexedDB = new IDBFactory();
    const depot = creerDepotDexie({ indexedDB, IDBKeyRange });
    await depot.lirePreferences();
    const base = new Dexie('fitmaker', { indexedDB, IDBKeyRange });
    await base.open();
    await base.table('preferences').put({ cle: 'courant', valeur });
    base.close();
    expect(await depot.lirePreferences()).toStrictEqual(attendu);
  });
});

describe('pannes de stockage (Dexie)', () => {
  afterEach(() => vi.restoreAllMocks());

  const echec = async (promesse: Promise<unknown>) => {
    const erreur = await promesse.then(
      () => null,
      (e: unknown) => e,
    );
    expect(erreur).toBeInstanceOf(ErreurDepot);
    return (erreur as ErreurDepot).code;
  };

  it('signale un stockage absent, en lecture comme en écriture', async () => {
    const depot = creerDepotDexie({
      indexedDB: {
        open: () => {
          throw new DOMException('refusé', 'SecurityError');
        },
      } as unknown as IDBFactory,
      IDBKeyRange,
    });
    expect(await echec(depot.lireProfil())).toBe('indisponible');
    expect(await echec(depot.enregistrerSeance(HISTORIQUE_FACTICE[0]!))).toBe('indisponible');
    expect(await echec(depot.enregistrerSeanceEnCours(ETAT_EN_COURS))).toBe('indisponible');
    expect(await echec(depot.lirePreferences())).toBe('indisponible');
    expect(await echec(depot.enregistrerPreferences(PREFERENCES_CHOISIES))).toBe('indisponible');
  });

  it('signale un stockage plein sans toucher à ce qui existe', async () => {
    const depot = creerDepotDexie({ indexedDB: new IDBFactory(), IDBKeyRange });
    await depot.enregistrerProfil(PROFIL_FACTICE);
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('plein', 'QuotaExceededError');
    });
    expect(await echec(depot.enregistrerProfil({ ...PROFIL_FACTICE, niveau: 3 }))).toBe('stockage_plein');
    expect(await echec(depot.enregistrerSeance(HISTORIQUE_FACTICE[0]!))).toBe('stockage_plein');
    vi.restoreAllMocks();
    expect(await depot.lireProfil()).toEqual(PROFIL_FACTICE);
    expect(await depot.lireHistorique()).toEqual([]);
  });
});
