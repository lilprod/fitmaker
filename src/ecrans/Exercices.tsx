/** P5 : la bibliothèque. Les filtres sont dans l'adresse : ils survivent au passage par une fiche. */
import { useLayoutEffect, useRef } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import type { Exercice, Mouvement } from '../contrats';
import { CATALOGUE } from '../contenu';
import {
  Bouton, Ecran, EtatVide, Filtres, GrilleExercices, NOMS_NIVEAUX, PICTO_MOBILITE, Section, TuileExercice,
  type GroupeFiltre,
} from '../ui';
import { Barre } from './Barre';
import { useRetour } from './navigation';
import { nomsMateriel } from './textes';

const CORPS: readonly { valeur: string; titre: string; mouvements: readonly Mouvement[] }[] = [
  { valeur: 'jambes', titre: 'Jambes', mouvements: ['squat', 'fente', 'charniere_hanche'] },
  { valeur: 'haut', titre: 'Haut du corps', mouvements: ['pousser', 'tirer'] },
  { valeur: 'centre', titre: 'Ventre et dos', mouvements: ['gainage'] },
  { valeur: 'souffle', titre: 'Souffle', mouvements: ['cardio'] },
  { valeur: 'souplesse', titre: 'Souplesse', mouvements: ['mobilite', 'etirement'] },
];

const GROUPES: readonly Omit<GroupeFiltre, 'valeurs'>[] = [
  { id: 'corps', titre: 'Je veux travailler', options: CORPS },
  { id: 'niveau', titre: 'Niveau', options: ([1, 2, 3] as const).map((n) => ({ valeur: String(n), titre: NOMS_NIVEAUX[n] })) },
  {
    id: 'materiel',
    titre: 'Avec',
    options: [
      { valeur: 'sans', titre: 'Sans matériel' },
      { valeur: 'tapis', titre: 'Tapis' },
      { valeur: 'chaise', titre: 'Chaise' },
      { valeur: 'mur', titre: 'Mur' },
      { valeur: 'elastique', titre: 'Élastique' },
      { valeur: 'halteres', titre: 'Haltères' },
    ],
  },
  { id: 'impact', titre: 'Bruit et chocs', options: [{ valeur: 'sans_saut', titre: 'Sans saut' }] },
];

/** Les choix d'un groupe s'additionnent ; d'un groupe à l'autre ils se cumulent. */
function garder(e: Exercice, choisis: (id: string) => readonly string[]) {
  const [corps, niveau, materiel, impact] = ['corps', 'niveau', 'materiel', 'impact'].map(choisis) as [
    readonly string[], readonly string[], readonly string[], readonly string[],
  ];
  return (
    (!corps.length || CORPS.some((c) => corps.includes(c.valeur) && c.mouvements.includes(e.mouvement))) &&
    (!niveau.length || niveau.includes(String(e.niveau))) &&
    (!materiel.length ||
      (e.materiel.length === 0 ? materiel.includes('sans') : e.materiel.some((m) => materiel.includes(m)))) &&
    (!impact.length || e.impact === 'sans_saut')
  );
}

/** Où l'on en était dans la liste, pour y revenir au retour d'une fiche. */
let position: { filtres: string; defilement: number } | null = null;
const retenirPosition = (p: typeof position) => {
  position = p;
};

/** Le bloc qui défile : la page sur téléphone, la seconde colonne sur grand écran. */
function defilant(element: HTMLElement | null): HTMLElement | null {
  let courant = element?.parentElement ?? null;
  while (courant && !/auto|scroll/.test(getComputedStyle(courant).overflowY)) courant = courant.parentElement;
  return courant;
}

export function Exercices() {
  const naviguer = useNavigate();
  const [parametres, setParametres] = useSearchParams();
  const repere = useRef<HTMLDivElement>(null);
  const filtres = parametres.toString();
  const retour = useRetour();
  // La fenêtre a son entrée d'historique : le bouton retour la ferme.
  const ouvert = parametres.has('filtrer');
  // Choix faits dans la fenêtre : l'entrée d'avant ne les connaît pas, on les y reporte à la fermeture.
  const choixFaits = useRef<string | null>(null);
  useLayoutEffect(() => {
    if (ouvert) {
      const sans = new URLSearchParams(filtres);
      sans.delete('filtrer');
      choixFaits.current = sans.toString();
    } else if (choixFaits.current !== null) {
      const voulus = choixFaits.current;
      choixFaits.current = null;
      if (voulus !== filtres) setParametres(new URLSearchParams(voulus), { replace: true });
    }
  }, [ouvert, filtres, setParametres]);
  const ouvrirFiltres = () =>
    setParametres((p) => {
      p.set('filtrer', '');
      return p;
    });

  useLayoutEffect(() => {
    const zone = defilant(repere.current);
    if (zone && position?.filtres === filtres) zone.scrollTop = position.defilement;
    retenirPosition(null);
    // Au premier affichage seulement : changer un filtre ne déplace rien.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const choisis = (id: string) => {
    const connus = GROUPES.find((g) => g.id === id)!.options.map((o) => o.valeur);
    return (parametres.get(id)?.split(',') ?? []).filter((v) => connus.includes(v));
  };
  const trouves = CATALOGUE.filter((e) => garder(e, choisis));
  const changer = (id: string, valeurs: readonly string[]) =>
    setParametres(
      (p) => {
        if (valeurs.length) p.set(id, valeurs.join(','));
        else p.delete(id);
        return p;
      },
      { replace: true },
    );
  const vider = () => setParametres({}, { replace: true });
  const ouvrir = (id: string) => {
    retenirPosition({ filtres, defilement: defilant(repere.current)?.scrollTop ?? 0 });
    void naviguer(`/exercices/${id}`);
  };

  return (
    <Ecran colonnes="panneau" onglets={<Barre actif="exercices" />}>
      <Section>
        <h1>Exercices</h1>
        <Filtres
          groupes={GROUPES.map((g) => ({ ...g, valeurs: choisis(g.id) }))}
          resultats={trouves.length}
          onChanger={changer}
          onToutRetirer={vider}
          ouvert={ouvert}
          onOuvrir={ouvrirFiltres}
          onFermer={() => retour('/exercices')}
        />
      </Section>
      <Section>
        <div ref={repere}>
          {trouves.length === 0 && (
            <EtatVide
              animation={PICTO_MOBILITE}
              titre="Aucun exercice avec tous ces filtres"
              action={
                <Bouton variante="secondaire" onClick={vider}>
                  Retirer les filtres
                </Bouton>
              }
            >
              Retires-en un pour élargir la recherche.
            </EtatVide>
          )}
          {CORPS.map((c) => {
            const siens = trouves.filter((e) => c.mouvements.includes(e.mouvement));
            return (
              siens.length > 0 && (
                <GrilleExercices key={c.valeur} titre={c.titre}>
                  {siens.map((e) => (
                    <TuileExercice
                      key={e.id}
                      nom={e.nom}
                      detail={[
                        NOMS_NIVEAUX[e.niveau],
                        ...(e.materiel.length ? [nomsMateriel(e.materiel).toLocaleLowerCase('fr')] : []),
                      ].join(', ')}
                      animation={e.animation}
                      onOuvrir={() => ouvrir(e.id)}
                    />
                  ))}
                </GrilleExercices>
              )
            );
          })}
        </div>
      </Section>
    </Ecran>
  );
}
