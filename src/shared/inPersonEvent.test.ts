import { describe, expect, it } from 'vitest';
import {
  countdownLabel,
  daysBetween,
  daysUntilEventDay,
  eventDayLabel,
  eventPlaceLabel,
  eventTimeLabel,
  googleCalendarUrlFor,
  reminderMessageFor,
  todayInSaoPaulo,
} from './inPersonEvent';

describe('inPersonEvent', () => {
  it('computes today in São Paulo time, not UTC', () => {
    expect(todayInSaoPaulo(new Date('2026-12-02T02:00:00Z'))).toBe('2026-12-01');
    expect(todayInSaoPaulo(new Date('2026-12-02T03:00:00Z'))).toBe('2026-12-02');
  });

  it('counts calendar days between dates', () => {
    expect(daysBetween('2026-12-01', '2026-12-05')).toBe(4);
    expect(daysBetween('2026-12-05', '2026-12-05')).toBe(0);
    expect(daysBetween('2026-12-07', '2026-12-05')).toBe(-2);
    expect(daysUntilEventDay('2026-12-06', new Date('2026-12-01T15:00:00Z'))).toBe(5);
  });

  it('labels the countdown', () => {
    expect(countdownLabel(4)).toBe('Faltam 4 dias');
    expect(countdownLabel(1)).toBe('Falta 1 dia');
    expect(countdownLabel(0)).toBe('É hoje!');
    expect(countdownLabel(-1)).toBe('Evento encerrado');
  });

  const event = { title: 'Meetup de IA', location: 'Auditório B', date: '2026-12-05', startTime: '19:00' };

  it('labels any date with its weekday', () => {
    expect(eventDayLabel('2026-12-05')).toBe('Sábado, 05/12');
    expect(eventDayLabel('2026-12-03')).toBe('Quinta, 03/12');
  });

  it('builds the push message for countdown and event day', () => {
    expect(reminderMessageFor(event, 3)?.title).toBe('⏳ Faltam 3 dias para Meetup de IA');
    expect(reminderMessageFor(event, 3)?.body).toContain('Sábado, 05/12, às 19:00');
    expect(reminderMessageFor(event, 0)?.title).toBe('📍 É hoje! Meetup de IA');
    expect(reminderMessageFor(event, -1)).toBeNull();
  });

  it('builds a Google Calendar link with a default one-hour duration', () => {
    const url = new URL(googleCalendarUrlFor(event));
    expect(url.searchParams.get('text')).toBe('Meetup de IA');
    expect(url.searchParams.get('dates')).toBe('20261205T190000/20261205T200000');
    expect(url.searchParams.get('ctz')).toBe('America/Sao_Paulo');
  });

  it('appends the UF to the location when present', () => {
    expect(eventPlaceLabel({ location: 'Auditório B', state: 'SP' })).toBe('Auditório B — SP');
    expect(eventPlaceLabel({ location: 'Auditório B' })).toBe('Auditório B');
    const url = new URL(
      googleCalendarUrlFor({
        title: 'X',
        location: 'Auditório B',
        state: 'RJ',
        date: '2026-12-05',
        startTime: '19:00',
      }),
    );
    expect(url.searchParams.get('location')).toBe('Auditório B — RJ');
  });

  it('formats an optional time range', () => {
    const ranged = { title: 'Oficina', location: 'Sala 3', date: '2026-12-05', startTime: '13:00', endTime: '16:00' };
    expect(eventTimeLabel(ranged)).toBe('13:00 às 16:00');
    expect(eventTimeLabel({ startTime: '13:00' })).toBe('13:00');
    expect(reminderMessageFor(ranged, 2)?.body).toContain('das 13:00 às 16:00');
    expect(reminderMessageFor(ranged, 0)?.body).toContain('Das 13:00 às 16:00');
    expect(new URL(googleCalendarUrlFor(ranged)).searchParams.get('dates')).toBe('20261205T130000/20261205T160000');
  });
});
