export type CodeErreurDepot =
  /** Stockage inaccessible : navigation privée, réglage du navigateur, base fermée. */
  | 'indisponible'
  | 'stockage_plein'
  /** Époque périmée : « Tout effacer » ou un import a eu lieu depuis. */
  | 'donnees_remplacees'
  | 'inconnue';

const MESSAGES: Record<CodeErreurDepot, string> = {
  indisponible:
    "Impossible d'accéder au stockage de ton appareil. En navigation privée, ou si le stockage est bloqué, rien ne peut être enregistré.",
  stockage_plein: "Le stockage de ton appareil est plein : rien n'a été enregistré. Libère de l'espace puis réessaie.",
  donnees_remplacees:
    'Tes données ont été effacées ou remplacées dans une autre fenêtre. Cette séance n’est pas enregistrée.',
  inconnue: "Une erreur de stockage est survenue : l'opération n'a pas abouti.",
};

/** Seule erreur levée par les dépôts. `message` peut être affiché tel quel. */
export class ErreurDepot extends Error {
  readonly code: CodeErreurDepot;

  constructor(code: CodeErreurDepot, cause?: unknown) {
    super(MESSAGES[code], { cause });
    this.name = 'ErreurDepot';
    this.code = code;
  }
}

const NOMS_INDISPONIBLE = new Set([
  'MissingAPIError',
  'OpenFailedError',
  'DatabaseClosedError',
  'InvalidStateError',
  'SecurityError',
  'VersionError',
]);

/** Dexie enveloppe l'erreur du navigateur dans `inner` : on remonte la chaîne. */
function nomsDe(erreur: unknown): string[] {
  const noms: string[] = [];
  let courante = erreur;
  while (typeof courante === 'object' && courante !== null && noms.length < 5) {
    // Une écriture groupée range la cause dans `failures`.
    const { name, inner, failures } = courante as { name?: unknown; inner?: unknown; failures?: unknown[] };
    if (typeof name === 'string') noms.push(name);
    courante = inner ?? failures?.[0];
  }
  return noms;
}

export function traduireErreur(erreur: unknown): ErreurDepot {
  if (erreur instanceof ErreurDepot) return erreur;
  const noms = nomsDe(erreur);
  // Le stockage plein d'abord : il peut être la cause d'un échec d'ouverture.
  if (noms.includes('QuotaExceededError')) return new ErreurDepot('stockage_plein', erreur);
  if (noms.some((nom) => NOMS_INDISPONIBLE.has(nom))) return new ErreurDepot('indisponible', erreur);
  return new ErreurDepot('inconnue', erreur);
}
