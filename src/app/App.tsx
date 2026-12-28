import { useCallback, useMemo, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import type { Depot, Preferences } from '../contrats';
import { ContexteApplication, messageErreur } from '../ecrans/application';
import { Bienvenue } from '../ecrans/Bienvenue';
import { Exercices } from '../ecrans/Exercices';
import { Fiche } from '../ecrans/Fiche';
import { Fin } from '../ecrans/Fin';
import { Jour } from '../ecrans/Jour';
import { Reglages } from '../ecrans/Reglages';
import { Seance } from '../ecrans/Seance';
import { Suivi } from '../ecrans/Suivi';
import { appliquerApparence } from './apparence';
import { Rempart } from './Rempart';

export function App({ depot, preferencesInitiales }: { depot: Depot; preferencesInitiales: Preferences }) {
  const [preferences, setPreferences] = useState(preferencesInitiales);
  const [erreurPreferences, setErreur] = useState<string | null>(null);

  const changerPreferences = useCallback(
    (nouvelles: Preferences) => {
      setPreferences(nouvelles);
      appliquerApparence(nouvelles);
      depot.enregistrerPreferences(nouvelles).then(
        () => setErreur(null),
        (e: unknown) => setErreur(messageErreur(e)),
      );
    },
    [depot],
  );
  const application = useMemo(
    () => ({ depot, preferences, changerPreferences, erreurPreferences }),
    [depot, preferences, changerPreferences, erreurPreferences],
  );

  return (
    <ContexteApplication value={application}>
      <Rempart>
        <Routes>
          <Route path="/" element={<Jour />} />
          <Route path="/bienvenue/:etape" element={<Bienvenue />} />
          <Route path="/seance" element={<Seance />} />
          <Route path="/fin/:id" element={<Fin />} />
          <Route path="/exercices" element={<Exercices />} />
          <Route path="/exercices/:id" element={<Fiche />} />
          <Route path="/suivi" element={<Suivi />} />
          <Route path="/reglages" element={<Reglages />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Rempart>
    </ContexteApplication>
  );
}
