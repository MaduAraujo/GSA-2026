import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AgendaPage } from './AgendaPage';
import { currentAgendaWeek } from './agendaWeeks';

describe('AgendaPage', () => {
  afterEach(() => vi.useRealTimers());

  it('shows the heading, intro and all seventeen weeks in order', () => {
    render(<AgendaPage />);
    expect(screen.getByRole('heading', { name: 'O que vem por aí' })).toBeInTheDocument();
    expect(screen.getByText(/novos encontros, novos conteúdos e novos momentos/)).toBeInTheDocument();

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(17);
    expect(items[0]).toHaveTextContent('Semana 1');
    expect(items[0]).toHaveTextContent('24/08 a 30/08');
    expect(items[11]).toHaveTextContent('Semana 12');
    expect(items[11]).toHaveTextContent('09/11 a 15/11');
    expect(items[14]).toHaveTextContent('Semana 15');
    expect(items[14]).toHaveTextContent('30/11 a 06/12');
    expect(items[15]).toHaveTextContent('Semana 16');
    expect(items[15]).toHaveTextContent('07/12 a 13/12');
    expect(items[16]).toHaveTextContent('Semana 17');
    expect(items[16]).toHaveTextContent('14/12 a 20/12');
  });

  it('links the onboarding page in a new tab', () => {
    render(<AgendaPage />);
    const link = screen.getByRole('link', { name: /Onboarding/ });
    expect(link).toHaveAttribute(
      'href',
      'https://sites.google.com/amplifica.me/embaixadoresestudantis/agenda/onboarding',
    );
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', expect.stringContaining('noopener'));
  });

  it('links all seventeen weeks to their Google Sites page in a new tab', () => {
    render(<AgendaPage />);
    const links = screen.getAllByRole('link', { name: /^Semana/ });
    expect(links).toHaveLength(17);
    expect(links[0]).toHaveAttribute(
      'href',
      'https://sites.google.com/amplifica.me/embaixadoresestudantis/agenda/semana1',
    );
    expect(links[9]).toHaveAttribute(
      'href',
      'https://sites.google.com/amplifica.me/embaixadoresestudantis/agenda/semana10',
    );
    expect(links[0]).toHaveAttribute('target', '_blank');
    expect(links[0]).toHaveAttribute('rel', expect.stringContaining('noopener'));
    expect(links[11]).toHaveAttribute(
      'href',
      'https://sites.google.com/amplifica.me/embaixadoresestudantis/agenda/semana12',
    );
    expect(links[14]).toHaveAttribute(
      'href',
      'https://sites.google.com/amplifica.me/embaixadoresestudantis/agenda/semana15',
    );
    expect(links[16]).toHaveAttribute(
      'href',
      'https://sites.google.com/amplifica.me/embaixadoresestudantis/agenda/semana17',
    );
  });

  it('highlights the current week', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 9, 14, 12));
    render(<AgendaPage />);
    const current = screen.getByText('Esta semana').closest('li');
    expect(current).toHaveTextContent('Semana 8');
    expect(current).toHaveAttribute('aria-current', 'date');
  });

  it('matches week boundaries inclusively and returns null outside the program', () => {
    expect(currentAgendaWeek(new Date(2026, 7, 24, 0, 0))).toBe(1);
    expect(currentAgendaWeek(new Date(2026, 7, 30, 23, 0))).toBe(1);
    expect(currentAgendaWeek(new Date(2026, 9, 25, 23, 59))).toBe(9);
    expect(currentAgendaWeek(new Date(2026, 9, 26))).toBe(10);
    expect(currentAgendaWeek(new Date(2026, 10, 15, 23, 59))).toBe(12);
    expect(currentAgendaWeek(new Date(2026, 10, 16))).toBe(13);
    expect(currentAgendaWeek(new Date(2026, 11, 6, 23, 59))).toBe(15);
    expect(currentAgendaWeek(new Date(2026, 11, 7))).toBe(16);
    expect(currentAgendaWeek(new Date(2026, 11, 13, 23, 59))).toBe(16);
    expect(currentAgendaWeek(new Date(2026, 11, 14))).toBe(17);
    expect(currentAgendaWeek(new Date(2026, 11, 20, 23, 59))).toBe(17);
    expect(currentAgendaWeek(new Date(2026, 11, 21))).toBeNull();
    expect(currentAgendaWeek(new Date(2026, 7, 23))).toBeNull();
  });
});
