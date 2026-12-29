import Dexie from 'dexie';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Depot, EtatLecteur, Preferences, SeanceRealisee } from '../contrats';
import { HISTORIQUE_FACTICE, PROFIL_FACTICE, SEANCE_FACTICE } from '../exemples';
import { creerDepotDexie } from './depot-dexie';
import { creerDepotMemoire } from './depot-memoire';
import { TAILLE_MAX_IMPORT, VERSION_FICHIER } from './fichier';
import { demanderStockagePersistant } from './stockage-persistant';

const PREFERENCES: Preferences = { theme: 'elan', apparence: 'sombre', sons: false, voix: true, vibrations: false };

/** Cite un exercice que le catalogue ne connaît pas. */
const INCONNUE = {
  ...SEANCE_FACTICE,
  id: 'seance-inconnue',
  etapes: SEANCE_FACTICE.etapes.map((e) => (e.type === 'exercice' ? { ...e, exerciceId: 'disparu' } : e)),
};

const EN_COURS: EtatLecteur = {
  statut: 'pause',
  seance: INCONNUE,
  indexEtape: 3,
  indexMinimal: 1,
  ecouleEtapeMs: 12_500,
  dernierTicMs: 1_800_000_000_000,
  actifMs: 95_000,
  resultats: [{ indexEtape: 0, resultat: 'faite' }],
};

const finie = (changements: Partial<EtatLecteur> = {}): EtatLecteur => ({
  ...EN_COURS,
  statut: 'terminee',
  ...changements,
});

/** Une entrée le même jour qu'une autre, avec un exercice inconnu : l'ordre doit survivre. */
const HISTORIQUE: readonly SeanceRealisee[] = [
  ...HISTORIQUE_FACTICE,
  { ...HISTORIQUE_FACTICE[4]!, id: 'a-meme-jour', seance: INCONNUE, genes: [{ zone: 'dos', exerciceId: 'disparu' }] },
];

async function remplir(depot: Depot) {
  await depot.enregistrerProfil(PROFIL_FACTICE);
  await depot.enregistrerPreferences(PREFERENCES);
  for (const s of HISTORIQUE) await depot.enregistrerSeance(s);
  await depot.enregistrerSeanceEnCours(EN_COURS);
}

const tout = async (depot: Depot) => ({
  profil: await depot.lireProfil(),
  preferences: await depot.lirePreferences(),
  historique: await depot.lireHistorique(),
  enCours: await depot.lireSeanceEnCours(),
});

const ATTENDU = { profil: PROFIL_FACTICE, preferences: PREFERENCES, historique: HISTORIQUE, enCours: EN_COURS };
const VIDE = {
  profil: null,
  preferences: { theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true },
  historique: [],
  enCours: null,
};

const dexie = () => creerDepotDexie({ indexedDB: new IDBFactory(), IDBKeyRange });
const VERSIONS: [string, () => Depot][] = [
  ['mémoire', creerDepotMemoire],
  ['Dexie', dexie],
];

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe.each(VERSIONS)('export, import et effacement, dépôt %s', (_nom, nouveau) => {
  it('redonne des données identiques après export, effacement puis import', async () => {
    const depot = nouveau();
    await remplir(depot);
    const fichier = await depot.exporter();
    await depot.toutEffacer();
    expect(await tout(depot)).toStrictEqual(VIDE);
    expect(await depot.importer(fichier)).toEqual({ ok: true, seances: HISTORIQUE.length });
    expect(await tout(depot)).toEqual(ATTENDU);
    expect(await depot.exporter()).toBe(fichier);
  });

  it('exporte un dépôt vide, réimportable, et remplace ce qui existait', async () => {
    const depot = nouveau();
    const vide = await nouveau().exporter();
    await remplir(depot);
    expect(await depot.importer(`\uFEFF${vide}`)).toEqual({ ok: true, seances: 0 });
    expect(await tout(depot)).toStrictEqual(VIDE);
  });

  it('écrit un fichier lisible, versionné, sans réponse au questionnaire', async () => {
    const depot = nouveau();
    await depot.enregistrerProfil({ ...PROFIL_FACTICE, reponses: [true] } as typeof PROFIL_FACTICE);
    const fichier = await depot.exporter();
    expect(fichier).toContain('\n  "version": 1');
    expect(fichier).not.toContain('reponses');
    expect(JSON.parse(fichier)).toMatchObject({ application: 'fitmaker', version: VERSION_FICHIER });
  });

  it("écarte à l'import les champs hors contrat", async () => {
    const depot = nouveau();
    await remplir(depot);
    const fichier = JSON.parse(await depot.exporter());
    fichier.reponses = [true];
    fichier.profil.reponses = [true];
    fichier.historique[0].reponses = [true];
    await depot.importer(JSON.stringify(fichier));
    expect(await tout(depot)).toEqual(ATTENDU);
    expect(await depot.exporter()).not.toContain('reponses');
  });

  type Fichier = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const abimer = (changer: (f: Fichier) => void) => (texte: string) => {
    const fichier = JSON.parse(texte) as Fichier;
    changer(fichier);
    return JSON.stringify(fichier);
  };

  it.each<[string, (texte: string) => string, RegExp]>([
    ['tronqué', (t) => t.slice(0, t.length / 2), /illisible/],
    ['vide', () => '', /illisible/],
    ['étranger', () => '{"a":1}', /pas une sauvegarde/],
    ['nul', () => 'null', /pas une sauvegarde/],
    ['plus récent', abimer((f) => (f.version = VERSION_FICHIER + 1)), /version plus récente/],
    ['trop gros', () => ' '.repeat(TAILLE_MAX_IMPORT + 1), /trop volumineux/],
    ['sans historique', abimer((f) => delete f.historique), /abîmée/],
    ['à la dernière séance fausse', abimer((f) => (f.historique.at(-1).actifSecondes = -1)), /abîmée/],
    ['à date impossible', abimer((f) => (f.historique[0].dateLocale = '2026-02-30')), /abîmée/],
    ['à identifiants en double', abimer((f) => f.historique.push(f.historique[0])), /abîmée/],
    ['à séance en cours fausse', abimer((f) => (f.seanceEnCours.statut = 'finie')), /abîmée/],
    ['à profil faux', abimer((f) => (f.profil.niveau = 4)), /abîmée/],
  ])('refuse un fichier %s et ne modifie rien', async (_cas, corrompre, raison) => {
    const depot = nouveau();
    await remplir(depot);
    const epoque = await depot.lireEpoque();
    const resultat = await depot.importer(corrompre(await depot.exporter()));
    expect(resultat).toMatchObject({ ok: false, raison: expect.stringMatching(raison) });
    expect((resultat as { raison: string }).raison).not.toContain("'");
    expect(await tout(depot)).toEqual(ATTENDU);
    expect(await depot.lireEpoque()).toBe(epoque);
  });
});

describe.each(VERSIONS)('séance finie non enregistrée, dépôt %s', (_nom, nouveau) => {
  const effacer = (d: Depot) => d.enregistrerSeanceEnCours(null);
  const remplacer = (d: Depot) =>
    d.enregistrerSeanceEnCours({ ...EN_COURS, seance: { ...SEANCE_FACTICE, id: 'suivante' } });

  it.each([
    ['effacée', effacer],
    ['remplacée par une autre', remplacer],
  ])("est écrite dans l'historique avant d'être %s", async (_cas, agir) => {
    const depot = nouveau();
    await depot.enregistrerSeanceEnCours(finie());
    await agir(depot);
    expect(await depot.lireHistorique()).toEqual([
      {
        id: INCONNUE.id,
        seance: INCONNUE,
        dateLocale: INCONNUE.dateLocale,
        statut: 'terminee',
        actifSecondes: 95,
        resultats: EN_COURS.resultats,
        ressenti: null,
        genes: [],
      },
    ]);
  });

  const notee: SeanceRealisee = {
    ...HISTORIQUE_FACTICE[0]!,
    id: INCONNUE.id,
    statut: 'abandonnee',
    actifSecondes: 30,
    genes: [{ zone: 'dos', exerciceId: 'disparu' }],
  };

  it('complète une entrée écrite pour une gêne en route, sans la perdre', async () => {
    const depot = nouveau();
    await depot.enregistrerSeance(notee);
    await depot.enregistrerSeanceEnCours(finie());
    await effacer(depot);
    expect(await depot.lireHistorique()).toMatchObject([
      { statut: 'terminee', actifSecondes: 95, genes: notee.genes },
    ]);
  });

  it('récupère une gêne que l’historique avait refusée, sans doublon', async () => {
    const depot = nouveau();
    await depot.enregistrerSeance(notee);
    const genes = [...notee.genes, { zone: 'genou' as const, exerciceId: 'autre' }];
    await depot.enregistrerSeanceEnCours({ ...finie(), statut: 'abandonnee', actifMs: 0, genes });
    await effacer(depot);
    expect(await depot.lireHistorique()).toMatchObject([{ id: INCONNUE.id, genes }]);
  });

  it('ne touche pas à une séance déjà enregistrée', async () => {
    const depot = nouveau();
    const ecrite: SeanceRealisee = { ...notee, statut: 'terminee', ressenti: 'trop_dur' };
    await depot.enregistrerSeance(ecrite);
    await depot.enregistrerSeanceEnCours(finie());
    await effacer(depot);
    expect(await depot.lireHistorique()).toEqual([ecrite]);
  });

  it.each([
    ['inachevée', EN_COURS],
    ['arrêtée sans effort', finie({ statut: 'abandonnee', actifMs: 0 })],
  ])("n'invente pas d'entrée pour une séance %s", async (_cas, etat) => {
    const depot = nouveau();
    await depot.enregistrerSeanceEnCours(etat);
    await effacer(depot);
    expect(await depot.lireHistorique()).toEqual([]);
  });
});

/** Fait échouer l'écriture d'une table, comme un stockage plein au milieu d'une transaction. */
function panneSur(table: string) {
  for (const methode of ['put', 'add'] as const) {
    const vraie = IDBObjectStore.prototype[methode];
    vi.spyOn(IDBObjectStore.prototype, methode).mockImplementation(function (this: IDBObjectStore, ...args) {
      if (this.name === table) throw new DOMException('plein', 'QuotaExceededError');
      return vraie.apply(this, args);
    });
  }
}

describe('pannes en cours d\'écriture (Dexie)', () => {
  it.each(['profil', 'preferences', 'seances', 'enCours', 'technique'])(
    "un import interrompu à l'écriture de « %s » laisse la base intacte",
    async (table) => {
      const depot = dexie();
      await remplir(depot);
      const source = creerDepotMemoire();
      await remplir(source);
      await source.enregistrerProfil({ ...PROFIL_FACTICE, niveau: 3 });
      const fichier = await source.exporter();
      const epoque = await depot.lireEpoque();
      panneSur(table);
      await expect(depot.importer(fichier)).rejects.toMatchObject({ code: 'stockage_plein' });
      vi.restoreAllMocks();
      expect(await tout(depot)).toEqual(ATTENDU);
      expect(await depot.lireEpoque()).toBe(epoque);
    },
  );

  it("garde la séance finie « en cours » tant qu'elle ne peut pas être écrite", async () => {
    const depot = dexie();
    await depot.enregistrerSeanceEnCours(finie());
    panneSur('seances');
    await expect(depot.enregistrerSeanceEnCours(null)).rejects.toMatchObject({ code: 'stockage_plein' });
    vi.restoreAllMocks();
    expect(await depot.lireSeanceEnCours()).toEqual(finie());
  });
});

describe('migration depuis le schéma 1 (Dexie)', () => {
  /** Recopie figée du schéma installé sur les appareils : ne pas la faire évoluer. */
  async function baseVersion1(enCours: EtatLecteur) {
    const indexedDB = new IDBFactory();
    const base = new Dexie('fitmaker', { indexedDB, IDBKeyRange });
    base.version(1).stores({
      profil: 'cle',
      preferences: 'cle',
      seances: 'id, rang, [dateLocale+rang]',
      enCours: 'cle',
    });
    await base.table('profil').put({ cle: 'courant', valeur: PROFIL_FACTICE });
    await base.table('preferences').put({ cle: 'courant', valeur: PREFERENCES });
    await base.table('seances').bulkPut(
      HISTORIQUE.map((valeur, i) => ({ id: valeur.id, dateLocale: valeur.dateLocale, rang: i + 1, valeur })),
    );
    await base.table('enCours').put({ cle: 'courant', valeur: enCours });
    base.close();
    return { depot: creerDepotDexie({ indexedDB, IDBKeyRange }), indexedDB };
  }

  const version = async (indexedDB: IDBFactory) =>
    (await indexedDB.databases()).find((b) => b.name === 'fitmaker')?.version;

  it('ne perd rien et passe en version 3', async () => {
    const { depot, indexedDB } = await baseVersion1(EN_COURS);
    expect(await version(indexedDB)).toBe(10);
    expect(await tout(depot)).toEqual(ATTENDU);
    expect(await version(indexedDB)).toBe(30); // Dexie multiplie par 10.
    expect(await depot.lireEpoque()).toBe('initiale');
    const nouvelle = { ...HISTORIQUE[0]!, id: 'apres', dateLocale: HISTORIQUE.at(-1)!.dateLocale };
    await depot.enregistrerSeance(nouvelle);
    expect(await depot.lireHistorique()).toEqual([...HISTORIQUE, nouvelle]);
  });

  it("sauve au passage une séance finie jamais écrite dans l'historique", async () => {
    const { depot } = await baseVersion1(finie());
    const historique = await depot.lireHistorique();
    expect(historique).toHaveLength(HISTORIQUE.length + 1);
    expect(historique).toContainEqual(expect.objectContaining({ id: INCONNUE.id, statut: 'terminee' }));
    expect(await depot.lireSeanceEnCours()).toEqual(finie());
  });
});

describe('migration depuis le schéma 2 (Dexie)', () => {
  it('une base sans époque marche, puis en change à l’effacement', async () => {
    const indexedDB = new IDBFactory();
    const base = new Dexie('fitmaker', { indexedDB, IDBKeyRange });
    // Recopie figée du schéma 2.
    base.version(2).stores({
      profil: 'cle',
      preferences: 'cle',
      seances: 'id, rang, [dateLocale+rang]',
      enCours: 'cle',
    });
    await base.table('profil').put({ cle: 'courant', valeur: PROFIL_FACTICE });
    base.close();

    const depot = creerDepotDexie({ indexedDB, IDBKeyRange });
    const epoque = await depot.lireEpoque();
    expect(await depot.lireProfil()).toEqual(PROFIL_FACTICE);
    await depot.enregistrerSeance(HISTORIQUE[0]!, epoque);
    expect(await depot.lireHistorique()).toEqual([HISTORIQUE[0]]);
    await depot.toutEffacer();
    expect(await depot.lireEpoque()).not.toBe(epoque);
  });

  it('l’effacement ne laisse que l’époque', async () => {
    const indexedDB = new IDBFactory();
    const depot = creerDepotDexie({ indexedDB, IDBKeyRange });
    await remplir(depot);
    await depot.toutEffacer();
    const base = new Dexie('fitmaker', { indexedDB, IDBKeyRange });
    await base.open();
    const restes = await Promise.all(base.tables.map(async (t) => [t.name, await t.count()] as const));
    expect(restes.filter(([, n]) => n > 0)).toEqual([['technique', 1]]);
    expect(await base.table('technique').toArray()).toEqual([{ cle: 'courant', valeur: await depot.lireEpoque() }]);
    base.close();
  });
});

describe('demanderStockagePersistant', () => {
  const avec = (storage: unknown) => {
    vi.stubGlobal('navigator', { storage });
    return demanderStockagePersistant();
  };
  const oui = () => Promise.resolve(true);
  const non = () => Promise.resolve(false);
  const panne = () => Promise.reject(new Error('refusé'));

  it('rend accordé, refusé ou indisponible sans jamais lever', async () => {
    expect(await avec({ persisted: non, persist: oui })).toBe('accorde');
    expect(await avec({ persisted: oui, persist: panne })).toBe('accorde');
    expect(await avec({ persisted: non, persist: non })).toBe('refuse');
    expect(await avec({ persisted: non, persist: panne })).toBe('indisponible');
    expect(await avec(undefined)).toBe('indisponible');
    expect(await avec({})).toBe('indisponible');
  });
});
