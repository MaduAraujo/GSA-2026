import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render as rtlRender, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { YearbookPage } from './YearbookPage';

const storage = vi.hoisted(() => ({
  getYearbook: vi.fn(),
  uploadYearbook: vi.fn(),
}));

vi.mock('../app/AuthProvider', () => ({ useAuth: () => ({ userId: 'user-1' }) }));
vi.mock('../services/supabaseStorage', () => ({ SupabaseStorageService: storage }));
vi.mock('./yearbook/YearbookFlipbook', () => ({
  YearbookFlipbook: ({ url }: { url: string }) => <div role="region" aria-label="Leitor do anuário" data-url={url} />,
}));

function render(ui: ReactElement) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return rtlRender(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

describe('YearbookPage', () => {
  afterEach(() => vi.clearAllMocks());

  it('shows only the PDF upload card when there is no yearbook yet', async () => {
    storage.getYearbook.mockResolvedValue(null);
    render(<YearbookPage />);
    expect(await screen.findByRole('button', { name: /Envie o anuário/ })).toBeInTheDocument();
    expect(screen.getByLabelText('Arquivo do anuário (PDF)')).toHaveAttribute('accept', 'application/pdf,.pdf');
    expect(screen.queryByRole('region', { name: 'Leitor do anuário' })).not.toBeInTheDocument();
  });

  it('rejects files that are not PDF', async () => {
    const user = userEvent.setup({ applyAccept: false });
    storage.getYearbook.mockResolvedValue(null);
    render(<YearbookPage />);
    const input = await screen.findByLabelText('Arquivo do anuário (PDF)');
    await user.upload(input, new File(['x'], 'foto.png', { type: 'image/png' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Envie apenas arquivos PDF.');
    expect(storage.uploadYearbook).not.toHaveBeenCalled();
  });

  it('uploads the PDF and then shows the yearbook', async () => {
    const user = userEvent.setup();
    storage.getYearbook.mockResolvedValueOnce(null).mockResolvedValue({ url: 'https://signed.example/anuario.pdf' });
    storage.uploadYearbook.mockResolvedValue(undefined);
    render(<YearbookPage />);

    const file = new File(['%PDF'], 'anuario.pdf', { type: 'application/pdf' });
    await user.upload(await screen.findByLabelText('Arquivo do anuário (PDF)'), file);

    await waitFor(() => expect(storage.uploadYearbook).toHaveBeenCalledWith(file));
    expect(await screen.findByRole('region', { name: 'Leitor do anuário' })).toHaveAttribute(
      'data-url',
      'https://signed.example/anuario.pdf',
    );
    expect(screen.getByRole('button', { name: /Substituir PDF/ })).toBeInTheDocument();
  });
});
