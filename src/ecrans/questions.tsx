/** Les réponses proposées : les mêmes au premier lancement et dans les réglages. */
import type { Materiel, ZoneSensible } from '../contrats';
import { PICTO_BOUGER, PICTO_CARDIO, PICTO_MOBILITE, PICTO_RENFORCEMENT, Vignette } from '../ui';
import { ZONES } from './textes';

export const OBJECTIFS = [
  { valeur: 'bouger_plus', titre: 'Bouger plus', detail: 'Me remettre en route', dessin: <Vignette animation={PICTO_BOUGER} /> },
  { valeur: 'renforcement', titre: 'Me renforcer', detail: 'Jambes, dos, bras', dessin: <Vignette animation={PICTO_RENFORCEMENT} /> },
  { valeur: 'cardio', titre: 'Gagner du souffle', detail: 'Séances plus rythmées', dessin: <Vignette animation={PICTO_CARDIO} /> },
  { valeur: 'mobilite', titre: 'Gagner en souplesse', detail: 'Mouvements amples et lents', dessin: <Vignette animation={PICTO_MOBILITE} /> },
] as const;

export const NIVEAUX = [
  { valeur: 1, titre: 'Je débute ou je reprends', detail: 'Peu ou pas de sport ces derniers mois' },
  { valeur: 2, titre: 'Je bouge régulièrement', detail: 'Au moins une fois par semaine' },
  { valeur: 3, titre: 'Je suis à l’aise', detail: 'Plusieurs séances par semaine depuis longtemps' },
] as const;

export const MATERIELS: readonly { valeur: Materiel; titre: string }[] = [
  { valeur: 'tapis', titre: 'Un tapis' },
  { valeur: 'chaise', titre: 'Une chaise stable' },
  { valeur: 'mur', titre: 'Un mur dégagé' },
  { valeur: 'elastique', titre: 'Un élastique' },
  { valeur: 'halteres', titre: 'Des haltères' },
];

export const OPTIONS_ZONES = (Object.entries(ZONES) as [ZoneSensible, string][]).map(([valeur, titre]) => ({ valeur, titre }));

/** SANTE_SECURITE.md, section 1. Les réponses ne sont ni demandées une à une ni conservées. */
export const PHRASES = [
  'Un professionnel de santé m’a déconseillé l’effort, ou signalé un problème cardiaque.',
  'J’ai des douleurs à la poitrine, des vertiges ou des pertes de connaissance.',
  'Je suis enceinte, ou j’ai accouché ou été opéré(e) récemment.',
  'J’ai une maladie ou une blessure qu’un effort pourrait aggraver.',
];

export const DUREES = ([10, 15, 20, 30] as const).map((n) => ({ valeur: n, titre: String(n), detail: 'minutes' }));
export const RYTHMES = ([2, 3, 4, 5] as const).map((n) => ({ valeur: n, titre: String(n), detail: 'séances' }));
