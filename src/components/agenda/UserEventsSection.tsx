import { useState } from 'react';
import { CalendarPlus, Clock, MapPin, Plus, Trash2 } from 'lucide-react';
import { useConfirm } from '../../app/ConfirmProvider';
import { useToast } from '../../app/ToastProvider';
import type { UserEvent } from '../../services/storage/eventAttendance';
import {
  countdownLabel,
  daysUntilEventDay,
  eventDayLabel,
  eventPlaceLabel,
  eventTimeLabel,
  googleCalendarUrlFor,
} from '../../shared/inPersonEvent';
import { errorMessage } from '../../utils/errors';
import { Button } from '../ui/Button';
import { PushReminderButton } from './PushReminderControls';
import { usePushReminders } from './usePushReminders';
import { UserEventFormModal } from './UserEventFormModal';
import { useCreateUserEvent, useDeleteUserEvent, useUserEvents } from './useEventAttendance';

function UserEventCard({
  event,
  onDelete,
  isDeleting,
  push,
}: {
  event: UserEvent;
  onDelete: () => void;
  isDeleting: boolean;
  push: ReturnType<typeof usePushReminders>;
}) {
  const daysLeft = daysUntilEventDay(event.date);
  const past = daysLeft < 0;
  return (
    <li
      className={`rounded-2xl border p-4 ${
        past
          ? 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 opacity-70'
          : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-semibold text-gray-900 dark:text-gray-100 wrap-break-word">{event.title}</h3>
          <p className="mt-1 flex items-start gap-2 text-sm text-gray-600 dark:text-gray-400">
            <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
            <span className="wrap-break-word">{eventPlaceLabel(event)}</span>
          </p>
          <p className="mt-1 flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-primary" />
            {eventDayLabel(event.date)} · {eventTimeLabel(event)}
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-bold ${
            daysLeft === 0 ? 'bg-primary text-white' : past ? 'bg-gray-200 text-gray-600' : 'bg-primary/10 text-primary'
          }`}
        >
          {countdownLabel(daysLeft)}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {!past && (
          <a
            href={googleCalendarUrlFor(event)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-gray-200 dark:border-gray-800 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-200 hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"
          >
            <CalendarPlus aria-hidden="true" className="h-3.5 w-3.5" />
            Google Agenda
          </a>
        )}
        {!past && <PushReminderButton {...push} />}
        <Button
          variant="ghost"
          size="sm"
          icon={<Trash2 aria-hidden="true" className="h-4 w-4" />}
          aria-label={`Excluir ${event.title}`}
          loading={isDeleting}
          onClick={onDelete}
        />
      </div>
    </li>
  );
}

export function UserEventsSection() {
  const toast = useToast();
  const confirm = useConfirm();
  const events = useUserEvents();
  const createEvent = useCreateUserEvent();
  const deleteEvent = useDeleteUserEvent();
  const [isFormOpen, setIsFormOpen] = useState(false);
  const push = usePushReminders();

  const list = events.data ?? [];
  const upcoming = list.filter((e) => daysUntilEventDay(e.date) >= 0);
  const past = list.filter((e) => daysUntilEventDay(e.date) < 0).reverse();

  const handleDelete = async (event: UserEvent) => {
    const confirmed = await confirm({
      title: 'Excluir evento?',
      description: `Você vai excluir "${event.title}". Esta ação não pode ser desfeita.`,
    });
    if (!confirmed) return;
    deleteEvent.mutate(event.id, {
      onSuccess: () => toast.show({ tone: 'success', message: 'Evento excluído.' }),
      onError: (err) => toast.show({ tone: 'error', message: errorMessage(err, 'Não foi possível excluir.') }),
    });
  };

  return (
    <section aria-labelledby="user-events-heading" className="mt-10">
      <div className="flex items-center justify-between gap-3">
        <h2 id="user-events-heading" className="text-lg font-bold text-gray-900 dark:text-gray-100">
          Meus eventos
        </h2>
        <Button
          variant="primary"
          size="sm"
          icon={<Plus aria-hidden="true" className="h-4 w-4" />}
          onClick={() => setIsFormOpen(true)}
        >
          Criar evento
        </Button>
      </div>

      {events.isPending ? (
        <p className="mt-4 text-sm text-gray-600 dark:text-gray-400">Carregando…</p>
      ) : list.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 px-4 py-6 text-center text-sm text-gray-600 dark:text-gray-400">
          Você ainda não criou eventos.
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {[...upcoming, ...past].map((event) => (
            <UserEventCard
              key={event.id}
              event={event}
              onDelete={() => handleDelete(event)}
              push={push}
              isDeleting={deleteEvent.isPending && deleteEvent.variables === event.id}
            />
          ))}
        </ul>
      )}

      {isFormOpen && (
        <UserEventFormModal
          isSaving={createEvent.isPending}
          onClose={() => setIsFormOpen(false)}
          onSubmit={(input) =>
            createEvent.mutate(input, {
              onSuccess: () => {
                setIsFormOpen(false);
                toast.show({ tone: 'success', message: `Evento "${input.title.trim()}" criado!` });
              },
              onError: (err) =>
                toast.show({ tone: 'error', message: errorMessage(err, 'Não foi possível criar o evento.') }),
            })
          }
        />
      )}
    </section>
  );
}
