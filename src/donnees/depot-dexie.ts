import Dexie, { type DexieOptions, type EntityTable } from 'dexie';
import type { Depot, EtatLecteur, Preferences, Profil, SeanceRealisee } from '../contrats';
import { METHODES_PHASE_3, profilSeul } from './commun';
import { traduireErreur } from './erreurs';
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
  return base;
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

  return {
    ...METHODES_PHASE_3,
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
    lireHistorique: () =>
      proteger(async () => {
        const lignes = await base.seances.orderBy('[dateLocale+rang]').toArray();
        return lignes.map((ligne) => ligne.valeur);
      }),
    enregistrerSeance: (seance) =>
      proteger(() =>
        base.transaction('rw', base.seances, async () => {
          const rang =
            (await base.seances.get(seance.id))?.rang ??
            ((await base.seances.orderBy('rang').last())?.rang ?? 0) + 1;
          await base.seances.put({ id: seance.id, dateLocale: seance.dateLocale, rang, valeur: seance });
        }),
      ),
    lireSeanceEnCours: () => proteger(async () => (await base.enCours.get(CLE))?.valeur ?? null),
    enregistrerSeanceEnCours: (etat) =>
      proteger(async () => {
        if (etat === null) await base.enCours.delete(CLE);
        else await base.enCours.put({ cle: CLE, valeur: etat });
      }),
  };
}
