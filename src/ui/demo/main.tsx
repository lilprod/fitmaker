import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Preferences } from '../../contrats';
import { appliquerTheme } from '../index';
import { Galerie } from './Galerie';
import { MAQUETTES } from './maquettes';

/* ?ecran=p3-repos&theme=elan&apparence=sombre&zoom=200 : une maquette seule, en plein écran. */
const params = new URLSearchParams(location.search);
appliquerTheme({
  theme: params.get('theme') === 'elan' ? 'elan' : 'gymnase',
  apparence: (params.get('apparence') as Preferences['apparence'] | null) ?? 'systeme',
});
const zoom = params.get('zoom');
if (zoom) document.documentElement.style.fontSize = `${zoom}%`;

const maquette = MAQUETTES.find((m) => m.id === params.get('ecran'));
createRoot(document.getElementById('racine')!).render(
  <StrictMode>{maquette ? <maquette.Ecran /> : <Galerie />}</StrictMode>,
);
