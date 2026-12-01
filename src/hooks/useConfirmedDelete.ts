import { useState } from 'react';
import { useConfirm } from '../app/ConfirmProvider';
import { useToast } from '../app/ToastProvider';

interface ConfirmedDeleteOptions<T> {
  commit: (item: T) => Promise<void>;
  title: string;
  itemName?: (item: T) => string | undefined;
  message: string;
  errorMessage: string;
}

export function useConfirmedDelete<T extends { id: string }>({
  commit,
  title,
  itemName,
  message,
  errorMessage,
}: ConfirmedDeleteOptions<T>) {
  const toast = useToast();
  const confirm = useConfirm();
  const [pendingIds, setPendingIds] = useState<ReadonlySet<string>>(() => new Set());

  const setPending = (id: string, isPending: boolean) =>
    setPendingIds((prev) => {
      const next = new Set(prev);
      if (isPending) next.add(id);
      else next.delete(id);
      return next;
    });

  const remove = async (item: T, onConfirmed?: () => void) => {
    const name = itemName?.(item)?.trim();
    const description = name
      ? `Você vai excluir "${name}". Esta ação não pode ser desfeita.`
      : 'Esta ação não pode ser desfeita.';
    const confirmed = await confirm({ title, description });
    if (!confirmed) return;
    onConfirmed?.();
    setPending(item.id, true);
    try {
      await commit(item);
      toast.show({ message, tone: 'success' });
    } catch (err) {
      console.error(err);
      toast.show({ message: errorMessage, tone: 'error' });
    } finally {
      setPending(item.id, false);
    }
  };

  return { pendingIds, remove };
}
