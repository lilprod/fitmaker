import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CERCLES, PLANCHE, SQUAT } from '../demo/animations';
import { PosesCles, Silhouette } from './Silhouette';

const mouvementReduit = (oui: boolean) =>
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (media) => ({ matches: oui, media, addEventListener: () => undefined, removeEventListener: () => undefined }) as unknown as MediaQueryList,
  );
const poses = (c: HTMLElement) => c.querySelectorAll('[data-pose]').length;
afterEach(() => vi.restoreAllMocks());

describe('Silhouette', () => {
  it('porte son libellé, ou disparaît des lecteurs d’écran s’il est vide', () => {
    const { rerender } = render(<Silhouette animation={SQUAT} libelle="Demi-squat" />);
    expect(screen.getByRole('img', { name: 'Demi-squat' })).toBeInTheDocument();
    rerender(<Silhouette animation={SQUAT} libelle="" />);
    expect(screen.queryByRole('img')).not.toBeInTheDocument();
  });

  it('ne demande aucune image animée en pause ou en mouvement réduit', () => {
    const demande = vi.spyOn(window, 'requestAnimationFrame');
    const { unmount } = render(<Silhouette animation={SQUAT} libelle="x" enPause />);
    unmount();
    mouvementReduit(true);
    render(<Silhouette animation={SQUAT} libelle="x" />);
    expect(demande).not.toHaveBeenCalled();
  });

  it('montre les poses côte à côte en mouvement réduit', () => {
    mouvementReduit(true);
    const { container } = render(<Silhouette animation={CERCLES} libelle="x" />);
    expect(poses(container)).toBe(4);
  });

  it('retourne tout le dessin, décor compris', () => {
    const chaise = { ...SQUAT, decor: { type: 'chaise', x: 33, hauteur: 75, dossier: 'gauche' } as const };
    const { container } = render(<Silhouette animation={chaise} libelle="x" miroir />);
    const miroir = container.querySelector('g[transform*="scale(-1 1)"]')!;
    const { container: sans } = render(<Silhouette animation={SQUAT} libelle="x" miroir />);
    expect(miroir.querySelectorAll('path').length).toBeGreaterThan(sans.querySelectorAll('g[transform] path').length);
  });
});

describe('PosesCles', () => {
  it.each([[PLANCHE, 1], [SQUAT, 2], [CERCLES, 4]] as const)('montre chaque pose une fois', (animation, n) => {
    const { container } = render(<PosesCles animation={animation} nom="Exercice" />);
    expect(poses(container)).toBe(n);
  });
  it('écrit le côté et retourne le dessin pour la gauche seulement', () => {
    const { container, rerender } = render(<PosesCles animation={SQUAT} nom="Fente" intitule="Ensuite" cote="gauche" />);
    expect(container.querySelector('figcaption')).toHaveTextContent('Ensuite Fente côté gauche');
    expect(container.querySelector('[transform*="scale(-1 1)"]')).not.toBeNull();
    rerender(<PosesCles animation={SQUAT} nom="Fente" cote="droite" />);
    expect(container.querySelector('[transform*="scale(-1 1)"]')).toBeNull();
  });
});
