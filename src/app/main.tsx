import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import type { Preferences } from '../contrats';
import { creerDepotDexie } from '../donnees';
import { accorderBarre, appliquerApparence, lireApparenceMemorisee } from './apparence';
import { App } from './App';

const racine = document.getElementById('racine');
if (!racine) throw new Error('Élément #racine introuvable');

// Avant tout rendu : le thème mémorisé, sans attendre la base.
const memorisee = lireApparenceMemorisee();
if (memorisee) appliquerApparence(memorisee);
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', accorderBarre);

const depot = creerDepotDexie();

async function lirePreferences(): Promise<Preferences> {
  try {
    return await depot.lirePreferences();
  } catch {
    // La panne de stockage s'affichera sur l'écran qui lit le profil.
    return { theme: 'gymnase', apparence: 'systeme', sons: true, voix: true, vibrations: true, ...memorisee };
  }
}

void lirePreferences().then((preferences) => {
  appliquerApparence(preferences);
  createRoot(racine).render(
    <StrictMode>
      <BrowserRouter>
        <App depot={depot} preferencesInitiales={preferences} />
      </BrowserRouter>
    </StrictMode>,
  );
});
