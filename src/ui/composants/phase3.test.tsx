import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { SQUAT } from '../demo/animations';
import {
  DialogueEffacer, FicheExercice, Filtres, GraphiqueSemaines, ImportFichier, Interrupteur, PropositionNiveau, RepriseSeance,
  SemaineEnCours, TuileExercice, type EtatImport, type GroupeFiltre,
} from '../index';

const rien = () => undefined;

/* ───── P5 ───── */

function FiltresVivants({ onToutRetirer = rien }: { onToutRetirer?: () => void }) {
  const [valeurs, setValeurs] = useState<readonly string[]>(['jambes']);
  const groupes: GroupeFiltre[] = [
    { id: 'corps', titre: 'Je veux travailler', options: [{ valeur: 'jambes', titre: 'Jambes' }, { valeur: 'souffle', titre: 'Souffle' }], valeurs },
  ];
  return <Filtres groupes={groupes} resultats={valeurs.length * 3} onChanger={(_, v) => setValeurs(v)} onToutRetirer={onToutRetirer} />;
}

it('Filtres : un filtre actif se retire d’un geste, et le nombre est annoncé', async () => {
  render(<FiltresVivants />);
  expect(screen.getByRole('status')).toHaveTextContent('3 exercices');
  await userEvent.click(screen.getByRole('button', { name: 'Retirer le filtre Jambes' }));
  expect(screen.queryByRole('button', { name: /Retirer le filtre/ })).toBeNull();
  expect(screen.getByRole('status')).toHaveTextContent('0 exercice');
});

it('Filtres : la fenêtre se pilote de l’extérieur', async () => {
  const [onOuvrir, onFermer] = [vi.fn(), vi.fn()];
  const filtres = (ouvert: boolean) => (
    <Filtres groupes={[]} resultats={3} onChanger={rien} onToutRetirer={rien} ouvert={ouvert} onOuvrir={onOuvrir} onFermer={onFermer} />
  );
  const { rerender } = render(filtres(false));
  await userEvent.click(screen.getByRole('button', { name: 'Filtrer' }));
  expect(onOuvrir).toHaveBeenCalledOnce();
  expect(screen.queryByRole('dialog')).toBeNull();
  rerender(filtres(true));
  await userEvent.click(screen.getByRole('button', { name: /^Voir 3/ }));
  expect(onFermer).toHaveBeenCalledOnce();
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  rerender(filtres(false));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('Filtres : se choisissent au clavier dans la fenêtre, qui annonce le résultat', async () => {
  render(<FiltresVivants />);
  screen.getByRole('button', { name: 'Filtrer' }).focus();
  await userEvent.keyboard('{Enter}');
  const fenetre = within(screen.getByRole('dialog', { name: 'Filtrer' }));
  fenetre.getByRole('checkbox', { name: 'Souffle' }).focus();
  await userEvent.keyboard(' ');
  expect(fenetre.getByRole('checkbox', { name: 'Souffle' })).toBeChecked();
  await userEvent.click(fenetre.getByRole('button', { name: /Voir 6.exercices/ }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('TuileExercice : la tuile entière est un bouton, nommée par l’exercice et son niveau', async () => {
  const onOuvrir = vi.fn();
  render(<ul><TuileExercice nom="Demi-squat" detail="Débutant" animation={SQUAT} onOuvrir={onOuvrir} /></ul>);
  await userEvent.click(screen.getByRole('button', { name: 'Demi-squat Débutant' }));
  expect(onOuvrir).toHaveBeenCalledOnce();
});

const fiche = { nom: 'Demi-squat', animation: SQUAT, reperes: [], consignes: ['Descends.', 'Remonte.'], respiration: 'Souffle.', erreurs: [], onRetour: rien };

it('FicheExercice : la démonstration s’arrête et repart', async () => {
  render(<FicheExercice {...fiche} />);
  await userEvent.click(screen.getByRole('button', { name: 'Arrêter la démonstration' }));
  expect(screen.getByRole('button', { name: 'Relancer la démonstration' })).toBeInTheDocument();
  expect(screen.getByRole('heading', { level: 1, name: 'Demi-squat' })).toBeInTheDocument();
});

it('FicheExercice : pas de titre vide quand il n’y a ni erreur ni autre version', () => {
  const { rerender } = render(<FicheExercice {...fiche} />);
  expect(screen.queryByRole('heading', { name: 'À éviter' })).toBeNull();
  expect(screen.queryByRole('heading', { name: 'Autres versions' })).toBeNull();
  rerender(<FicheExercice {...fiche} erreurs={['Décoller les talons.']} plusFacile={{ nom: 'Assis debout', animation: SQUAT, onOuvrir: rien }} />);
  expect(screen.getByRole('heading', { name: 'À éviter' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Assis debout.*Plus facile/ })).toBeInTheDocument();
});

/* ───── P6 ───── */

const NEGATIF = /manqu|échec|raté|perdu|pas atteint|insuffisant|seulement|dommage|retard/i;

it.each([[0, 0], [1, 14], [2, 30], [3, 45], [5, 70], [0, 6]])('SemaineEnCours : %i séance(s), jamais de reproche', (seances, minutesActives) => {
  const { container } = render(<SemaineEnCours semaine={{ seances, objectif: 3, minutesActives }} />);
  expect(container.textContent).not.toMatch(NEGATIF);
  if (seances === 0) expect(container.textContent).toContain('3\u00a0séances prévues');
  else expect(container.textContent).toContain(String(seances));
  expect(container.querySelectorAll('[data-etat="fait"]')).toHaveLength(seances);
});

const LUNDIS = ['2026-10-12', '2026-10-19', '2026-10-26', '2026-11-02', '2026-11-09', '2026-11-16', '2026-11-23', '2026-11-30', '2026-12-07', '2026-12-14', '2026-12-21', '2026-12-28'];
const semaines = (nombres: readonly number[]) => LUNDIS.map((lundi, i) => ({ lundi, seances: nombres[i]!, minutesActives: nombres[i]! * 15 }));

it('GraphiqueSemaines : un bloc par séance, et tout est dit en texte', () => {
  const { container } = render(<GraphiqueSemaines parSemaine={semaines([1, 2, 0, 0, 3, 3, 0, 2, 3, 4, 3, 2])} />);
  const dessin = container.querySelector('figure > [aria-hidden]')!;
  expect([...dessin.querySelectorAll('div > div > div')].map((c) => c.querySelectorAll('i').length)).toEqual([1, 2, 0, 0, 3, 3, 0, 2, 3, 4, 3, 2]);
  expect(container.querySelector('figcaption')).toHaveTextContent('23 séances et 5 h 45 en mouvement.');
  const lignes = [...container.querySelectorAll('tbody tr')].map((l) => l.textContent);
  expect(lignes).toHaveLength(12);
  expect(lignes[0]).toMatch(/28 déc\. en cours\s*2\s*30/);
  // Semaine sans séance : un repos, pas un zéro.
  expect(lignes[5]).toBe('23 nov.Repos');
  expect(container.textContent).not.toMatch(NEGATIF);
});

it('GraphiqueSemaines : supporte douze semaines vides', () => {
  const { container } = render(<GraphiqueSemaines parSemaine={semaines(Array(12).fill(0))} />);
  expect(container.textContent).not.toMatch(/NaN|undefined/);
});

/* ───── Niveau, reprise ───── */

it.each([[1, 2], [2, 1]] as const)('PropositionNiveau : de %i à %i, demande et permet de refuser', async (actuel, propose) => {
  const [onAccepter, onRefuser] = [vi.fn(), vi.fn()];
  const { container } = render(<PropositionNiveau actuel={actuel} propose={propose} onAccepter={onAccepter} onRefuser={onRefuser} />);
  expect(container.textContent).not.toMatch(NEGATIF);
  await userEvent.click(screen.getByRole('button', { name: /^Rester/ }));
  expect(onRefuser).toHaveBeenCalledOnce();
  expect(onAccepter).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: /^Passer/ }));
  expect(onAccepter).toHaveBeenCalledOnce();
});

it('RepriseSeance : dit ce qui reste et laisse repartir de zéro', async () => {
  const onNouvelle = vi.fn();
  render(
    <RepriseSeance exercice={{ nom: 'Pont fessier', animation: SQUAT }} minutesRestantes={1} progression={{ faits: 5, total: 12 }} onReprendre={rien} onNouvelle={onNouvelle} />,
  );
  expect(screen.getByText('minute restante')).toBeInTheDocument();
  expect(screen.getByText('5 exercices faits sur 12')).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Commencer une autre séance' }));
  expect(onNouvelle).toHaveBeenCalledOnce();
});

it('RepriseSeance : accorde « 1 exercice fait »', () => {
  render(
    <RepriseSeance exercice={{ nom: 'Pont fessier', animation: SQUAT }} minutesRestantes={9} progression={{ faits: 1, total: 12 }} onReprendre={rien} onNouvelle={rien} />,
  );
  expect(screen.getByText('1 exercice fait sur 12')).toBeInTheDocument();
});

/* ───── P7 ───── */

it('Interrupteur : bascule à la barre d’espace, sauf s’il est indisponible', async () => {
  const onChanger = vi.fn();
  const { rerender } = render(<ul><Interrupteur titre="Voix" detail="Annonce les exercices" actif={false} onChanger={onChanger} /></ul>);
  const voix = screen.getByRole('switch', { name: 'Voix' });
  expect(voix).not.toBeChecked();
  expect(voix).toHaveAccessibleDescription('Annonce les exercices');
  voix.focus();
  await userEvent.keyboard(' ');
  expect(onChanger).toHaveBeenCalledExactlyOnceWith(true);
  rerender(<ul><Interrupteur titre="Voix" actif={false} indisponible onChanger={onChanger} /></ul>);
  await userEvent.click(screen.getByRole('switch', { name: 'Voix' }));
  expect(onChanger).toHaveBeenCalledOnce();
});

const importer = (etat: EtatImport, actions: Partial<Parameters<typeof ImportFichier>[0]> = {}) => (
  <ImportFichier etat={etat} seancesActuelles={24} onFichier={rien} onConfirmer={rien} onAnnuler={rien} {...actions} />
);

it('ImportFichier : transmet le fichier choisi, deux fois de suite s’il le faut', async () => {
  const onFichier = vi.fn();
  const { container } = render(importer({ type: 'pret' }, { onFichier }));
  const champ = container.querySelector('input')!;
  const fichier = new File(['{}'], 'copie.json', { type: 'application/json' });
  await userEvent.upload(champ, fichier);
  await userEvent.upload(champ, fichier);
  expect(onFichier).toHaveBeenCalledTimes(2);
});

it('ImportFichier : demande avant de remplacer, puis dit ce qui s’est passé', async () => {
  const [onConfirmer, onAnnuler] = [vi.fn(), vi.fn()];
  const { rerender } = render(importer({ type: 'confirmer', fichier: 'copie.json' }, { onConfirmer, onAnnuler }));
  expect(screen.getByRole('dialog')).toHaveTextContent(/copie\.json remplacera ton profil, tes réglages et tes 24 séances/);
  await userEvent.click(screen.getByRole('button', { name: 'Garder mes données' }));
  expect(onAnnuler).toHaveBeenCalledOnce();
  expect(onConfirmer).not.toHaveBeenCalled();
  rerender(importer({ type: 'erreur', raison: 'Fichier abîmé. Rien n’a été modifié.' }));
  expect(screen.getByRole('alert')).toHaveTextContent('Fichier abîmé.');
  rerender(importer({ type: 'importe', seances: 26 }));
  expect(screen.getByRole('status')).toHaveTextContent('26 séances');
});

it('DialogueEffacer : n’efface qu’une fois la case cochée, et l’oublie en se fermant', async () => {
  const onEffacer = vi.fn();
  const fenetre = (ouvert: boolean) => <DialogueEffacer ouvert={ouvert} seances={24} onAnnuler={rien} onExporter={rien} onEffacer={onEffacer} />;
  const { rerender } = render(fenetre(true));
  expect(screen.getByRole('button', { name: 'Tout effacer' })).toBeDisabled();
  await userEvent.click(screen.getByRole('checkbox'));
  await userEvent.click(screen.getByRole('button', { name: 'Tout effacer' }));
  expect(onEffacer).toHaveBeenCalledOnce();
  rerender(fenetre(false));
  rerender(fenetre(true));
  expect(screen.getByRole('button', { name: 'Tout effacer' })).toBeDisabled();
});

it('DialogueEffacer : une copie ratée ne parle pas d’effacement', () => {
  const fenetre = (titreErreur?: string) => (
    <DialogueEffacer ouvert seances={2} erreur="Stockage plein." {...(titreErreur && { titreErreur })} onAnnuler={rien} onExporter={rien} onEffacer={rien} />
  );
  const { rerender } = render(fenetre());
  expect(screen.getByText('Rien n’a été effacé')).toBeInTheDocument();
  rerender(fenetre('Copie pas enregistrée'));
  expect(screen.getByText('Copie pas enregistrée')).toBeInTheDocument();
  expect(screen.queryByText('Rien n’a été effacé')).toBeNull();
});
