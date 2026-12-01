export interface ReminderEvent {
  title: string;
  location: string;
  state?: string;
  date: string;
  startTime: string;
  endTime?: string;
}

export const BRAZILIAN_STATES = [
  { uf: 'AC', name: 'Acre' },
  { uf: 'AL', name: 'Alagoas' },
  { uf: 'AP', name: 'Amapá' },
  { uf: 'AM', name: 'Amazonas' },
  { uf: 'BA', name: 'Bahia' },
  { uf: 'CE', name: 'Ceará' },
  { uf: 'DF', name: 'Distrito Federal' },
  { uf: 'ES', name: 'Espírito Santo' },
  { uf: 'GO', name: 'Goiás' },
  { uf: 'MA', name: 'Maranhão' },
  { uf: 'MT', name: 'Mato Grosso' },
  { uf: 'MS', name: 'Mato Grosso do Sul' },
  { uf: 'MG', name: 'Minas Gerais' },
  { uf: 'PA', name: 'Pará' },
  { uf: 'PB', name: 'Paraíba' },
  { uf: 'PR', name: 'Paraná' },
  { uf: 'PE', name: 'Pernambuco' },
  { uf: 'PI', name: 'Piauí' },
  { uf: 'RJ', name: 'Rio de Janeiro' },
  { uf: 'RN', name: 'Rio Grande do Norte' },
  { uf: 'RS', name: 'Rio Grande do Sul' },
  { uf: 'RO', name: 'Rondônia' },
  { uf: 'RR', name: 'Roraima' },
  { uf: 'SC', name: 'Santa Catarina' },
  { uf: 'SP', name: 'São Paulo' },
  { uf: 'SE', name: 'Sergipe' },
  { uf: 'TO', name: 'Tocantins' },
] as const;

export function eventPlaceLabel(event: Pick<ReminderEvent, 'location' | 'state'>): string {
  return event.state ? `${event.location} — ${event.state}` : event.location;
}

export function eventTimeLabel(event: Pick<ReminderEvent, 'startTime' | 'endTime'>): string {
  return event.endTime ? `${event.startTime} às ${event.endTime}` : event.startTime;
}

export const EVENT_TIME_ZONE = 'America/Sao_Paulo';

export function todayInSaoPaulo(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: EVENT_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function daysBetween(today: string, target: string): number {
  const toUtc = (d: string) => {
    const [y = 0, m = 1, day = 1] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((toUtc(target) - toUtc(today)) / 86_400_000);
}

export function daysUntilEventDay(date: string, now: Date = new Date()): number {
  return daysBetween(todayInSaoPaulo(now), date);
}

const WEEKDAYS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function eventDayLabel(date: string): string {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
  const weekday = WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
  return `${weekday}, ${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}`;
}

export function countdownLabel(daysLeft: number): string {
  if (daysLeft === 0) return 'É hoje!';
  if (daysLeft === 1) return 'Falta 1 dia';
  if (daysLeft > 1) return `Faltam ${daysLeft} dias`;
  return 'Evento encerrado';
}

export function reminderMessageFor(event: ReminderEvent, daysLeft: number): { title: string; body: string } | null {
  if (daysLeft < 0) return null;
  if (daysLeft === 0) {
    return {
      title: `📍 É hoje! ${event.title}`,
      body: event.endTime
        ? `Das ${eventTimeLabel(event)} em ${eventPlaceLabel(event)}. Bom evento!`
        : `Começa às ${event.startTime} em ${eventPlaceLabel(event)}. Bom evento!`,
    };
  }
  return {
    title: `⏳ ${countdownLabel(daysLeft)} para ${event.title}`,
    body: `${eventDayLabel(event.date)}, ${event.endTime ? 'das' : 'às'} ${eventTimeLabel(event)} — ${eventPlaceLabel(event)}.`,
  };
}

function addOneHour(time: string): string {
  const [h = 0, m = 0] = time.split(':').map(Number);
  return `${String(Math.min(h + 1, 23)).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function googleCalendarUrlFor(event: ReminderEvent): string {
  const compact = event.date.replaceAll('-', '');
  const time = (t: string) => t.replace(':', '') + '00';
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title,
    dates: `${compact}T${time(event.startTime)}/${compact}T${time(event.endTime ?? addOneHour(event.startTime))}`,
    ctz: EVENT_TIME_ZONE,
    location: eventPlaceLabel(event),
    details: 'Criado pelo Hub GSA.',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}
