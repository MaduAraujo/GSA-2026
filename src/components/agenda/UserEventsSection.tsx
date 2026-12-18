import { useState } from 'react';
import { CalendarPlus, Clock, MapPin, Plus, Trash2 } from 'lucide-react';
import { useConfirm } from '../../app/ConfirmProvider';
import { useToast } from '../../app/ToastProvider';
import type { UserEvent } from '../../services/storage/eventAttendance';
import {
  countdownLabel,
  daysUntilEventDay,
  eventPlaceLabel,
  eventTimeLabel,
  googleCalendarUrlFor,
} from '../../shared/inPersonEvent';
import { errorMessage } from '../../utils/errors';
import { Button } from '../ui/Button';
import { EventDateTile } from '../ui/EventDateTile';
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
  const today = daysLeft === 0;
  const place = eventPlaceLabel(event);

  return (
    <li
      className={`group flex flex-col overflow-hidden rounded-2xl border transition-all duration-200 ${
        past
          ? 'border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-900/60'
          : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md'
      }`}
    >
      <div className="flex gap-4 p-4">
        <EventDateTile date={event.date} tone={today ? 'today' : past ? 'past' : 'upcoming'} />

        <div className="min-w-0 flex-1">
          <span
            className={`inline-flex rounded-full px-2 py-0.5 text-2xs font-bold ${
              today
                ? 'bg-primary text-white'
                : past
                  ? 'bg-gray-200 dark:bg-gray-800 text-gray-600 dark:text-gray-400'
                  : 'bg-success/10 text-success-800 dark:text-success'
            }`}
          >
            {countdownLabel(daysLeft)}
          </span>
          <h3
            className={`mt-1.5 font-semibold leading-snug wrap-break-word ${
              past ? 'text-gray-600 dark:text-gray-400' : 'text-gray-900 dark:text-gray-100'
            }`}
          >
            {event.title}
          </h3>
          <ul className="mt-2 space-y-1.5 text-sm text-gray-600 dark:text-gray-400">
            <li className="flex items-center gap-2">
              <Clock aria-hidden="true" className="h-4 w-4 shrink-0 text-gray-400" />
              <span className="tabular-nums">{eventTimeLabel(event)}</span>
            </li>
            <li className="flex items-start gap-2">
              <MapPin aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0 text-gray-400" />
              <span title={place} className="line-clamp-2 wrap-break-word">
                {place}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="mt-auto flex items-center gap-1.5 border-t border-gray-100 dark:border-gray-800 px-4 py-2">
        {!past && (
          <a
            href={googleCalendarUrlFor(event)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-primary hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-primary"
          >
            <CalendarPlus aria-hidden="true" className="h-3.5 w-3.5" />
            Google Agenda
          </a>
        )}
        {!past && <PushReminderButton {...push} />}
        <div className="ml-auto">
          <Button
            variant="ghost"
            size="sm"
            icon={<Trash2 aria-hidden="true" className="h-4 w-4" />}
            aria-label={`Excluir ${event.title}`}
            title="Excluir evento"
            loading={isDeleting}
            onClick={onDelete}
          />
        </div>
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
