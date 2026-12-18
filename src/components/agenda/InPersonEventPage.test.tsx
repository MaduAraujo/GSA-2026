import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as rtlRender, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { MemoryRouter } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiProviders } from '../../test/render';
import { InPersonEventPage } from './InPersonEventPage';

const storage = vi.hoisted(() => ({
  getUserEvents: vi.fn().mockResolvedValue([]),
  createUserEvent: vi.fn(),
  deleteUserEvent: vi.fn(),
}));

vi.mock('../../app/AuthProvider', () => ({ useAuth: () => ({ userId: 'user-1' }) }));
vi.mock('../../services/supabaseStorage', () => ({ SupabaseStorageService: storage }));

function render(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return rtlRender(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <UiProviders>{ui}</UiProviders>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('InPersonEventPage', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.clearAllMocks();
  });

  it('shows the intro and an empty state inviting to create an event', async () => {
    render(<InPersonEventPage />);
    expect(screen.getByRole('heading', { name: 'Evento' })).toBeInTheDocument();
    expect(screen.getByText(/Marque o dia do seu encontro presencial na sede do Google/)).toBeInTheDocument();
    expect(await screen.findByText(/ainda não criou eventos/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Criar evento/ })).toBeInTheDocument();
  });

  it('lists user events with their countdown', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-12-01T15:00:00Z'));
    storage.getUserEvents.mockResolvedValue([
      { id: 'e1', title: 'Meetup de IA', location: 'Auditório B', date: '2026-12-03', startTime: '19:00' },
    ]);
    render(<InPersonEventPage />);
    expect(await screen.findByRole('heading', { name: 'Meetup de IA' })).toBeInTheDocument();
    const card = screen.getByRole('heading', { name: 'Meetup de IA' }).closest('li')!;
    expect(card).toHaveTextContent('Auditório B');
    expect(card).toHaveTextContent('Quinta, 03/12');
    expect(card).toHaveTextContent('19:00');
    expect(card).toHaveTextContent('Faltam 2 dias');
  });

  it('creates an event with name, location, state, day and a time range', async () => {
    storage.getUserEvents.mockResolvedValue([]);
    storage.createUserEvent.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<InPersonEventPage />);

    await user.click(screen.getByRole('button', { name: /Criar evento/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Novo evento' });
    const submit = within(dialog).getByRole('button', { name: 'Criar evento' });
    expect(submit).toBeDisabled();

    await user.type(within(dialog).getByLabelText(/Nome do evento/), 'Meetup de IA');
    await user.type(within(dialog).getByLabelText(/Localização/), 'Auditório B');
    expect(submit).toBeDisabled();
    await user.selectOptions(within(dialog).getByLabelText(/Estado/), 'SP');
    await user.click(within(dialog).getByLabelText('Início'));
    let clock = screen.getByRole('dialog', { name: 'Selecionar horário' });
    await user.click(within(clock).getByRole('option', { name: '13 h' }));
    await user.click(within(clock).getByRole('option', { name: '00 min' }));
    await user.click(within(dialog).getByLabelText(/Término/));
    clock = screen.getByRole('dialog', { name: 'Selecionar horário' });
    expect(within(clock).getByRole('option', { name: '12 h' })).toBeDisabled();
    await user.click(within(clock).getByRole('option', { name: '16 h' }));
    await user.click(within(clock).getByRole('option', { name: '00 min' }));
    await user.click(within(dialog).getByLabelText(/Dia/));
    const picker = screen.getByRole('dialog', { name: 'Selecionar data' });
    await user.click(within(picker).getByRole('button', { name: 'Próximo mês' }));
    await user.click(within(picker).getByRole('button', { name: '15' }));
    await user.click(submit);

    await waitFor(() =>
      expect(storage.createUserEvent).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Meetup de IA',
          location: 'Auditório B',
          state: 'SP',
          startTime: '13:00',
          endTime: '16:00',
        }),
      ),
    );
  });

  it('asks for confirmation before deleting an event and keeps it when the user cancels', async () => {
    storage.getUserEvents.mockResolvedValue([
      { id: 'e1', title: 'Meetup de IA', location: 'Auditório B', date: '2026-12-03', startTime: '19:00' },
    ]);
    storage.deleteUserEvent.mockResolvedValue(undefined);
    const user = userEvent.setup();
    render(<InPersonEventPage />);

    await user.click(await screen.findByRole('button', { name: 'Excluir Meetup de IA' }));
    const confirmDialog = screen.getByRole('dialog', { name: 'Excluir evento?' });
    expect(confirmDialog).toHaveTextContent('Você vai excluir "Meetup de IA"');
    await user.click(within(confirmDialog).getByRole('button', { name: 'Cancelar' }));
    expect(storage.deleteUserEvent).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: 'Excluir Meetup de IA' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Excluir evento?' })).getByRole('button', { name: 'Excluir' }),
    );
    await waitFor(() => expect(storage.deleteUserEvent).toHaveBeenCalledWith('e1'));
  });
});
