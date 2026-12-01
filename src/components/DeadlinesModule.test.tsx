import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DeadlinesModule } from './DeadlinesModule';
import { type ProgramDeadline } from '../types';
import { makeProgramDeadline } from '../test/factories';
import { renderModule } from '../test/render';

describe('DeadlinesModule', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-09-10T12:00:00'));
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows an empty state when there are no deadlines', () => {
    renderModule(<DeadlinesModule deadlines={[]} onSaveDeadline={vi.fn()} onDeleteDeadline={vi.fn()} />);
    expect(screen.getByText('Nenhum prazo registrado')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });

  it('shows an overall progress bar reflecting completed deadlines', () => {
    renderModule(
      <DeadlinesModule
        deadlines={[
          makeProgramDeadline({ id: 'd1', isCompleted: true }),
          makeProgramDeadline({ id: 'd2', isCompleted: false }),
          makeProgramDeadline({ id: 'd3', isCompleted: false }),
          makeProgramDeadline({ id: 'd4', isCompleted: false }),
        ]}
        onSaveDeadline={vi.fn()}
        onDeleteDeadline={vi.fn()}
      />,
    );
    expect(screen.getByText('1 de 4 prazos cumpridos')).toBeInTheDocument();
    const progressBar = screen.getByRole('progressbar');
    expect(progressBar).toHaveAttribute('aria-valuenow', '25');
  });

  it('lists deadlines sorted from the soonest first', () => {
    renderModule(
      <DeadlinesModule
        deadlines={[
          makeProgramDeadline({ id: 'd1', title: 'Prazo distante', date: '2026-12-01' }),
          makeProgramDeadline({ id: 'd2', title: 'Prazo próximo', date: '2026-09-15' }),
        ]}
        onSaveDeadline={vi.fn()}
        onDeleteDeadline={vi.fn()}
      />,
    );
    const titles = screen.getAllByText(/^Prazo (próximo|distante)$/);
    expect(titles[0]).toHaveTextContent('Prazo próximo');
    expect(titles[1]).toHaveTextContent('Prazo distante');
  });

  it('flags a pending deadline in the past as overdue', () => {
    renderModule(
      <DeadlinesModule
        deadlines={[makeProgramDeadline({ id: 'd1', date: '2020-01-01', isCompleted: false })]}
        onSaveDeadline={vi.fn()}
        onDeleteDeadline={vi.fn()}
      />,
    );
    expect(screen.getByText('Atrasado')).toBeInTheDocument();
  });

  it('does not flag a completed deadline as overdue even if its date has passed', () => {
    renderModule(
      <DeadlinesModule
        deadlines={[makeProgramDeadline({ id: 'd1', date: '2020-01-01', isCompleted: true })]}
        onSaveDeadline={vi.fn()}
        onDeleteDeadline={vi.fn()}
      />,
    );
    expect(screen.queryByText('Atrasado')).not.toBeInTheDocument();
  });

  it('keeps the submit button disabled until title and date are filled', async () => {
    const user = userEvent.setup();
    renderModule(<DeadlinesModule deadlines={[]} onSaveDeadline={vi.fn()} onDeleteDeadline={vi.fn()} />);
    await user.click(screen.getByLabelText('Novo prazo'));

    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();

    const titleInput = within(screen.getByRole('dialog')).getAllByRole('textbox')[0]!;
    await user.type(titleInput, 'Entrega do desafio');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();

    await user.click(document.getElementById('deadline-form-date') as HTMLButtonElement);
    await user.click(screen.getByRole('button', { name: '15' }));
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('creates a deadline with the selected date and category', async () => {
    const user = userEvent.setup();
    const onSaveDeadline = vi.fn().mockResolvedValue(undefined);
    renderModule(<DeadlinesModule deadlines={[]} onSaveDeadline={onSaveDeadline} onDeleteDeadline={vi.fn()} />);
    await user.click(screen.getByLabelText('Novo prazo'));

    const titleInput = within(screen.getByRole('dialog')).getAllByRole('textbox')[0]!;
    await user.type(titleInput, '  Entrega do desafio  ');
    await user.click(document.getElementById('deadline-form-date') as HTMLButtonElement);
    await user.click(screen.getByRole('button', { name: '15' }));
    await user.click(screen.getByRole('radio', { name: 'Post' }));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSaveDeadline).toHaveBeenCalledTimes(1));
    const saved = onSaveDeadline.mock.calls[0]![0] as ProgramDeadline;
    expect(saved.title).toBe('Entrega do desafio');
    expect(saved.category).toBe('Post');
    expect(saved.date).toMatch(/^\d{4}-\d{2}-15$/);
  });

  it('toggles completion when the status button is clicked', async () => {
    const user = userEvent.setup();
    const onSaveDeadline = vi.fn().mockResolvedValue(undefined);
    renderModule(
      <DeadlinesModule
        deadlines={[makeProgramDeadline({ id: 'd1', isCompleted: false })]}
        onSaveDeadline={onSaveDeadline}
        onDeleteDeadline={vi.fn()}
      />,
    );

    await user.click(screen.getByLabelText('Marcar como concluído'));

    await waitFor(() => expect(onSaveDeadline).toHaveBeenCalledTimes(1));
    expect(onSaveDeadline.mock.calls[0]![0].isCompleted).toBe(true);
  });

  it('asks for confirmation before deleting, and keeps the item when the user cancels', async () => {
    const user = userEvent.setup();
    const onDeleteDeadline = vi.fn();
    renderModule(
      <DeadlinesModule
        deadlines={[makeProgramDeadline({ id: 'd1' })]}
        onSaveDeadline={vi.fn()}
        onDeleteDeadline={onDeleteDeadline}
      />,
    );

    await user.click(screen.getByRole('button', { name: /Mais ações para/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Excluir prazo?' })).getByRole('button', { name: 'Cancelar' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mais ações para/ })).toBeInTheDocument();
    expect(onDeleteDeadline).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Mais ações para/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Excluir prazo?' })).getByRole('button', { name: 'Excluir' }),
    );
    await waitFor(() => expect(onDeleteDeadline).toHaveBeenCalledWith('d1'));
  });

  it('fills the date from a shortcut, saves week, points and completion, and starts on the title', async () => {
    const user = userEvent.setup();
    const onSaveDeadline = vi.fn().mockResolvedValue(undefined);
    renderModule(<DeadlinesModule deadlines={[]} onSaveDeadline={onSaveDeadline} onDeleteDeadline={vi.fn()} />);
    await user.click(screen.getByLabelText('Novo prazo'));

    expect(document.getElementById('deadlines-titulo')).toHaveFocus();
    expect(screen.getByRole('radio', { name: 'Outro' })).toHaveAttribute('aria-checked', 'true');

    await user.keyboard('Live no campus');
    await user.click(screen.getByRole('button', { name: 'Em 7 dias' }));
    expect(screen.getByRole('button', { name: 'Em 7 dias' })).toHaveAttribute('aria-pressed', 'true');

    await user.click(document.getElementById('deadlines-semana') as HTMLInputElement);
    await user.keyboard('3');
    await user.click(document.getElementById('deadline-form-points') as HTMLInputElement);
    await user.keyboard('{ArrowUp}{ArrowUp}');
    await user.click(screen.getByRole('switch'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSaveDeadline).toHaveBeenCalledTimes(1));
    expect(onSaveDeadline.mock.calls[0]![0]).toMatchObject({
      title: 'Live no campus',
      date: '2026-09-17',
      category: 'Outro',
      week: 3,
      points: 2,
      isCompleted: true,
    });
  });

  it('has no Cancelar button and stays open on an outside click, closing only with the X', async () => {
    const user = userEvent.setup();
    const onSaveDeadline = vi.fn();
    renderModule(<DeadlinesModule deadlines={[]} onSaveDeadline={onSaveDeadline} onDeleteDeadline={vi.fn()} />);
    await user.click(screen.getByLabelText('Novo prazo'));
    const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByRole('button', { name: 'Cancelar' })).not.toBeInTheDocument();

    await user.click(dialog.previousElementSibling as HTMLElement);
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(onSaveDeadline).not.toHaveBeenCalled();
  });

  it('searches deadlines by title and shows a no-results state', async () => {
    const user = userEvent.setup();
    renderModule(
      <DeadlinesModule
        deadlines={[
          makeProgramDeadline({ id: 'd1', title: 'Entrega do desafio' }),
          makeProgramDeadline({ id: 'd2', title: 'Relatório mensal' }),
        ]}
        onSaveDeadline={vi.fn()}
        onDeleteDeadline={vi.fn()}
      />,
    );
    await user.type(screen.getByRole('searchbox', { name: 'Buscar prazos' }), 'relatório');
    expect(screen.getByText('Relatório mensal')).toBeInTheDocument();
    expect(screen.queryByText('Entrega do desafio')).not.toBeInTheDocument();

    await user.type(screen.getByRole('searchbox', { name: 'Buscar prazos' }), 'xyz');
    expect(screen.getByText('Nenhum prazo encontrado')).toBeInTheDocument();
  });
});
