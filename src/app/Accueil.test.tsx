import { render, screen } from '@testing-library/react';
import { expect, test } from 'vitest';
import { Accueil } from './Accueil';

test('la page d’accueil affiche le nom de l’application', () => {
  render(<Accueil />);
  expect(screen.getByRole('heading', { level: 1, name: 'FitMaker' })).toBeInTheDocument();
});
