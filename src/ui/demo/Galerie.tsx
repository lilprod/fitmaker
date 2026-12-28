import { useEffect, useState, type ReactNode } from 'react';
import type { Decor, Preferences } from '../../contrats';
import { CATALOGUE } from '../../contenu';
import { EXERCICES_FACTICES } from '../../exemples';
import {
  appliquerTheme, Bouton, BoutonIcone, Chargement, Choix, ChoixTheme, Dialogue, Icone, LigneExercice, ListeExercices, Message,
  Onglets, PosesCles, Segments, Semaine, Silhouette, Sol, Vignette, type NomIcone,
} from '../index';
import { classes } from '../composants/classes';
import { CERCLES, CHAT, OBJETS } from './animations';
import { dose } from './donnees';
import styles from './Galerie.module.css';
import { MAQUETTES } from './maquettes';

const AMBIANCES = ['page', 'carte', 'terrain', 'effort', 'repos', 'pause'] as const;
const ICONES: readonly NomIcone[] = [
  'lecture', 'pause', 'passer', 'valide', 'fermer', 'retour', 'son', 'muet', 'alerte', 'info', 'plusFacile', 'horsLigne',
  'aujourdhui', 'exercices', 'suivi', 'reglages',
];
/** Le catalogue n'a encore ni chaise ni mur : exercices factices, avec un décor. */
const DECORS: Record<string, Decor> = {
  'factice-squat-chaise': { type: 'chaise', x: 33, hauteur: 75, dossier: 'gauche' },
  'factice-pompe-mur': { type: 'mur', x: 78, cote: 'droite' },
  'factice-etirement-mollet': { type: 'mur', x: 79, cote: 'droite' },
};
const AVEC_DECOR = EXERCICES_FACTICES.flatMap((e) => {
  const decor = DECORS[e.id];
  return decor ? [{ ...e, animation: { ...e.animation, decor } }] : [];
});
const Cas = ({ titre, children }: { titre: string; children: ReactNode }) => (
  <div>
    <h3>{titre}</h3>
    <div className={styles.pile}>{children}</div>
  </div>
);

export function Galerie() {
  const [prefs, setPrefs] = useState<Pick<Preferences, 'theme' | 'apparence'>>({
    theme: document.documentElement.dataset.theme === 'elan' ? 'elan' : 'gymnase',
    apparence: (document.documentElement.dataset.apparence as Preferences['apparence'] | undefined) ?? 'systeme',
  });
  const [unique, setUnique] = useState<string | null>('b');
  const [multiple, setMultiple] = useState<readonly string[]>(['a']);
  const [fenetre, setFenetre] = useState(false);
  const [enPause, setEnPause] = useState(false);
  useEffect(() => appliquerTheme(prefs), [prefs]);

  return (
    <main className={styles.galerie}>
      <h1>FitMaker</h1>
      <div className={styles.reglages}>
        <Choix
          legende="Thème"
          disposition="grille"
          options={[{ valeur: 'gymnase', titre: 'Gymnase' }, { valeur: 'elan', titre: 'Élan' }]}
          valeur={prefs.theme}
          onChoisir={(theme) => setPrefs({ ...prefs, theme })}
        />
        <Choix
          legende="Apparence"
          disposition="grille"
          options={[{ valeur: 'systeme', titre: 'Appareil' }, { valeur: 'clair', titre: 'Claire' }, { valeur: 'sombre', titre: 'Sombre' }]}
          valeur={prefs.apparence}
          onChoisir={(apparence) => setPrefs({ ...prefs, apparence })}
        />
      </div>

      <h2>Composants</h2>
      <div className={styles.composants}>
        <Cas titre="Bouton">
          <Bouton icone="lecture">Principal</Bouton>
          <Bouton variante="secondaire">Secondaire</Bouton>
          <Bouton variante="lien">Lien</Bouton>
          <Bouton occupe>Enregistrement</Bouton>
          <Bouton disabled>Inactif</Bouton>
          <Bouton variante="secondaire" disabled>Inactif</Bouton>
          <Bouton variante="lien" disabled>Lien inactif</Bouton>
          <Bouton icone="lecture">Un libellé très long qui passe forcément à la ligne sur un téléphone</Bouton>
        </Cas>
        <Cas titre="Choix, une réponse">
          <Choix
            legende="Exemple"
            options={[
              { valeur: 'a', titre: 'Sans détail' },
              { valeur: 'b', titre: 'Avec détail', detail: 'Une précision courte' },
              { valeur: 'c', titre: 'Avec dessin', detail: 'Et une précision', dessin: <Vignette animation={CERCLES} /> },
            ]}
            valeur={unique}
            onChoisir={setUnique}
          />
        </Cas>
        <Cas titre="Choix, plusieurs réponses">
          <Choix
            multiple
            legende="Exemple multiple"
            disposition="grille"
            options={[{ valeur: 'a', titre: 'Tapis' }, { valeur: 'b', titre: 'Chaise' }, { valeur: 'c', titre: 'Élastique' }]}
            valeurs={multiple}
            onChanger={setMultiple}
          />
          <Choix
            legende="Exemple chiffres"
            disposition="chiffres"
            options={[{ valeur: 'a', titre: '10', detail: 'minutes' }, { valeur: 'b', titre: '15', detail: 'minutes' }]}
            valeur={unique}
            onChoisir={setUnique}
          />
        </Cas>
        <Cas titre="Choix du thème">
          <ChoixTheme valeur={prefs.theme} onChoisir={(theme) => setPrefs({ ...prefs, theme })} />
        </Cas>
        <Cas titre="Message">
          <Message>Une information simple.</Message>
          <Message ton="succes" titre="Enregistré" />
          <Message ton="horsLigne">Tu es hors ligne. Ta séance fonctionne quand même.</Message>
          <Message ton="attention" titre="Import impossible" actions={<Bouton variante="secondaire">Choisir un autre fichier</Bouton>}>
            Ce fichier ne vient pas de FitMaker. Rien n’a été modifié.
          </Message>
        </Cas>
        <Cas titre="Chargement">
          <Chargement />
        </Cas>
        <Cas titre="Sol, Segments, Semaine">
          <Sol />
          <Sol epais part={0.4} />
          <Segments faits={2} total={8} enCours />
          <Segments faits={9} total={20} enCours />
          <Semaine seances={0} objectif={3} />
          <Semaine seances={2} objectif={3} />
          <Semaine seances={4} objectif={3} />
        </Cas>
        <Cas titre="Liste d’exercices">
          <ListeExercices titre="Lignes simples, puis touchables">
            <LigneExercice nom="Demi-squat" dose="3 × 40 s" animation={CATALOGUE[4]!.animation} />
            <LigneExercice
              nom="Relevé de bassin sur une jambe, l’autre tendue"
              dose="2 × 10 fois par côté"
              animation={CATALOGUE[7]!.animation}
              onOuvrir={() => undefined}
            />
          </ListeExercices>
        </Cas>
        <Cas titre="Dialogue, bouton carré, onglets">
          <Bouton variante="secondaire" onClick={() => setFenetre(true)}>
            Ouvrir une fenêtre
          </Bouton>
          <Dialogue ouvert={fenetre} titre="Tout effacer ?" onFermer={() => setFenetre(false)}>
            <p>Ton profil et tes séances seront supprimés de cet appareil.</p>
            <Bouton onClick={() => setFenetre(false)}>Garder mes données</Bouton>
            <Bouton variante="secondaire" onClick={() => setFenetre(false)}>
              Tout effacer
            </Bouton>
          </Dialogue>
          <BoutonIcone icone="son" libelle="Sons et voix" aria-pressed />
          <BoutonIcone icone="retour" libelle="Retour" disabled />
          <Onglets
            actif="a"
            onNaviguer={(_, e) => e.preventDefault()}
            onglets={[
              { id: 'a', libelle: 'Aujourd’hui', icone: 'aujourdhui', href: '#a' },
              { id: 'b', libelle: 'Exercices', icone: 'exercices', href: '#b' },
              { id: 'c', libelle: 'Suivi', icone: 'suivi', href: '#c' },
              { id: 'd', libelle: 'Réglages', icone: 'reglages', href: '#d' },
            ]}
          />
        </Cas>
        <Cas titre="Icones">
          <div className={styles.icones}>
            {ICONES.map((n) => (
              <span key={n}>
                <Icone nom={n} /> {n}
              </span>
            ))}
          </div>
        </Cas>
      </div>

      <h2>Ambiances</h2>
      <div className={styles.composants}>
        {AMBIANCES.map((a) => (
          <div key={a} className={styles.ambiance} data-ambiance={a}>
            <h3>{a}</h3>
            <div className={styles.boite}>
              <Silhouette animation={CATALOGUE[5]!.animation} libelle={CATALOGUE[5]!.nom} enPause={a === 'pause' || enPause} />
            </div>
            <Sol part={0.6} />
            <Bouton>Action</Bouton>
            <Bouton variante="secondaire">Autre action</Bouton>
          </div>
        ))}
      </div>

      <h2 id="catalogue">Catalogue : silhouette et poses clés</h2>
      <Bouton variante="secondaire" onClick={() => setEnPause(!enPause)}>
        {enPause ? 'Animer' : 'Tout mettre en pause'}
      </Bouton>
      <div className={styles.exercices} data-planche>
        {[
          ...CATALOGUE,
          ...AVEC_DECOR,
          ...OBJETS.map((o) => ({ ...EXERCICES_FACTICES[0]!, id: o.nom, ...o })),
          { ...EXERCICES_FACTICES[0]!, id: 'dos', nom: 'Dos rond, dos creux (démo)', animation: CHAT },
          { ...EXERCICES_FACTICES[1]!, id: 'quatre', nom: 'Quatre poses (démo)', animation: CERCLES },
        ].map((e) => (
          <div key={e.id} className={styles.planche} data-ambiance="carte">
            <p>{dose(e)}</p>
            <div className={styles.paire}>
              <div className={styles.boite}>
                <Silhouette animation={e.animation} libelle={e.nom} enPause={enPause} />
              </div>
              <div className={styles.boite}>
                <PosesCles animation={e.animation} nom={e.nom} cote={e.unilateral ? 'gauche' : null} />
              </div>
            </div>
            <Sol />
          </div>
        ))}
      </div>

      <h2>Séance, téléphone couché à 2 mètres</h2>
      <div className={classes(styles.ecrans, styles.couches)}>
        {MAQUETTES.filter((x) => x.couchee).map((x) => (
          <Cas key={x.id} titre={x.titre}>
            <iframe
              key={`${prefs.theme}-${prefs.apparence}`}
              title={`${x.titre}, couché`}
              loading="lazy"
              src={`?ecran=${x.id}&theme=${prefs.theme}&apparence=${prefs.apparence}`}
            />
          </Cas>
        ))}
      </div>

      <h2>Maquettes P1 à P4</h2>
      <div className={styles.ecrans}>
        {MAQUETTES.map((x) => (
          <Cas key={x.id} titre={x.titre}>
            <iframe
              key={`${prefs.theme}-${prefs.apparence}`}
              title={x.titre}
              loading="lazy"
              src={`?ecran=${x.id}&theme=${prefs.theme}&apparence=${prefs.apparence}`}
            />
          </Cas>
        ))}
      </div>
    </main>
  );
}
