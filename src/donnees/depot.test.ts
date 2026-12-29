import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Depot, EtatLecteur, Preferences, Profil, SeanceRealisee } from '../contrats';
import { HISTORIQUE_FACTICE, PROFIL_FACTICE, SEANCE_FACTICE } from '../exemples';
import { creerDepotDexie } from './depot-dexie';
import { creerDepotMemoire } from './depot-memoire';
import { ErreurDepot, type CodeErreurDepot } from './erreurs';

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

const MESSAGE_REMPLACEES =
  'Tes données ont été effacées ou remplacées dans une autre fenêtre. Cette séance n’est pas enregistrée.';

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

  const refus = { name: 'ErreurDepot', code: 'donnees_remplacees', message: MESSAGE_REMPLACEES };

  it('ne change pas d’époque lors des écritures ordinaires ni à la réouverture', async () => {
    const ouvrir = preparer();
    const epoque = await ouvrir().lireEpoque();
    await ouvrir().enregistrerProfil(PROFIL_FACTICE);
    await ouvrir().enregistrerPreferences(PREFERENCES_CHOISIES);
    await ouvrir().enregistrerSeance(seance('a', '2026-12-28'), epoque);
    await ouvrir().enregistrerSeanceEnCours(ETAT_EN_COURS, epoque);
    await ouvrir().enregistrerSeanceEnCours(null, epoque);
    await ouvrir().exporter();
    expect(await ouvrir().lireEpoque()).toBe(epoque);
  });

  it.each<[string, (depot: Depot) => Promise<unknown>]>([
    ['« Tout effacer »', (d) => d.toutEffacer()],
    ['un import', async (d) => expect(await d.importer(await d.exporter())).toMatchObject({ ok: true })],
  ])('après %s ailleurs, refuse les écritures d’avant et n’écrit rien', async (_cas, agir) => {
    const ouvrir = preparer();
    const [a, b] = [ouvrir(), ouvrir()];
    await a.enregistrerSeanceEnCours(ETAT_EN_COURS);
    const epoque = await a.lireEpoque();
    await agir(b);
    const avant = [await b.lireHistorique(), await b.lireSeanceEnCours()];

    await expect(a.enregistrerSeance(seance('perimee', '2026-12-28'), epoque)).rejects.toMatchObject(refus);
    await expect(a.enregistrerSeanceEnCours({ ...ETAT_EN_COURS, statut: 'terminee' }, epoque)).rejects.toMatchObject(refus);
    await expect(a.enregistrerSeanceEnCours(null, epoque)).rejects.toMatchObject(refus);
    expect([await b.lireHistorique(), await b.lireSeanceEnCours()]).toEqual(avant);

    const nouvelle = await a.lireEpoque();
    expect(nouvelle).not.toBe(epoque);
    await a.enregistrerSeance(seance('neuve', '2026-12-28'), nouvelle);
    expect(await ids(b)).toContain('neuve');
  });

  it('donne une époque différente à chaque effacement, même depuis deux onglets à la fois', async () => {
    const ouvrir = preparer();
    const [a, b] = [ouvrir(), ouvrir()];
    const vues = [await a.lireEpoque()];
    for (const depot of [a, a, b]) {
      await depot.toutEffacer();
      vues.push(await depot.lireEpoque());
    }
    await Promise.all([a.toutEffacer(), b.toutEffacer()]);
    vues.push(await a.lireEpoque());
    expect(new Set(vues).size).toBe(vues.length);
  });

  it('n’exporte ni n’importe l’époque', async () => {
    const depot = nouveau();
    await depot.toutEffacer();
    const epoque = await depot.lireEpoque();
    const fichier = await depot.exporter();
    expect(fichier).not.toContain(epoque);
    expect(fichier).not.toContain('epoque');
    await depot.importer(JSON.stringify({ ...JSON.parse(fichier), epoque: 'imposee' }));
    expect(await depot.lireEpoque()).not.toBe('imposee');
  });

  const dos = { zone: 'dos' as const, exerciceId: 'a' };
  const genou = { zone: 'genou' as const, exerciceId: 'b' };
  const finie = seance('s', '2026-12-28', { statut: 'terminee', actifSecondes: 600, ressenti: 'bien', genes: [dos] });

  it('une entrée terminée ne redevient pas abandonnée, ne perd ni ressenti ni gêne', async () => {
    const ouvrir = preparer();
    await ouvrir().enregistrerSeance(finie);
    await ouvrir().enregistrerSeance({ ...finie, statut: 'abandonnee', actifSecondes: 30, ressenti: null, genes: [genou] });
    expect(await ouvrir().lireHistorique()).toStrictEqual([{ ...finie, genes: [dos, genou] }]);
  });

  it('accepte un ressenti changé après coup, sans doubler ni perdre les gênes', async () => {
    const depot = nouveau();
    await depot.enregistrerSeance(finie);
    await depot.enregistrerSeance({ ...finie, ressenti: 'trop_dur', genes: [genou, dos] });
    await depot.enregistrerSeance({ ...finie, ressenti: null, genes: [] });
    expect(await depot.lireHistorique()).toStrictEqual([{ ...finie, ressenti: 'trop_dur', genes: [dos, genou] }]);
  });

  it('passe d’abandonnée à terminée en réunissant les gênes', async () => {
    const depot = nouveau();
    await depot.enregistrerSeance({ ...finie, statut: 'abandonnee', actifSecondes: 30, ressenti: null });
    await depot.enregistrerSeance({ ...finie, genes: [genou] });
    expect(await depot.lireHistorique()).toStrictEqual([{ ...finie, genes: [dos, genou] }]);
  });

  it('garde une gêne restée dans l’état d’une séance déjà terminée dans l’historique', async () => {
    const depot = nouveau();
    const id = ETAT_EN_COURS.seance.id;
    await depot.enregistrerSeance({ ...finie, id });
    await depot.enregistrerSeanceEnCours({ ...ETAT_EN_COURS, statut: 'abandonnee', genes: [genou] });
    await depot.enregistrerSeanceEnCours(null);
    expect(await depot.lireHistorique()).toStrictEqual([{ ...finie, id, genes: [dos, genou] }]);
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

describe('messages d’erreur', () => {
  it.each<CodeErreurDepot>(['indisponible', 'stockage_plein', 'donnees_remplacees', 'inconnue'])(
    '« %s » s’écrit avec l’apostrophe ’',
    (code) => expect(new ErreurDepot(code).message).not.toContain("'"),
  );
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
