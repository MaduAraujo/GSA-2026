import { useEffect, useState } from 'react';
import { useToast } from '../../app/ToastProvider';
import { PushNotificationsService } from '../../services/pushNotifications';
import { errorMessage } from '../../utils/errors';

export type PushState = 'unknown' | 'unsupported' | 'off' | 'on';

export function usePushReminders() {
  const toast = useToast();
  const [state, setState] = useState<PushState>(() =>
    PushNotificationsService.isSupported() ? 'unknown' : 'unsupported',
  );
  const [isEnabling, setIsEnabling] = useState(false);

  useEffect(() => {
    if (!PushNotificationsService.isSupported()) return;
    PushNotificationsService.getCurrentSubscription()
      .then((sub) => setState(sub ? 'on' : 'off'))
      .catch(() => setState('off'));
  }, []);

  const enable = async () => {
    setIsEnabling(true);
    try {
      await PushNotificationsService.subscribe();
      setState('on');
      toast.show({ tone: 'success', message: 'Lembretes push ativados!' });
    } catch (err) {
      toast.show({ tone: 'error', message: errorMessage(err, 'Não foi possível ativar as notificações push.') });
    } finally {
      setIsEnabling(false);
    }
  };

  return { state, isEnabling, enable };
}
