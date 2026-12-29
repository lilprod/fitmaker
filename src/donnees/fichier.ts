/**
 * Fichier de sauvegarde : lisible, versionné, validé en entier avant d'écrire quoi que ce soit.
 * Tout champ absent du contrat est écarté à la lecture (dont d'éventuelles réponses au questionnaire).
 * Les identifiants d'exercices sont libres : le catalogue peut changer sans invalider un fichier.
 */
import { z } from 'zod';
import type { Cible, Etape, EtatLecteur, Preferences, Profil, Seance, SeanceRealisee } from '../contrats';
import { numeroJour } from './dates';

/** À augmenter dès que la forme du fichier change. */
export const VERSION_FICHIER = 1;

/** En caractères. Large : des années d'historique tiennent dedans. */
export const TAILLE_MAX_IMPORT = 50_000_000;

export interface Donnees {
  profil: Profil | null;
  preferences: Preferences;
  /** De la plus ancienne à la plus récente. */
  historique: readonly SeanceRealisee[];
  seanceEnCours: EtatLecteur | null;
}

const positif = z.number().nonnegative();
const indice = z.int().nonnegative();
const date = z.string().refine((d) => !Number.isNaN(numeroJour(d)));
const niveau = z.literal([1, 2, 3]);
const objectif = z.enum(['bouger_plus', 'renforcement', 'cardio', 'mobilite']);
const zone = z.enum(['nuque', 'epaule', 'poignet', 'dos', 'hanche', 'genou', 'cheville']);
const phase = z.enum(['echauffement', 'principal', 'retour_au_calme']);

const profil = z.object({
  niveau,
  objectif,
  minutesParSeance: z.literal([10, 15, 20, 30]),
  seancesParSemaine: z.literal([2, 3, 4, 5]),
  materiel: z.array(z.enum(['tapis', 'chaise', 'mur', 'elastique', 'halteres'])),
  zonesSensibles: z.array(zone),
  sansSaut: z.boolean(),
  avisMedical: z.enum(['non_necessaire', 'conseille', 'obtenu']),
}) satisfies z.ZodType<Profil>;

const preferences = z.object({
  theme: z.enum(['gymnase', 'elan']),
  apparence: z.enum(['systeme', 'clair', 'sombre']),
  sons: z.boolean(),
  voix: z.boolean(),
  vibrations: z.boolean(),
}) satisfies z.ZodType<Preferences>;

const cible = z.discriminatedUnion('type', [
  z.object({ type: z.literal('duree'), secondes: positif }),
  z.object({ type: z.literal('repetitions'), nombre: positif, secondesParRepetition: positif }),
]) satisfies z.ZodType<Cible>;

const etape = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('exercice'),
    phase,
    exerciceId: z.string(),
    serie: positif,
    series: positif,
    cote: z.enum(['gauche', 'droite']).nullable(),
    cible,
  }),
  z.object({ type: z.literal('repos'), phase, secondes: positif }),
]) satisfies z.ZodType<Etape>;

const seance = z.object({
  id: z.string(),
  dateLocale: date,
  graine: z.number(),
  objectif,
  niveau: niveau.optional(),
  etapes: z.array(etape),
  dureeEstimeeSecondes: positif,
}) satisfies z.ZodType<Seance>;

const resultats = z.array(z.object({ indexEtape: indice, resultat: z.enum(['faite', 'passee']) }));

const genes = z.array(z.object({ zone, exerciceId: z.string() }));

const seanceRealisee = z.object({
  id: z.string(),
  seance,
  dateLocale: date,
  statut: z.enum(['terminee', 'abandonnee']),
  actifSecondes: positif,
  resultats,
  ressenti: z.enum(['trop_facile', 'bien', 'trop_dur']).nullable(),
  genes,
}) satisfies z.ZodType<SeanceRealisee>;

const etatLecteur = z.object({
  statut: z.enum(['pret', 'en_cours', 'pause', 'terminee', 'abandonnee']),
  seance,
  indexEtape: indice,
  indexMinimal: indice,
  ecouleEtapeMs: positif,
  dernierTicMs: z.number().nullable(),
  actifMs: positif,
  resultats,
  genes: genes.optional(),
}) satisfies z.ZodType<EtatLecteur>;

const donnees = z.object({
  profil: profil.nullable(),
  preferences,
  historique: z
    .array(seanceRealisee)
    .refine((liste) => new Set(liste.map((s) => s.id)).size === liste.length),
  seanceEnCours: etatLecteur.nullable(),
}) satisfies z.ZodType<Donnees>;

const entete = z.object({ application: z.literal('fitmaker'), version: z.int().positive() });

export function ecrireFichier(contenu: Donnees): string {
  const fichier = { application: 'fitmaker', version: VERSION_FICHIER, ...contenu };
  const lisible = JSON.stringify(fichier, null, 2);
  // Un export doit toujours pouvoir être réimporté : sans indentation s'il devient trop gros.
  return lisible.length <= TAILLE_MAX_IMPORT ? lisible : JSON.stringify(fichier);
}

export type Lecture = { ok: true; donnees: Donnees } | { ok: false; raison: string };

const refus = (raison: string): Lecture => ({ ok: false, raison: `${raison} Rien n’a été modifié.` });

export function lireFichier(json: string): Lecture {
  if (json.length > TAILLE_MAX_IMPORT) return refus('Ce fichier est trop volumineux pour être une sauvegarde FitMaker.');
  let brut: unknown;
  try {
    brut = JSON.parse(json.replace(/^\uFEFF/, ''));
  } catch {
    return refus("Ce fichier est illisible : il est abîmé, incomplet, ou ce n’est pas une sauvegarde FitMaker.");
  }
  const tete = entete.safeParse(brut);
  if (!tete.success) return refus("Ce fichier n’est pas une sauvegarde FitMaker.");
  if (tete.data.version > VERSION_FICHIER) {
    return refus("Ce fichier vient d’une version plus récente de FitMaker. Mets l’application à jour, puis réessaie.");
  }
  const lu = donnees.safeParse(brut);
  return lu.success
    ? { ok: true, donnees: lu.data }
    : refus('Cette sauvegarde est abîmée : certaines données sont absentes ou incorrectes.');
}
