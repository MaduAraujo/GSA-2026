const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const WEEKDAYS_SHORT = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const WEEKDAYS_LONG = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export type EventDateTileTone = 'upcoming' | 'today' | 'past';

const TONE_CLASSES: Record<EventDateTileTone, string> = {
  upcoming: 'bg-primary/10 text-primary',
  today: 'bg-primary text-white shadow-sm',
  past: 'bg-gray-200/70 dark:bg-gray-800 text-gray-500 dark:text-gray-400',
};

export function EventDateTile({ date, tone }: { date: string; tone: EventDateTileTone }) {
  const [y = 0, m = 1, d = 1] = date.split('-').map(Number);
  const weekdayIndex = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  const day = String(d).padStart(2, '0');
  const month = String(m).padStart(2, '0');

  return (
    <time
      dateTime={date}
      className={`flex w-16 shrink-0 flex-col items-center justify-center self-start rounded-xl py-2.5 ${TONE_CLASSES[tone]}`}
    >
      <span aria-hidden="true" className="text-2xs font-bold uppercase tracking-wide">
        {MONTHS[m - 1]}
      </span>
      <span aria-hidden="true" className="text-2xl font-extrabold leading-tight tabular-nums">
        {day}
      </span>
      <span aria-hidden="true" className="text-2xs font-medium capitalize opacity-80">
        {WEEKDAYS_SHORT[weekdayIndex]}
      </span>
      <span className="sr-only">{`${WEEKDAYS_LONG[weekdayIndex]}, ${day}/${month}`}</span>
    </time>
  );
}
