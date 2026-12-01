import { useEffect } from 'react';
import { reminderMessageFor, todayInSaoPaulo } from '../../shared/inPersonEvent';
import { useUserEvents } from './useEventAttendance';

const notifiedKey = (today: string, key: string) => `gsa_event_alert_notified_${today}_${key}`;

function readFlag(key: string): boolean {
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    localStorage.setItem(key, '1');
  } catch {}
}

export function InPersonEventAlert() {
  const { data: userEvents } = useUserEvents();
  const today = todayInSaoPaulo();

  const todayEvents = (userEvents ?? []).filter((e) => e.date === today);
  const todayKeys = todayEvents.map((e) => e.id).join(',');

  useEffect(() => {
    if (!todayEvents.length) return;
    if (typeof window === 'undefined' || !('Notification' in window) || Notification.permission !== 'granted') return;
    for (const event of todayEvents) {
      if (readFlag(notifiedKey(today, event.id))) continue;
      const message = reminderMessageFor(event, 0);
      if (!message) continue;
      writeFlag(notifiedKey(today, event.id));
      const options = { body: message.body, icon: '/icons/icon-192.png', tag: `event-${event.id}-${today}` };
      void navigator.serviceWorker
        ?.getRegistration()
        .then((reg) => {
          if (reg) return reg.showNotification(message.title, options);
          new Notification(message.title, options);
        })
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- todayKeys identifica os eventos de hoje
  }, [todayKeys, today]);

  return null;
}
