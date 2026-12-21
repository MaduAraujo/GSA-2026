export const DEADLINE_REMINDER_DAYS = [3, 1, 0] as const;

export interface ReminderDeadline {
  title: string;
  daysLeft: number;
}

export function addDays(isoDate: string, days: number): string {
  const [y = 0, m = 1, d = 1] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

export function shouldRemindDeadline(daysLeft: number): boolean {
  return (DEADLINE_REMINDER_DAYS as readonly number[]).includes(daysLeft);
}

function whenLabel(daysLeft: number): string {
  if (daysLeft === 0) return 'hoje';
  if (daysLeft === 1) return 'amanhã';
  return `em ${daysLeft} dias`;
}

export function deadlineReminderMessage(deadlines: ReminderDeadline[]): { title: string; body: string } | null {
  const due = deadlines.filter((d) => shouldRemindDeadline(d.daysLeft)).sort((a, b) => a.daysLeft - b.daysLeft);
  const first = due[0];
  if (!first) return null;

  if (due.length === 1) {
    return {
      title: `📌 Prazo ${whenLabel(first.daysLeft)}: ${first.title}`,
      body:
        first.daysLeft === 0
          ? 'A entrega vence hoje. Marque como concluída quando terminar.'
          : 'Não deixe para a última hora. Confira os detalhes na aba Prazos.',
    };
  }

  const today = due.filter((d) => d.daysLeft === 0).length;
  const titles = due.map((d) => `${d.title} (${whenLabel(d.daysLeft)})`);
  const shown = titles.slice(0, 3).join(' · ');
  const extra = titles.length > 3 ? ` e mais ${titles.length - 3}` : '';
  return {
    title: today > 0 ? `📌 ${due.length} prazos chegando, ${today} vence hoje` : `📌 ${due.length} prazos chegando`,
    body: `${shown}${extra}.`,
  };
}
