import { CalendarPlus } from 'lucide-react';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { UserEventInput } from '../../services/storage/eventAttendance';
import { BRAZILIAN_STATES, todayInSaoPaulo } from '../../shared/inPersonEvent';
import { DatePicker } from '../DatePicker';
import { TimePicker } from '../TimePicker';
import { Button } from '../ui/Button';
import { Modal, ModalFooter, ModalHeader } from '../ui/Modal';

interface UserEventFormModalProps {
  isSaving: boolean;
  onSubmit: (input: UserEventInput) => void;
  onClose: () => void;
}

const labelClass = 'block text-sm font-medium text-gray-700 mb-1.5';
const inputClass =
  'w-full px-3.5 py-2.5 rounded-xl text-sm border border-gray-200 bg-surface-muted placeholder:text-gray-400 focus:outline-none focus:bg-white focus:border-primary focus-visible:ring-2 focus-visible:ring-primary/20 transition-colors';

export function UserEventFormModal({ isSaving, onSubmit, onClose }: UserEventFormModalProps) {
  const titleRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<UserEventInput>({
    title: '',
    location: '',
    state: '',
    date: '',
    startTime: '',
    endTime: '',
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    titleRef.current?.focus();
  }, []);

  const set = (patch: Partial<UserEventInput>) => setForm((f) => ({ ...f, ...patch }));
  const canSubmit = Boolean(form.title.trim() && form.location.trim() && form.state && form.date && form.startTime);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (form.date < todayInSaoPaulo()) {
      setError('Escolha uma data de hoje em diante.');
      return;
    }
    if (form.endTime && form.endTime <= form.startTime) {
      setError('O término precisa ser depois do início.');
      return;
    }
    setError(null);
    onSubmit(form);
  };

  return (
    <Modal onClose={onClose} labelledBy="user-event-form-heading">
      <ModalHeader
        titleId="user-event-form-heading"
        title="Novo evento"
        subtitle="Receba a contagem regressiva e um alerta no dia"
        icon={CalendarPlus}
        onClose={onClose}
      />

      <form onSubmit={handleSubmit} className="flex flex-col min-h-0 flex-1">
        <div className="flex-1 overflow-y-auto overscroll-contain px-6 py-5 space-y-5">
          <div>
            <label htmlFor="user-event-title" className={labelClass}>
              Nome do evento <span className="text-danger-600">*</span>
            </label>
            <input
              ref={titleRef}
              id="user-event-title"
              type="text"
              required
              maxLength={120}
              value={form.title}
              onChange={(e) => set({ title: e.target.value })}
              className={inputClass}
            />
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="flex-1 min-w-0">
              <label htmlFor="user-event-location" className={labelClass}>
                Localização <span className="text-danger-600">*</span>
              </label>
              <input
                id="user-event-location"
                type="text"
                required
                maxLength={200}
                value={form.location}
                onChange={(e) => set({ location: e.target.value })}
                className={inputClass}
              />
            </div>
            <div className="sm:w-40">
              <label htmlFor="user-event-state" className={labelClass}>
                Estado <span className="text-danger-600">*</span>
              </label>
              <select
                id="user-event-state"
                required
                value={form.state}
                onChange={(e) => set({ state: e.target.value })}
                className={inputClass}
              >
                <option value="" disabled>
                  UF
                </option>
                {BRAZILIAN_STATES.map(({ uf, name }) => (
                  <option key={uf} value={uf}>
                    {uf} — {name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="user-event-date" className={labelClass}>
              Dia <span className="text-danger-600">*</span>
            </label>
            <DatePicker id="user-event-date" value={form.date} onChange={(date) => set({ date })} />
          </div>

          <fieldset>
            <legend className={labelClass}>
              Horário <span className="text-danger-600">*</span>
            </legend>
            <div className="flex items-end gap-2">
              <div className="flex-1 min-w-0">
                <label htmlFor="user-event-start" className="block text-xs text-gray-500 mb-1">
                  Início
                </label>
                <TimePicker
                  id="user-event-start"
                  value={form.startTime}
                  onChange={(startTime) =>
                    set({
                      startTime,
                      endTime: form.endTime && form.endTime <= startTime ? '' : form.endTime,
                    })
                  }
                />
              </div>
              <span aria-hidden="true" className="pb-2.5 text-sm font-medium text-gray-400">
                às
              </span>
              <div className="flex-1 min-w-0">
                <label htmlFor="user-event-end" className="block text-xs text-gray-500 mb-1">
                  Término <span className="text-gray-400">(opcional)</span>
                </label>
                <TimePicker
                  id="user-event-end"
                  value={form.endTime ?? ''}
                  onChange={(endTime) => set({ endTime })}
                  after={form.startTime || undefined}
                  clearable
                />
              </div>
            </div>
          </fieldset>

          {error && (
            <p role="alert" className="text-sm text-danger-600">
              {error}
            </p>
          )}
        </div>

        <ModalFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancelar
          </Button>
          <Button type="submit" variant="primary" loading={isSaving} disabled={!canSubmit}>
            Criar evento
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
