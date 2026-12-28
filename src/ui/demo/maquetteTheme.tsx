import { useState } from 'react';
import type { Theme } from '../../contrats';
import { appliquerTheme, Choix, ChoixTheme, Ecran, Section } from '../index';

export function ReglageTheme() {
  const d = document.documentElement.dataset;
  const [theme, setTheme] = useState<Theme>(d.theme === 'elan' ? 'elan' : 'gymnase');
  const [apparence, setApparence] = useState<'systeme' | 'clair' | 'sombre'>(
    d.apparence === 'clair' || d.apparence === 'sombre' ? d.apparence : 'systeme',
  );
  return (
    <Ecran>
      <Section titre="Thème">
        <ChoixTheme
          valeur={theme}
          onChoisir={(t) => {
            setTheme(t);
            appliquerTheme({ theme: t, apparence });
          }}
        />
      </Section>
      <Section titre="Apparence">
        <Choix
          legende="Apparence"
          disposition="ligne"
          options={[
            { valeur: 'systeme', titre: 'Appareil' },
            { valeur: 'clair', titre: 'Claire' },
            { valeur: 'sombre', titre: 'Sombre' },
          ]}
          valeur={apparence}
          onChoisir={(a) => {
            setApparence(a);
            appliquerTheme({ theme, apparence: a });
          }}
        />
      </Section>
    </Ecran>
  );
}
