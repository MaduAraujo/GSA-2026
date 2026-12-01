import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from '../components/ui/Modal';
import { ConfirmProvider, useConfirm } from './ConfirmProvider';

function Trigger({ onResult }: { onResult: (confirmed: boolean) => void }) {
  const confirm = useConfirm();
  return (
    <button
      type="button"
      onClick={async () => onResult(await confirm({ title: 'Excluir item?', description: 'Você vai excluir "Item".' }))}
    >
      Excluir item
    </button>
  );
}

function ParentModal({ onResult }: { onResult: (confirmed: boolean) => void }) {
  const [isOpen, setIsOpen] = useState(true);
  if (!isOpen) return <p>Detalhe fechado</p>;
  return (
    <Modal onClose={() => setIsOpen(false)} label="Detalhe">
      <Trigger onResult={onResult} />
    </Modal>
  );
}

describe('ConfirmProvider', () => {
  it('shows the title and description, and focuses Cancelar first', async () => {
    const user = userEvent.setup();
    render(
      <ConfirmProvider>
        <Trigger onResult={vi.fn()} />
      </ConfirmProvider>,
    );
    await user.click(screen.getByRole('button', { name: 'Excluir item' }));

    const dialog = screen.getByRole('dialog', { name: 'Excluir item?' });
    expect(dialog).toHaveTextContent('Você vai excluir "Item".');
    expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
  });

  it('resolves true on Excluir and false on Cancelar', async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    render(
      <ConfirmProvider>
        <Trigger onResult={onResult} />
      </ConfirmProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Excluir item' }));
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith(false));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Excluir item' }));
    await user.click(screen.getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(onResult).toHaveBeenLastCalledWith(true));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('cancels on Escape without closing the modal underneath', async () => {
    const user = userEvent.setup();
    const onResult = vi.fn();
    render(
      <ConfirmProvider>
        <ParentModal onResult={onResult} />
      </ConfirmProvider>,
    );

    await user.click(screen.getByRole('button', { name: 'Excluir item' }));
    await user.keyboard('{Escape}');

    await waitFor(() => expect(onResult).toHaveBeenCalledWith(false));
    expect(screen.queryByRole('dialog', { name: 'Excluir item?' })).not.toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'Detalhe' })).toBeInTheDocument();
  });
});
