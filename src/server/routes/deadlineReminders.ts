import * as webpush from 'web-push';
import {
  addDays,
  DEADLINE_REMINDER_DAYS,
  deadlineReminderMessage,
  shouldRemindDeadline,
} from '../../shared/deadlineReminders.js';
import { daysBetween, todayInSaoPaulo } from '../../shared/inPersonEvent.js';
import { adminClient, hasVapidKeys } from '../config.js';

interface UserDeadline {
  id: string;
  title: string;
  daysLeft: number;
}

export async function runDeadlineReminderPushScan(now: Date = new Date()) {
  if (!adminClient || !hasVapidKeys) return { sent: 0 };
  const db = adminClient;
  const today = todayInSaoPaulo(now);
  const lastDay = addDays(today, Math.max(...DEADLINE_REMINDER_DAYS));

  const { data: rows, error } = await db
    .from('program_deadlines')
    .select('id, user_id, title, date, last_notified_on')
    .eq('is_completed', false)
    .gte('date', today)
    .lte('date', lastDay);
  if (error) {
    console.error('Erro ao buscar prazos para lembrete:', error);
    return { sent: 0 };
  }

  const byUser = new Map<string, UserDeadline[]>();
  for (const row of rows ?? []) {
    if (row.last_notified_on === today) continue;
    const daysLeft = daysBetween(today, row.date);
    if (!shouldRemindDeadline(daysLeft)) continue;
    const list = byUser.get(row.user_id) ?? [];
    list.push({ id: row.id, title: row.title, daysLeft });
    byUser.set(row.user_id, list);
  }

  let sent = 0;
  for (const [userId, deadlines] of byUser) {
    const message = deadlineReminderMessage(deadlines);
    if (!message) continue;

    const { data: subs } = await db
      .from('push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', userId);
    if (!subs?.length) continue;

    const payload = JSON.stringify({ ...message, url: '/prazos', tag: `deadlines-${today}` });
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
          console.error('Erro ao enviar push de lembrete de prazo:', err);
        }
      }
    }
    await db
      .from('program_deadlines')
      .update({ last_notified_on: today })
      .in(
        'id',
        deadlines.map((d) => d.id),
      );
  }
  return { sent };
}
