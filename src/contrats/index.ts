/**
 * Contrats partagés de FitMaker. Fichier GELÉ : seul l'orchestrateur le modifie.
 * Aucune logique ici, uniquement des types.
 */

// ───────────── Vocabulaire ─────────────

/** 1 = débutant ou reprise, 2 = régulier, 3 = confirmé. */
export type Niveau = 1 | 2 | 3;
export type Objectif = 'bouger_plus' | 'renforcement' | 'cardio' | 'mobilite';
export type Materiel = 'tapis' | 'chaise' | 'mur' | 'elastique' | 'halteres';
export type ZoneSensible = 'nuque' | 'epaule' | 'poignet' | 'dos' | 'hanche' | 'genou' | 'cheville';
export type Mouvement =
  | 'squat' | 'fente' | 'charniere_hanche' | 'pousser' | 'tirer'
  | 'gainage' | 'cardio' | 'mobilite' | 'etirement';
export type Phase = 'echauffement' | 'principal' | 'retour_au_calme';
/** Date civile de l'appareil, « AAAA-MM-JJ ». Jamais de conversion UTC. */
export type DateLocale = string;

// ───────────── Catalogue (contenu-exercices) ─────────────

export type Articulation =
  | 'tete' | 'cou' | 'bassin'
  | 'epauleG' | 'coudeG' | 'mainG' | 'epauleD' | 'coudeD' | 'mainD'
  | 'hancheG' | 'genouG' | 'piedG' | 'hancheD' | 'genouD' | 'piedD';

export type Point = readonly [x: number, y: number];

/**
 * Repère 100 × 100, origine en haut à gauche, sol à y = 92.
 * De profil, la personne regarde vers la droite et son côté droit est au premier plan.
 * De face, les articulations « G » sont à gauche de l'écran. Un exercice unilatéral montre le côté droit.
 * `piedG` et `piedD` désignent la cheville ; l'affichage en déduit le pied.
 */
export type Pose = Record<Articulation, Point> & {
  /** Milieu du dos, seulement s'il s'arrondit ou se creuse. Absent : dos droit. */
  dos?: Point;
};

/** Appui visible, immobile pendant l'animation. */
export type Decor =
  /** `x` : milieu de l'assise, `hauteur` : y de l'assise ; `dossier` : côté du dossier. */
  | { type: 'chaise'; x: number; hauteur: number; dossier: 'gauche' | 'droite' }
  /** `x` : face du mur ; `cote` : côté où se trouve le mur par rapport à la personne. */
  | { type: 'mur'; x: number; cote: 'gauche' | 'droite' };

/** Matériel tenu, qui suit les mains. */
export type Objet =
  /** Un haltère dans chaque main. */
  | { type: 'halteres' }
  /** Tendu entre les deux mains, ou de chaque main au pied du même côté (l'élastique passe sous les pieds). */
  | { type: 'elastique'; tendu: 'entre_les_mains' | 'sous_les_pieds' };

/** 1 image pour une posture tenue, 2 à 4 pour un mouvement. Lue en boucle. */
export interface Animation {
  vue: 'profil' | 'face';
  /** Obligatoire si `materiel` contient « chaise » ou « mur ». */
  decor?: Decor;
  /** Obligatoire si `materiel` contient « halteres » ou « elastique ». */
  objet?: Objet;
  images: readonly { pose: Pose; /** transition vers l'image suivante */ dureeMs: number }[];
}

export type Cible =
  | { type: 'duree'; secondes: number }
  | { type: 'repetitions'; nombre: number; /** sert à estimer la durée */ secondesParRepetition: number };

export interface Exercice {
  /** Stable, minuscules et tirets : « squat-chaise ». Jamais réutilisé ni renommé. */
  id: string;
  nom: string;
  mouvement: Mouvement;
  phases: readonly Phase[];
  niveau: Niveau;
  impact: 'sans_saut' | 'saut';
  /** Tout le matériel indispensable. Vide = aucun. */
  materiel: readonly Materiel[];
  /** Zones chargées de façon notable : l'exercice est exclu si l'une est déclarée sensible. */
  zonesSollicitees: readonly ZoneSensible[];
  /** Vrai : l'exercice est fait à gauche puis à droite, `cible` vaut par côté. */
  unilateral: boolean;
  cible: Cible;
  /** 2 à 4 phrases courtes à l'impératif, lisibles et prononçables pendant l'effort. */
  consignes: readonly string[];
  erreursFrequentes: readonly string[];
  respiration: string;
  plusFacileId: string | null;
  plusDifficileId: string | null;
  animation: Animation;
}

// ───────────── Profil (ecrans, donnees-suivi) ─────────────

export interface Profil {
  niveau: Niveau;
  objectif: Objectif;
  minutesParSeance: 10 | 15 | 20 | 30;
  /** Objectif hebdomadaire. */
  seancesParSemaine: 2 | 3 | 4 | 5;
  materiel: readonly Materiel[];
  zonesSensibles: readonly ZoneSensible[];
  /** Vrai : aucun exercice à saut (voisins, articulations, préférence). */
  sansSaut: boolean;
  /** Conclusion du questionnaire de sécurité. Les réponses ne sont jamais conservées. */
  avisMedical: 'non_necessaire' | 'conseille' | 'obtenu';
}

// ───────────── Préférences (ecrans, lecteur-seance, donnees-suivi) ─────────────

/** Palette de couleurs. Présentée par son nom, jamais associée à un genre. */
export type Theme = 'gymnase' | 'elan';

export interface Preferences {
  theme: Theme;
  /** `systeme` suit le réglage clair ou sombre de l'appareil. */
  apparence: 'systeme' | 'clair' | 'sombre';
  sons: boolean;
  voix: boolean;
  vibrations: boolean;
}

// ───────────── Séance et générateur (moteur-seance) ─────────────

export type Etape =
  | {
      type: 'exercice';
      phase: Phase;
      exerciceId: string;
      serie: number;
      series: number;
      cote: 'gauche' | 'droite' | null;
      cible: Cible;
    }
  | { type: 'repos'; phase: Phase; secondes: number };

export interface Seance {
  id: string;
  dateLocale: DateLocale;
  graine: number;
  objectif: Objectif;
  /** Niveau du profil à la création. Absent des séances d'avant la phase 3. */
  niveau?: Niveau;
  etapes: readonly Etape[];
  dureeEstimeeSecondes: number;
}

export interface EntreeGenerateur {
  profil: Profil;
  catalogue: readonly Exercice[];
  /** De la plus ancienne à la plus récente. */
  historique: readonly SeanceRealisee[];
  dateLocale: DateLocale;
  /** Même entrée, même graine : même séance. */
  graine: number;
}

export type ResultatSeance =
  | { ok: true; seance: Seance }
  | { ok: false; raison: 'catalogue_insuffisant'; mouvementsManquants: readonly Mouvement[] };

export type GenererSeance = (entree: EntreeGenerateur) => ResultatSeance;

/**
 * Remplace toutes les étapes restantes de cet exercice, à partir de `indexEtape`.
 * En cas de gêne, remplace aussi les exercices à venir qui chargent la même zone.
 */
export type RemplacerExercice = (
  seance: Seance,
  indexEtape: number,
  motif: { type: 'trop_dur' } | { type: 'gene'; zone: ZoneSensible },
  entree: EntreeGenerateur,
) => ResultatSeance;

/**
 * Écourte la séance quand aucun remplacement sûr n'existe : garde les étapes avant `indexEtape`, puis
 * met à sa place un retour au calme qui respecte `entree` (gênes déjà ajoutées par `ajouterGene`).
 * À passer ensuite à l'action `remplacer`. Refus : il ne reste qu'à arrêter.
 */
export type EcourterSeance = (seance: Seance, indexEtape: number, entree: EntreeGenerateur) => ResultatSeance;

/**
 * Niveau à proposer, ou null s'il n'y a rien à changer. Un cran d'écart au plus. Jamais plus haut si
 * `avisMedical` vaut « conseille ». L'écran demande l'accord : le profil ne change jamais tout seul.
 */
export type ProposerNiveau = (
  profil: Profil,
  historique: readonly SeanceRealisee[],
  dateLocale: DateLocale,
) => Niveau | null;

// ───────────── Lecteur : machine à états pure (moteur-seance), affichée par lecteur-seance ─────────────

export interface EtatLecteur {
  statut: 'pret' | 'en_cours' | 'pause' | 'terminee' | 'abandonnee';
  seance: Seance;
  indexEtape: number;
  /** « Précédent » ne remonte jamais avant : 0 au départ, étape courante après un remplacement. */
  indexMinimal: number;
  /** Temps écoulé dans l'étape, pauses exclues. */
  ecouleEtapeMs: number;
  /** Horodatage du dernier passage dans `reduire`. Null avant le départ. */
  dernierTicMs: number | null;
  /** Temps d'exercice réel, repos et pauses exclus. */
  actifMs: number;
  resultats: readonly ResultatEtape[];
  /** Gênes signalées, tenues par lecteur-seance : elles survivent même si l'historique refuse l'écriture. */
  genes?: readonly GeneSignalee[];
}

export interface GeneSignalee {
  zone: ZoneSensible;
  exerciceId: string;
}

export interface ResultatEtape {
  indexEtape: number;
  resultat: 'faite' | 'passee';
}

export type ActionLecteur =
  | { type: 'demarrer' }
  | { type: 'tic' }
  | { type: 'pause' }
  | { type: 'reprendre' }
  /** L'utilisateur a fini ses répétitions. */
  | { type: 'valider' }
  | { type: 'passer' }
  | { type: 'precedent' }
  /** Nouvelle séance issue de `RemplacerExercice`. */
  | { type: 'remplacer'; seance: Seance }
  | { type: 'abandonner' };

/** À traduire en son, voix ou vibration. Émis une seule fois. */
export type SignalLecteur =
  | { type: 'debut_etape'; indexEtape: number }
  | { type: 'compte_a_rebours'; secondes: 3 | 2 | 1 }
  | { type: 'mi_temps' }
  /** L'application a été suspendue : la séance s'est mise en pause seule. */
  | { type: 'pause_automatique' }
  | { type: 'fin_seance' };

export type CreerLecteur = (seance: Seance) => EtatLecteur;
export type ReduireLecteur = (
  etat: EtatLecteur,
  action: ActionLecteur,
  maintenantMs: number,
) => { etat: EtatLecteur; signaux: readonly SignalLecteur[] };

// ───────────── Historique, suivi, stockage (donnees-suivi) ─────────────

export interface SeanceRealisee {
  id: string;
  seance: Seance;
  /** Date de début : une séance finie après minuit compte pour la veille. */
  dateLocale: DateLocale;
  statut: 'terminee' | 'abandonnee';
  actifSecondes: number;
  resultats: readonly ResultatEtape[];
  ressenti: 'trop_facile' | 'bien' | 'trop_dur' | null;
  genes: readonly GeneSignalee[];
}

export interface Suivi {
  /** Semaine civile, du lundi au dimanche. */
  semaine: { seances: number; objectif: number; minutesActives: number };
  /** Semaines consécutives où l'objectif est atteint ; la semaine en cours ne casse rien. */
  semainesReussies: number;
  /** 12 dernières semaines, la plus ancienne d'abord. */
  parSemaine: readonly { lundi: DateLocale; seances: number; minutesActives: number }[];
  totalSeances: number;
}

export type CalculerSuivi = (
  historique: readonly SeanceRealisee[],
  profil: Profil,
  aujourdhui: DateLocale,
) => Suivi;

export interface Depot {
  lireProfil(): Promise<Profil | null>;
  enregistrerProfil(profil: Profil): Promise<void>;
  /** Jamais null. Par défaut : gymnase, systeme, sons, voix et vibrations actifs. */
  lirePreferences(): Promise<Preferences>;
  enregistrerPreferences(preferences: Preferences): Promise<void>;
  /** De la plus ancienne à la plus récente. */
  lireHistorique(): Promise<readonly SeanceRealisee[]>;
  /**
   * Change à chaque « Tout effacer » et à chaque import réussi, dans la même transaction. Une séance ou
   * un bilan ouverts avant gardent l'ancienne valeur : leurs écritures sont alors refusées.
   */
  lireEpoque(): Promise<string>;
  /**
   * Remplace l'entrée de même id : sert aussi à ajouter le ressenti après coup. Une entrée « terminée »
   * ne redevient jamais « abandonnée », ne perd ni ressenti ni gêne.
   * Avec `epoque`, lève `ErreurDepot` de code `donnees_remplacees` et n'écrit rien si elle a changé.
   */
  enregistrerSeance(seance: SeanceRealisee, epoque?: string): Promise<void>;
  /** Séance interrompue (appel, fermeture), à proposer au retour. */
  lireSeanceEnCours(): Promise<EtatLecteur | null>;
  /** `epoque` : comme pour `enregistrerSeance`. */
  enregistrerSeanceEnCours(etat: EtatLecteur | null, epoque?: string): Promise<void>;
  exporter(): Promise<string>;
  /** Tout ou rien : un fichier invalide ne modifie rien. */
  importer(json: string): Promise<{ ok: true; seances: number } | { ok: false; raison: string }>;
  toutEffacer(): Promise<void>;
}

/** Demande au navigateur de ne pas effacer les données de lui-même. Ne lève jamais d'erreur. */
export type DemanderStockagePersistant = () => Promise<'accorde' | 'refuse' | 'indisponible'>;

/** Écran P3, construit par lecteur-seance et ouvert par ecrans. */
export interface ProprietesLecteurSeance {
  seance: Seance;
  /** État sauvegardé à reprendre, ou null pour commencer. */
  reprise: EtatLecteur | null;
  /** Entrée qui a servi à générer la séance : catalogue, profil, historique. */
  entree: EntreeGenerateur;
  depot: Depot;
  /** Lue avec le profil, avant l'ouverture : à passer à chaque écriture de la séance. */
  epoque?: string;
  preferences: Preferences;
  /** Son coupé ou remis depuis la séance : à enregistrer par l'appelant. */
  onPreferences: (preferences: Preferences) => void;
  /** Appelé une fois, après l'enregistrement dans l'historique. `ressenti` vaut null : l'écran de fin le demande. */
  onFin: (seance: SeanceRealisee) => void;
  /**
   * Retour à l'accueil sans écran de fin : séance finie mais non enregistrée, mise de côté, ou données
   * effacées ou remplacées dans une autre fenêtre.
   */
  onReporter?: () => void;
  /**
   * Demandé avant de reprendre après une pause. Faux : le lecteur reste en pause et l'appelant met la
   * séance de côté, parce qu'elle attend depuis trop longtemps.
   */
  reprisePermise?: (enPauseDepuisMs: number) => boolean;
}

// ───────────── Interface visuelle (designer-ui-ux) ─────────────

export interface ProprietesSilhouette {
  animation: Animation;
  /** Inverse gauche et droite pour les exercices unilatéraux. */
  miroir?: boolean;
  enPause?: boolean;
  /** Texte alternatif : nom de l'exercice. */
  libelle: string;
}
