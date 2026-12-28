import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Preferences } from '../../contrats';
import { appliquerTheme } from '../../ui';
import { Demo } from './Demo';

const params = new URLSearchParams(location.search);
appliquerTheme({
  theme: params.get('theme') === 'elan' ? 'elan' : 'gymnase',
  apparence: (params.get('apparence') as Preferences['apparence'] | null) ?? 'systeme',
});

createRoot(document.getElementById('racine')!).render(
  <StrictMode>
    <Demo graine={Number(params.get('graine') ?? 1)} />
  </StrictMode>,
);
