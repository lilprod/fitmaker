import { z } from 'zod';
import type { Preferences } from '../contrats';

const DEFAUT: Preferences = {
  theme: 'gymnase',
  apparence: 'systeme',
  sons: true,
  voix: true,
  vibrations: true,
};

/** Chaque champ absent ou inconnu reprend seul sa valeur par défaut ; le reste est écarté. */
const schema = z.object({
  theme: z.enum(['gymnase', 'elan']).catch(DEFAUT.theme),
  apparence: z.enum(['systeme', 'clair', 'sombre']).catch(DEFAUT.apparence),
  sons: z.boolean().catch(DEFAUT.sons),
  voix: z.boolean().catch(DEFAUT.voix),
  vibrations: z.boolean().catch(DEFAUT.vibrations),
});

/** Rend toujours des préférences complètes et neuves, quoi qu'on lui donne. */
export function preferencesCompletes(valeur: unknown): Preferences {
  const lu = schema.safeParse(valeur);
  return lu.success ? lu.data : { ...DEFAUT };
}
