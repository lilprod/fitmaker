import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, it, vi } from 'vitest';
import { appliquerTheme, Bouton, Ecran, EcranQuestion, CadreSeance, Choix, ChoixTheme, Dialogue, DialogueGene, type ProprietesCadreSeance } from '../index';
import { SQUAT } from '../demo/animations';

const rien = () => undefined;
const seance: ProprietesCadreSeance = {
  etat: 'effort',
  exercice: { nom: 'Demi-squat', animation: SQUAT },
  mesure: { type: 'temps', secondes: 24, part: 0.6 },
  serie: 'Série 1 sur 2',
  progression: { faits: 1, total: 4 },
  sonActif: true,
  onPause: rien, onReprendre: rien, onGene: rien, onPasser: rien, onQuitter: rien, onSon: rien,
};

it('Choix, une réponse : se parcourt et se valide au clavier', async () => {
  const onChoisir = vi.fn();
  render(<Choix legende="Durée" options={[{ valeur: 10, titre: '10' }, { valeur: 15, titre: '15' }]} valeur={15} onChoisir={onChoisir} />);
  expect(screen.getByRole('group', { name: 'Durée' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: '15' })).toHaveAttribute('aria-pressed', 'true');
  await userEvent.tab();
  await userEvent.keyboard('{Enter}');
  expect(onChoisir).toHaveBeenCalledWith(10);
});

it('Choix, plusieurs réponses : la barre d’espace coche et décoche', async () => {
  const onChanger = vi.fn();
  render(<Choix multiple legende="Matériel" options={[{ valeur: 'a', titre: 'Tapis' }, { valeur: 'b', titre: 'Chaise' }]} valeurs={['a']} onChanger={onChanger} />);
  expect(screen.getByRole('checkbox', { name: 'Tapis' })).toBeChecked();
  await userEvent.tab();
  await userEvent.keyboard(' ');
  expect(onChanger).toHaveBeenLastCalledWith([]);
  await userEvent.tab();
  await userEvent.keyboard(' ');
  expect(onChanger).toHaveBeenLastCalledWith(['a', 'b']);
});

it('ChoixTheme nomme les thèmes par leurs couleurs et se choisit au clavier', async () => {
  const onChoisir = vi.fn();
  render(<ChoixTheme valeur="gymnase" onChoisir={onChoisir} />);
  const [gymnase, elan] = screen.getAllByRole('button');
  expect(gymnase).toHaveAttribute('aria-pressed', 'true');
  expect(elan).toHaveAccessibleName(/Élan.*Rose, vert et framboise/);
  elan!.focus();
  await userEvent.keyboard('{Enter}');
  expect(onChoisir).toHaveBeenCalledWith('elan');
});

it('appliquerTheme laisse l’appareil décider quand l’apparence est « systeme »', () => {
  const racine = document.createElement('div');
  appliquerTheme({ theme: 'elan', apparence: 'sombre' }, racine);
  expect(racine.dataset).toMatchObject({ theme: 'elan', apparence: 'sombre' });
  appliquerTheme({ theme: 'gymnase', apparence: 'systeme' }, racine);
  expect(racine.dataset.theme).toBe('gymnase');
  expect(racine.dataset.apparence).toBeUndefined();
});

it('Bouton occupé : ne répond plus, mais garde le focus', async () => {
  const onClick = vi.fn();
  render(<Bouton occupe onClick={onClick}>Enregistrer</Bouton>);
  await userEvent.click(screen.getByRole('button'));
  expect(onClick).not.toHaveBeenCalled();
  expect(screen.getByRole('button')).not.toBeDisabled();
});

it('EcranQuestion : le focus va au titre de la question suivante, pas à l’ouverture', () => {
  const ecran = (rang: number) => (
    <EcranQuestion question={`Question ${rang}`} rang={rang} total={8} pied={<Bouton>Continuer</Bouton>}>
      <p>Réponses</p>
    </EcranQuestion>
  );
  const { rerender } = render(ecran(1));
  expect(document.body).toHaveFocus();
  rerender(ecran(2));
  expect(screen.getByRole('heading', { name: 'Question 2' })).toHaveFocus();
});

it('EcranQuestion `aLire` : les réponses suivent le texte dans le défilement, sans pied fixe', () => {
  render(
    <EcranQuestion aLire question="Ta santé avant tout" onRetour={() => undefined} pied={<Bouton>Non, aucune</Bouton>}>
      <p>À lire</p>
    </EcranQuestion>,
  );
  const reponse = screen.getByRole('button', { name: 'Non, aucune' });
  expect(screen.getByRole('main')).toContainElement(reponse);
  expect(screen.getByText('À lire').compareDocumentPosition(reponse)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  expect(screen.getByRole('button', { name: 'Retour' })).toBeInTheDocument();
  expect(screen.queryByText(/Question/)).toBeNull();
});

it('Ecran : le second geste d’un double appui ne touche pas l’écran suivant, le clavier si', () => {
  const suivant = vi.fn();
  const { rerender } = render(<Ecran key="bilan"><button type="button">Terminer</button></Ecran>);
  fireEvent.pointerDown(screen.getByRole('button'), { pointerType: 'touch' });
  fireEvent.click(screen.getByRole('button'), { detail: 1, clientX: 100, clientY: 600 });
  rerender(<Ecran key="jour"><button type="button" onClick={suivant}>Commencer</button></Ecran>);
  const bouton = screen.getByRole('button');
  fireEvent.click(bouton, { detail: 1, clientX: 104, clientY: 603 });
  expect(suivant).not.toHaveBeenCalled();
  fireEvent.click(bouton, { detail: 0 });
  expect(suivant).toHaveBeenCalledTimes(1);
  // Ailleurs sur l'écran : un vrai geste.
  fireEvent.click(bouton, { detail: 1, clientX: 104, clientY: 300 });
  expect(suivant).toHaveBeenCalledTimes(2);
});

it('Ecran : la personne qui insiste sur le nouveau bouton est entendue', () => {
  const suivant = vi.fn();
  const { rerender } = render(<Ecran key="bilan"><button type="button">Quitter</button></Ecran>);
  fireEvent.pointerDown(screen.getByRole('button'), { pointerType: 'touch' });
  fireEvent.click(screen.getByRole('button'), { detail: 1, clientX: 100, clientY: 600 });
  rerender(<Ecran key="fin"><button type="button" onClick={suivant}>Terminer</button></Ecran>);
  for (let i = 0; i < 2; i++) fireEvent.click(screen.getByRole('button'), { detail: 1, clientX: 100, clientY: 600 });
  expect(suivant).toHaveBeenCalledTimes(1);
});

it('EcranQuestion : un double appui ne valide pas aussi la question suivante', async () => {
  const onContinuer = vi.fn();
  function Parcours() {
    const [rang, setRang] = useState(1);
    const continuer = () => {
      onContinuer(rang);
      setRang(rang + 1);
    };
    return (
      <EcranQuestion question={`Question ${rang}`} rang={rang} total={8} pied={<Bouton onClick={continuer}>Continuer</Bouton>}>
        <p>Réponses</p>
      </EcranQuestion>
    );
  }
  render(<Parcours />);
  const bouton = screen.getByRole('button', { name: 'Continuer' });
  await userEvent.dblClick(bouton);
  expect(onContinuer.mock.calls).toEqual([[1]]);
  await userEvent.click(bouton);
  expect(onContinuer.mock.calls).toEqual([[1], [2]]);
});

it('Dialogue : porte son titre et se ferme par la croix', async () => {
  const onFermer = vi.fn();
  render(<Dialogue ouvert titre="Quitter" onFermer={onFermer}>Texte</Dialogue>);
  expect(screen.getByRole('dialog', { name: 'Quitter' })).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(onFermer).toHaveBeenCalledOnce();
});

it('« J’ai mal » : demande l’endroit avant de proposer autre chose, mais laisse toujours arrêter', async () => {
  const [onAutreExercice, onArreter] = [vi.fn(), vi.fn()];
  render(<DialogueGene ouvert onFermer={rien} onAutreExercice={onAutreExercice} onArreter={onArreter} />);
  expect(screen.getByText(/appelle les secours/)).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Choisis d’abord/ })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Arrêter la séance' })).toBeEnabled();
  await userEvent.click(screen.getByRole('button', { name: 'Genou' }));
  await userEvent.click(screen.getByRole('button', { name: 'Faire un autre exercice' }));
  expect(onAutreExercice).toHaveBeenCalledWith('genou');
});

it('séance : le repos montre l’exercice à venir pose par pose, avec le côté', () => {
  const { container } = render(<CadreSeance {...seance} etat="repos" cote="gauche" />);
  expect(screen.getByRole('heading', { name: 'Repos' })).toBeInTheDocument();
  expect(container.querySelector('figcaption')).toHaveTextContent('Ensuite Demi-squat côté gauche');
  expect(container.querySelector('[data-ambiance="repos"]')).not.toBeNull();
});

it('séance : « C’est fait » n’existe que pour les répétitions, « Trop dur » que s’il est fourni', () => {
  const { rerender } = render(<CadreSeance {...seance} />);
  expect(screen.queryByRole('button', { name: /C’est fait/ })).toBeNull();
  expect(screen.queryByRole('button', { name: /Trop dur/ })).toBeNull();
  rerender(<CadreSeance {...seance} mesure={{ type: 'repetitions', nombre: 8 }} onValider={rien} onTropDur={rien} />);
  expect(screen.getByRole('button', { name: /C’est fait/ })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Trop dur/ })).toBeInTheDocument();
  rerender(<CadreSeance {...seance} etat="pause" />);
  expect(screen.getByRole('button', { name: /Reprendre/ })).toBeInTheDocument();
});
