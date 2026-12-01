import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ChallengesModule } from './ChallengesModule';
import { type Challenge } from '../types';
import { makeChallenge } from '../test/factories';
import { renderModule } from '../test/render';

describe('ChallengesModule', () => {
  beforeEach(() => sessionStorage.clear());

  it('shows an empty state when there are no challenges', () => {
    renderModule(
      <ChallengesModule
        challenges={[]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    expect(screen.getByText('Nenhum item em Desafios')).toBeInTheDocument();
  });

  it('filters by status', async () => {
    const user = userEvent.setup();
    renderModule(
      <ChallengesModule
        challenges={[
          makeChallenge({ id: 'c1', title: 'Desafio pendente', status: 'Pendente' }),
          makeChallenge({ id: 'c2', title: 'Desafio feito', status: 'Concluído' }),
        ]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByLabelText('Filtrar por status'));
    await user.click(screen.getByRole('option', { name: 'Concluído' }));
    expect(screen.getByText('Desafio feito')).toBeInTheDocument();
    expect(screen.queryByText('Desafio pendente')).not.toBeInTheDocument();
  });

  it('filters by category chip', async () => {
    const user = userEvent.setup();
    renderModule(
      <ChallengesModule
        challenges={[
          makeChallenge({ id: 'c1', title: 'A', category: 'Comunidade' }),
          makeChallenge({ id: 'c2', title: 'B', category: 'Conteúdo' }),
        ]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Conteúdo' }));
    expect(screen.getByText('B')).toBeInTheDocument();
    expect(screen.queryByText('A')).not.toBeInTheDocument();
  });

  it('never renders a javascript: URI as the challenge link (XSS guard)', () => {
    renderModule(
      <ChallengesModule
        challenges={[makeChallenge({ link: 'javascript:alert(1)' })]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    expect(screen.queryByRole('link', { name: /Detalhes/ })).not.toBeInTheDocument();
  });

  it('renders an http(s) challenge link', () => {
    renderModule(
      <ChallengesModule
        challenges={[makeChallenge({ link: 'https://example.com/desafio' })]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    expect(screen.getByRole('link', { name: /Detalhes/ })).toHaveAttribute('href', 'https://example.com/desafio');
  });

  it('cycles the status forward when the status badge is clicked', async () => {
    const user = userEvent.setup();
    const onSaveChallenge = vi.fn().mockResolvedValue(undefined);
    renderModule(
      <ChallengesModule
        challenges={[makeChallenge({ status: 'Pendente' })]}
        posts={[]}
        onSaveChallenge={onSaveChallenge}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByTitle('Clique para avançar o status'));
    await waitFor(() => expect(onSaveChallenge).toHaveBeenCalledTimes(1));
    expect(onSaveChallenge.mock.calls[0]![0].status).toBe('Em Andamento');
  });

  it('asks for confirmation before deleting, and keeps the item when the user cancels', async () => {
    const user = userEvent.setup();
    const onDeleteChallenge = vi.fn();
    renderModule(
      <ChallengesModule
        challenges={[makeChallenge()]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={onDeleteChallenge}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('button', { name: /Mais ações para/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Excluir desafio?' })).getByRole('button', { name: 'Cancelar' }),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Mais ações para/ })).toBeInTheDocument();
    expect(onDeleteChallenge).not.toHaveBeenCalled();

    await user.click(screen.getByRole('button', { name: /Mais ações para/ }));
    await user.click(screen.getByRole('menuitem', { name: 'Excluir' }));
    await user.click(
      within(screen.getByRole('dialog', { name: 'Excluir desafio?' })).getByRole('button', { name: 'Excluir' }),
    );
    await waitFor(() => expect(onDeleteChallenge).toHaveBeenCalledTimes(1));
  });

  it('keeps the submit button disabled until title and description are filled', async () => {
    const user = userEvent.setup();
    renderModule(
      <ChallengesModule
        challenges={[]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByLabelText('Novo Desafio'));

    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();

    await user.type(document.getElementById('challenge-form-title') as HTMLInputElement, 'Novo desafio de teste');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();

    const textareas = screen.getAllByRole('textbox').filter((el) => el.tagName === 'TEXTAREA');
    await user.type(textareas[0]!, 'Descrição do desafio');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeEnabled();
  });

  it('creates a challenge without linking a post when no social links are added', async () => {
    const user = userEvent.setup();
    const onSaveChallenge = vi.fn().mockResolvedValue(undefined);
    const onSavePost = vi.fn();
    renderModule(
      <ChallengesModule
        challenges={[]}
        posts={[]}
        onSaveChallenge={onSaveChallenge}
        onDeleteChallenge={vi.fn()}
        onSavePost={onSavePost}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByLabelText('Novo Desafio'));

    await user.type(document.getElementById('challenge-form-title') as HTMLInputElement, '  Meu desafio  ');
    const textareas = screen.getAllByRole('textbox').filter((el) => el.tagName === 'TEXTAREA');
    await user.type(textareas[0]!, '  Minha descrição  ');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSaveChallenge).toHaveBeenCalledTimes(1));
    const saved = onSaveChallenge.mock.calls[0]![0] as Challenge;
    expect(saved.title).toBe('Meu desafio');
    expect(saved.description).toBe('Minha descrição');
    expect(saved.status).toBe('Pendente');
    expect(onSavePost).not.toHaveBeenCalled();
  });

  it('separates challenges by type into tabs with counts', async () => {
    const user = userEvent.setup();
    renderModule(
      <ChallengesModule
        challenges={[
          makeChallenge({ id: 'c1', title: 'Desafio da semana', category: 'Gemini' }),
          makeChallenge({ id: 'c2', title: 'Mutirão na escola', type: 'Ação de Impacto', category: 'Escola' }),
          makeChallenge({ id: 'c3', title: 'Quebra-gelo', type: 'Aquecimento', category: '' }),
          makeChallenge({ id: 'c4', title: 'Outra ação', type: 'Ação de Impacto', category: '' }),
        ]}
        posts={[]}
        onSaveChallenge={vi.fn()}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    expect(screen.getByRole('tab', { name: /Desafios/ })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /Ações de Impacto/ })).toHaveTextContent('2');
    expect(screen.getByText('Desafio da semana')).toBeInTheDocument();
    expect(screen.queryByText('Mutirão na escola')).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Ações de Impacto/ }));
    expect(screen.getByText('Mutirão na escola')).toBeInTheDocument();
    expect(screen.getByText('Outra ação')).toBeInTheDocument();
    expect(screen.queryByText('Desafio da semana')).not.toBeInTheDocument();
    expect(screen.queryByText('Quebra-gelo')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escola' })).toBeInTheDocument();
    expect(screen.getByLabelText('Nova Ação de Impacto')).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Aquecimento/ }));
    expect(screen.getByText('Quebra-gelo')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Escola' })).not.toBeInTheDocument();
  });

  it('creates an item with the type of the open tab', async () => {
    const user = userEvent.setup();
    const onSaveChallenge = vi.fn().mockResolvedValue(undefined);
    renderModule(
      <ChallengesModule
        challenges={[]}
        posts={[]}
        onSaveChallenge={onSaveChallenge}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByRole('tab', { name: /Aquecimento/ }));
    await user.click(screen.getByLabelText('Novo Aquecimento'));
    expect(screen.getByRole('heading', { name: 'Novo Aquecimento' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'Aquecimento' })).toHaveAttribute('aria-checked', 'true');

    await user.click(screen.getByRole('radio', { name: 'Ação de Impacto' }));
    expect(screen.getByRole('heading', { name: 'Nova Ação de Impacto' })).toBeInTheDocument();
    await user.type(document.getElementById('challenge-form-title') as HTMLInputElement, 'Mutirão');
    const textareas = screen.getAllByRole('textbox').filter((el) => el.tagName === 'TEXTAREA');
    await user.type(textareas[0]!, 'Descrição');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSaveChallenge).toHaveBeenCalledTimes(1));
    expect((onSaveChallenge.mock.calls[0]![0] as Challenge).type).toBe('Ação de Impacto');
  });

  it('attaches several photos, videos and songs and sends the files on save', async () => {
    let n = 0;
    URL.createObjectURL = vi.fn(() => `blob:preview-${++n}`);
    URL.revokeObjectURL = vi.fn();
    const user = userEvent.setup({ applyAccept: false });
    const onSaveChallenge = vi.fn().mockResolvedValue(undefined);
    renderModule(
      <ChallengesModule
        challenges={[]}
        posts={[]}
        onSaveChallenge={onSaveChallenge}
        onDeleteChallenge={vi.fn()}
        onSavePost={vi.fn()}
        onDeletePost={vi.fn()}
      />,
    );
    await user.click(screen.getByLabelText('Novo Desafio'));
    const input = screen.getByLabelText('Anexar fotos, vídeos ou músicas');
    const photo = new File(['p'], 'foto.png', { type: 'image/png' });
    const video = new File(['v'], 'video.mp4', { type: 'video/mp4' });
    const song = new File(['s'], 'musica.mp3', { type: 'audio/mpeg' });
    const pdf = new File(['d'], 'doc.pdf', { type: 'application/pdf' });

    await user.upload(input, [photo, video]);
    await user.upload(input, [song, pdf]);
    expect(screen.getByRole('alert')).toHaveTextContent('"doc.pdf" não é foto, vídeo ou música.');
    expect(screen.getByText('foto.png')).toBeInTheDocument();
    expect(screen.getByText('video.mp4')).toBeInTheDocument();
    expect(screen.getByText('musica.mp3')).toBeInTheDocument();

    await user.click(screen.getByLabelText('Remover video.mp4'));
    expect(screen.queryByText('video.mp4')).not.toBeInTheDocument();

    await user.type(document.getElementById('challenge-form-title') as HTMLInputElement, 'Com anexos');
    const textareas = screen.getAllByRole('textbox').filter((el) => el.tagName === 'TEXTAREA');
    await user.type(textareas[0]!, 'Descrição');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(onSaveChallenge).toHaveBeenCalledTimes(1));
    const [saved, files] = onSaveChallenge.mock.calls[0]! as [Challenge, Record<string, File>];
    expect(saved.media?.map((m) => [m.name, m.kind])).toEqual([
      ['foto.png', 'image'],
      ['musica.mp3', 'audio'],
    ]);
    expect(Object.values(files)).toEqual([photo, song]);
  });
});
