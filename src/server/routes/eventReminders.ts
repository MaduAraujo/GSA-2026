import * as webpush from 'web-push';
import { daysBetween, reminderMessageFor, todayInSaoPaulo, type ReminderEvent } from '../../shared/inPersonEvent.js';
import { adminClient, hasVapidKeys } from '../config.js';

interface PendingReminder {
  userId: string;
  key: string;
  event: ReminderEvent;
  markNotified: () => PromiseLike<unknown>;
}

export async function runEventReminderPushScan(now: Date = new Date()) {
  if (!adminClient || !hasVapidKeys) return { sent: 0 };
  const db = adminClient;
  const today = todayInSaoPaulo(now);
  const pending: PendingReminder[] = [];

  const { data: userEvents } = await db
    .from('user_events')
    .select('id, user_id, title, location, state, event_date, start_time, end_time, last_notified_on')
    .gte('event_date', today);
  for (const row of userEvents ?? []) {
    if (row.last_notified_on === today) continue;
    pending.push({
      userId: row.user_id,
      key: row.id,
      event: {
        title: row.title,
        location: row.location,
        state: row.state ?? undefined,
        date: row.event_date,
        startTime: row.start_time.slice(0, 5),
        endTime: row.end_time?.slice(0, 5),
      },
      markNotified: () => db.from('user_events').update({ last_notified_on: today }).eq('id', row.id),
    });
  }

  let sent = 0;
  for (const reminder of pending) {
    const message = reminderMessageFor(reminder.event, daysBetween(today, reminder.event.date));
    if (!message) continue;

    const { data: subs } = await db
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', reminder.userId);
    if (!subs?.length) continue;

    const payload = JSON.stringify({ ...message, url: '/evento', tag: `event-${reminder.key}-${today}` });
    for (const sub of subs) {
      try {
        await webpush.sendNotification(
          { endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } },
          payload,
        );
        sent++;
      } catch (err) {
        const statusCode = (err as { statusCode?: number } | null)?.statusCode;
        if (statusCode === 404 || statusCode === 410) {
          await db.from('push_subscriptions').delete().eq('id', sub.id);
        } else {
          console.error('Erro ao enviar push de lembrete de evento:', err);
        }
      }
    }
    await reminder.markNotified();
  }
  return { sent };
}
