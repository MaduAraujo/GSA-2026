import { Bell, BellRing } from 'lucide-react';
import { Button } from '../ui/Button';
import type { usePushReminders } from './usePushReminders';

export function PushReminderButton({ state, isEnabling, enable }: ReturnType<typeof usePushReminders>) {
  if (state === 'off') {
    return (
      <Button
        variant="ghost"
        size="sm"
        icon={<Bell aria-hidden="true" className="h-4 w-4" />}
        aria-label="Ativar lembretes push"
        title="Ativar lembretes push: aviso diário com quantos dias faltam e alerta no dia"
        loading={isEnabling}
        onClick={enable}
      />
    );
  }
  if (state === 'on') {
    return (
      <span
        role="img"
        aria-label="Lembretes push ativos"
        title="Lembretes push ativos: contagem regressiva diária e alerta no dia"
        className="inline-flex p-2 rounded-xl text-primary"
      >
        <BellRing aria-hidden="true" className="h-4 w-4" />
      </span>
    );
  }
  return null;
}
