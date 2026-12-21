import { describe, expect, it } from 'vitest';
import { addDays, deadlineReminderMessage, shouldRemindDeadline } from './deadlineReminders';

describe('deadlineReminders', () => {
  it('adds calendar days across month and year boundaries', () => {
    expect(addDays('2026-12-30', 3)).toBe('2027-01-02');
    expect(addDays('2026-02-27', 1)).toBe('2026-02-28');
  });

  it('reminds 3 days before, the day before and on the day', () => {
    expect([0, 1, 2, 3, 4, -1].filter(shouldRemindDeadline)).toEqual([0, 1, 3]);
  });

  it('builds a message for a single deadline', () => {
    expect(deadlineReminderMessage([{ title: 'Post do mês', daysLeft: 1 }])).toEqual({
      title: '📌 Prazo amanhã: Post do mês',
      body: 'Não deixe para a última hora. Confira os detalhes na aba Prazos.',
    });
    expect(deadlineReminderMessage([{ title: 'Desafio', daysLeft: 0 }])?.title).toBe('📌 Prazo hoje: Desafio');
    expect(deadlineReminderMessage([{ title: 'Sessão', daysLeft: 3 }])?.title).toBe('📌 Prazo em 3 dias: Sessão');
  });

  it('groups several deadlines into one notification, soonest first', () => {
    expect(
      deadlineReminderMessage([
        { title: 'A', daysLeft: 3 },
        { title: 'B', daysLeft: 0 },
        { title: 'C', daysLeft: 1 },
      ]),
    ).toEqual({
      title: '📌 3 prazos chegando, 1 vence hoje',
      body: 'B (hoje) · C (amanhã) · A (em 3 dias).',
    });
  });

  it('caps the list and says how many more there are', () => {
    const many = ['A', 'B', 'C', 'D', 'E'].map((title) => ({ title, daysLeft: 1 }));
    expect(deadlineReminderMessage(many)?.body).toBe('A (amanhã) · B (amanhã) · C (amanhã) e mais 2.');
  });

  it('ignores deadlines outside the reminder days', () => {
    expect(deadlineReminderMessage([{ title: 'Longe', daysLeft: 2 }])).toBeNull();
    expect(deadlineReminderMessage([])).toBeNull();
  });
});
