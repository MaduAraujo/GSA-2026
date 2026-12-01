import { TriangleAlert } from 'lucide-react';
import { createContext, use, useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../components/ui/Button';
import { Modal } from '../components/ui/Modal';

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

interface PendingConfirm extends ConfirmOptions {
  resolve: (confirmed: boolean) => void;
}

const ConfirmContext = createContext<ConfirmFn | null>(null);

function ConfirmDialog({ request, onSettle }: { request: PendingConfirm; onSettle: (confirmed: boolean) => void }) {
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      onSettle(false);
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [onSettle]);

  return (
    <Modal onClose={() => onSettle(false)} labelledBy={titleId} size="md">
      <div className="px-6 pt-6 pb-2 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 bg-danger-50 text-danger-600 dark:bg-danger/10">
          <TriangleAlert aria-hidden="true" className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <h3 id={titleId} className="text-lg font-bold text-gray-900 wrap-break-word">
            {request.title}
          </h3>
          <p id={descriptionId} className="mt-1 text-sm text-gray-600 wrap-break-word">
            {request.description ?? 'Esta ação não pode ser desfeita.'}
          </p>
        </div>
      </div>
      <div className="px-6 py-4 flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
        <Button variant="secondary" onClick={() => onSettle(false)}>
          Cancelar
        </Button>
        <Button variant="danger" onClick={() => onSettle(true)}>
          {request.confirmLabel ?? 'Excluir'}
        </Button>
      </div>
    </Modal>
  );
}

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [request, setRequest] = useState<PendingConfirm | null>(null);
  const requestRef = useRef<PendingConfirm | null>(null);

  const settle = useCallback((confirmed: boolean) => {
    const current = requestRef.current;
    if (!current) return;
    requestRef.current = null;
    setRequest(null);
    current.resolve(confirmed);
  }, []);

  const confirm = useCallback<ConfirmFn>(
    (options) =>
      new Promise<boolean>((resolve) => {
        requestRef.current?.resolve(false);
        const next = { ...options, resolve };
        requestRef.current = next;
        setRequest(next);
      }),
    [],
  );

  return (
    <ConfirmContext value={confirm}>
      {children}
      {request && <ConfirmDialog request={request} onSettle={settle} />}
    </ConfirmContext>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = use(ConfirmContext);
  if (!ctx) throw new Error('useConfirm must be used inside <ConfirmProvider>');
  return ctx;
}
