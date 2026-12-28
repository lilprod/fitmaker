import { Choix, ChoixTheme, Ecran, Message, Section } from '../ui';
import { useApplication } from './application';
import { Barre } from './Barre';

/** P7, réduit en phase 2 au thème et à l'apparence. */
export function Reglages() {
  const { preferences, changerPreferences, erreurPreferences } = useApplication();
  return (
    <Ecran onglets={<Barre actif="reglages" />}>
      <Section>
        <h1>Réglages</h1>
        {erreurPreferences && (
          <Message ton="attention" titre="Réglage pas enregistré" annoncer>
            {erreurPreferences}
          </Message>
        )}
      </Section>
      <Section titre="Thème">
        <ChoixTheme
          valeur={preferences.theme}
          onChoisir={(theme) => changerPreferences({ ...preferences, theme })}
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
          valeur={preferences.apparence}
          onChoisir={(apparence) => changerPreferences({ ...preferences, apparence })}
        />
      </Section>
    </Ecran>
  );
}
