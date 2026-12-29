import Dexie, { type DexieOptions, type EntityTable } from 'dexie';
import type { Depot, EtatLecteur, Preferences, Profil, SeanceRealisee } from '../contrats';
import { fusionner, profilSeul, seanceASauver } from './commun';
import { EPOQUE_INITIALE, nouvelleEpoque, verifierEpoque } from './epoque';
import { traduireErreur } from './erreurs';
import { ecrireFichier, lireFichier } from './fichier';
import { preferencesCompletes } from './preferences';

/** Profil, préférences et séance en cours n'existent qu'en un exemplaire. */
const CLE = 'courant';

interface LigneUnique<T> {
  cle: typeof CLE;
  valeur: T;
}

interface LigneSeance {
  id: string;
  dateLocale: string;
  /** Ordre du premier enregistrement : départage les séances d'un même jour. */
  rang: number;
  valeur: SeanceRealisee;
}

type Base = Dexie & {
  profil: EntityTable<LigneUnique<Profil>, 'cle'>;
  preferences: EntityTable<LigneUnique<Preferences>, 'cle'>;
  seances: EntityTable<LigneSeance, 'id'>;
  enCours: EntityTable<LigneUnique<EtatLecteur>, 'cle'>;
  /** Valeurs sans rien de personnel : elles survivent à « Tout effacer ». */
  technique: EntityTable<LigneUnique<string>, 'cle'>;
};

export interface OptionsDepotDexie extends Pick<DexieOptions, 'indexedDB' | 'IDBKeyRange'> {
  nom?: string;
}

function ouvrirBase({ nom = 'fitmaker', ...options }: OptionsDepotDexie): Base {
  const base = new Dexie(nom, options) as Base;
  base.version(1).stores({
    profil: 'cle',
    preferences: 'cle',
    seances: 'id, rang, [dateLocale+rang]',
    enCours: 'cle',
  });
  // Version 2 : mêmes tables. Une séance finie restée « en cours » (historique jamais écrit) est sauvée.
  base
    .version(2)
    .stores({})
    .upgrade(async (tx) => {
      const enCours = (await tx.table('enCours').get(CLE)) as LigneUnique<EtatLecteur> | undefined;
      if (enCours) await archiver(tx.table('seances'), enCours.valeur);
    });
  // Version 3 : l’époque. Sa table est vide au départ, ce qui vaut `EPOQUE_INITIALE`.
  base.version(3).stores({ technique: 'cle' });
  return base;
}

type TableSeances = Pick<Base['seances'], 'get' | 'put' | 'orderBy'>;

/** Remplace l'entrée de même id en gardant son rang. À appeler dans une transaction. */
async function ecrireSeance(table: TableSeances, seance: SeanceRealisee): Promise<void> {
  const deja = await table.get(seance.id);
  const rang = deja?.rang ?? ((await table.orderBy('rang').last())?.rang ?? 0) + 1;
  const valeur = fusionner(deja?.valeur, seance);
  await table.put({ id: valeur.id, dateLocale: valeur.dateLocale, rang, valeur });
}

async function archiver(table: TableSeances, etat: EtatLecteur): Promise<void> {
  const aSauver = seanceASauver(etat, (await table.get(etat.seance.id))?.valeur);
  if (aSauver) await ecrireSeance(table, aSauver);
}

/** Toute panne ressort en `ErreurDepot` : rien n'est avalé. */
async function proteger<T>(operation: () => PromiseLike<T>): Promise<T> {
  try {
    return await operation();
  } catch (erreur) {
    throw traduireErreur(erreur);
  }
}

export function creerDepotDexie(options: OptionsDepotDexie = {}): Depot {
  const base = ouvrirBase(options);

  const tables = [base.profil, base.preferences, base.seances, base.enCours];
  const historique = async () =>
    (await base.seances.orderBy('[dateLocale+rang]').toArray()).map((ligne) => ligne.valeur);
  const vider = () => Promise.all(tables.map((table) => table.clear()));
  const epoque = async () => (await base.technique.get(CLE))?.valeur ?? EPOQUE_INITIALE;
  /** À appeler dans la transaction qui efface ou remplace les données. */
  const changerEpoque = () => base.technique.put({ cle: CLE, valeur: nouvelleEpoque() });

  return {
    lireProfil: () => proteger(async () => (await base.profil.get(CLE))?.valeur ?? null),
    enregistrerProfil: (profil) =>
      proteger(async () => {
        await base.profil.put({ cle: CLE, valeur: profilSeul(profil) });
      }),
    lirePreferences: () =>
      proteger(async () => preferencesCompletes((await base.preferences.get(CLE))?.valeur)),
    enregistrerPreferences: (preferences) =>
      proteger(async () => {
        await base.preferences.put({ cle: CLE, valeur: preferencesCompletes(preferences) });
      }),
    lireHistorique: () => proteger(historique),
    lireEpoque: () => proteger(epoque),
    enregistrerSeance: (seance, attendue) =>
      proteger(() =>
        base.transaction('rw', base.seances, base.technique, async () => {
          verifierEpoque(attendue, await epoque());
          await ecrireSeance(base.seances, seance);
        }),
      ),
    lireSeanceEnCours: () => proteger(async () => (await base.enCours.get(CLE))?.valeur ?? null),
    enregistrerSeanceEnCours: (etat, attendue) =>
      proteger(() =>
        // Une seule transaction : si la séance finie ne peut pas être écrite, elle reste « en cours ».
        base.transaction('rw', base.enCours, base.seances, base.technique, async () => {
          verifierEpoque(attendue, await epoque());
          const ancien = (await base.enCours.get(CLE))?.valeur;
          if (ancien && ancien.seance.id !== etat?.seance.id) await archiver(base.seances, ancien);
          if (etat === null) await base.enCours.delete(CLE);
          else await base.enCours.put({ cle: CLE, valeur: etat });
        }),
      ),
    exporter: () =>
      proteger(async () =>
        ecrireFichier(
          await base.transaction('r', tables, async () => {
            const profil = (await base.profil.get(CLE))?.valeur;
            return {
              profil: profil ? profilSeul(profil) : null,
              preferences: preferencesCompletes((await base.preferences.get(CLE))?.valeur),
              historique: await historique(),
              seanceEnCours: (await base.enCours.get(CLE))?.valeur ?? null,
            };
          }),
        ),
      ),
    importer: async (json) => {
      const lu = lireFichier(json);
      if (!lu.ok) return lu;
      const { profil, preferences, historique: seances, seanceEnCours } = lu.donnees;
      await proteger(() =>
        base.transaction('rw', [...tables, base.technique], async () => {
          await vider();
          await changerEpoque();
          if (profil) await base.profil.put({ cle: CLE, valeur: profil });
          await base.preferences.put({ cle: CLE, valeur: preferences });
          await base.seances.bulkAdd(
            seances.map((valeur, i) => ({ id: valeur.id, dateLocale: valeur.dateLocale, rang: i + 1, valeur })),
          );
          if (seanceEnCours) await base.enCours.put({ cle: CLE, valeur: seanceEnCours });
        }),
      );
      return { ok: true, seances: seances.length };
    },
    toutEffacer: () =>
      proteger(() =>
        base.transaction('rw', [...tables, base.technique], async () => {
          await vider();
          await changerEpoque();
        }),
      ),
  };
}
