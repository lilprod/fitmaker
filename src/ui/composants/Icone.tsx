import styles from './Icone.module.css';

const plein = (d: string) => <path d={d} fill="currentColor" fillRule="evenodd" />;
const trait = (d: string, epaisseur = 3) => (
  <path d={d} fill="none" stroke="currentColor" strokeWidth={epaisseur} strokeLinejoin="round" />
);

const DESSINS = {
  lecture: plein('M6 3l15 9-15 9z'),
  pause: plein('M5 3h5v18H5zM14 3h5v18h-5z'),
  passer: plein('M3 4l12 8-12 8zM17 4h4v16h-4z'),
  valide: trait('M3.5 12.5l6 6L21 6', 4),
  fermer: trait('M5 5l14 14M19 5L5 19'),
  retour: trait('M14.5 4L6.5 12l8 8'),
  suivant: trait('M9.5 4l8 8-8 8'),
  filtrer: trait('M2 5.5h20M6 12h12M10 18.5h4'),
  exporter: trait('M12 2v13M6.5 9.5L12 15l5.5-5.5M3 16v5h18v-5'),
  importer: trait('M12 16V3M6.5 8.5L12 3l5.5 5.5M3 16v5h18v-5'),
  effacer: trait('M3 6h18M9 6V2.5h6V6M5.5 6l1 15.5h11l1-15.5M10 10.5v7M14 10.5v7', 2.6),
  son: (
    <>
      {plein('M2 9h5l6-5v16l-6-5H2z')}
      {trait('M16.5 8.5a5 5 0 010 7M19 5.5a9 9 0 010 13', 2.2)}
    </>
  ),
  muet: (
    <>
      {plein('M2 9h5l6-5v16l-6-5H2z')}
      {trait('M16 9l6 6M22 9l-6 6', 2.2)}
    </>
  ),
  alerte: plein('M12 1.5L23.5 22H.5zM10.7 9v6.4h2.6V9zm0 8v2.6h2.6V17z'),
  info: plein('M12 1a11 11 0 110 22 11 11 0 010-22zM10.6 10v8h2.8v-8zm0-4.5v2.8h2.8V5.5z'),
  plusFacile: plein('M9.5 3h5v9H20l-8 9-8-9h5.5z'),
  horsLigne: (
    <>
      {trait('M2.5 9.5a14 14 0 0119 0M6.3 13.6a8.5 8.5 0 0111.4 0', 2.6)}
      {plein('M12 16.5a2.2 2.2 0 110 4.4 2.2 2.2 0 010-4.4z')}
      {trait('M4 3l16 18', 2.6)}
    </>
  ),
  aujourdhui: plein('M12 2.5L22 11v10.5h-7V15H9v6.5H2V11z'),
  exercices: plein('M2 5h4v4H2zM9 5.5h13v3H9zM2 15h4v4H2zM9 15.5h13v3H9z'),
  suivi: plein('M3 13h4.5v8H3zM9.8 8h4.5v13H9.8zM16.5 3H21v18h-4.5z'),
  reglages: (
    <>
      {trait('M2 6h11M19 6h3M2 18h3M11 18h11', 2.8)}
      <circle cx="16" cy="6" r="3" fill="none" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="8" cy="18" r="3" fill="none" stroke="currentColor" strokeWidth="2.5" />
    </>
  ),
} as const;

export type NomIcone = keyof typeof DESSINS;

/** Toujours décorative : le sens est porté par un texte ou un `aria-label` voisin. */
export function Icone({ nom }: { nom: NomIcone }) {
  return (
    <svg className={styles.icone} viewBox="0 0 24 24" aria-hidden="true">
      {DESSINS[nom]}
    </svg>
  );
}
