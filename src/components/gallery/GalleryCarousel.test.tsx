import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { GalleryCarousel } from './GalleryCarousel';

const setMetrics = (el: HTMLElement, { scrollLeft = 0, clientWidth = 400, scrollWidth = 1200 }) => {
  Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
  Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
  el.scrollLeft = scrollLeft;
};

describe('GalleryCarousel', () => {
  it('renders each child as a slide with previous/next arrows', () => {
    render(
      <GalleryCarousel label="Dezembro de 2026">
        <p>Foto 1</p>
        <p>Foto 2</p>
      </GalleryCarousel>,
    );
    expect(screen.getByRole('region', { name: 'Dezembro de 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Anteriores de Dezembro de 2026' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Próximos de Dezembro de 2026' })).toBeInTheDocument();
  });

  it('enables arrows based on scroll position and scrolls by a page', () => {
    render(
      <GalleryCarousel label="Mês">
        <p>Foto 1</p>
        <p>Foto 2</p>
      </GalleryCarousel>,
    );
    const prev = screen.getByRole('button', { name: 'Anteriores de Mês' });
    const next = screen.getByRole('button', { name: 'Próximos de Mês' });
    const track = screen.getByText('Foto 1').parentElement!.parentElement!;
    const scrollBy = vi.fn();
    track.scrollBy = scrollBy;

    setMetrics(track, { scrollLeft: 0 });
    fireEvent.scroll(track);
    expect(prev).toBeDisabled();
    expect(next).toBeEnabled();

    fireEvent.click(next);
    expect(scrollBy).toHaveBeenCalledWith(expect.objectContaining({ left: 360 }));

    setMetrics(track, { scrollLeft: 800 });
    fireEvent.scroll(track);
    expect(prev).toBeEnabled();
    expect(next).toBeDisabled();
  });
});
