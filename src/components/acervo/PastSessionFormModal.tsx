import { FileText, History, Loader2, Plus, Upload, X } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { DatePicker } from '../DatePicker';
import { PAST_SESSION_ROLES, type NewPastSessionInput, type PastSessionPerson } from '../pastSessions';
import { SelectDropdown } from '../SelectDropdown';
import { formatFileSize } from '../sessions/sessionFiles';
import { buttonClasses } from '../ui/buttonClasses';
import { Modal, ModalHeader } from '../ui/Modal';

export const MAX_SUMMARY_SIZE_BYTES = 50 * 1024 * 1024;
export const SUMMARY_ACCEPT = '.pdf,.doc,.docx,.txt,.md,image/*';

interface PastSessionFormModalProps {
  onSave: (input: NewPastSessionInput, summaryFile?: File) => Promise<void>;
  onClose: () => void;
}

type PersonRow = PastSessionPerson & { key: string };

const labelClass = 'block text-sm font-medium text-gray-700 mb-1';
const inputClass =
  'w-full px-3.5 py-2.5 rounded-xl text-sm border border-gray-200 bg-gray-50 placeholder:text-gray-400 focus-visible:ring-2 focus-visible:ring-primary/30';

const newPerson = (role: PastSessionPerson['role'] = 'Team Leader'): PersonRow => ({
  key: crypto.randomUUID(),
  role,
  names: '',
});

export function PastSessionFormModal({ onSave, onClose }: PastSessionFormModalProps) {
  const [series, setSeries] = useState('');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState('');
  const [people, setPeople] = useState<PersonRow[]>(() => [newPerson()]);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const canSave = !!title.trim() && !!date && !isSaving;

  const pickFile = (picked?: File) => {
    if (!picked) return;
    if (picked.size > MAX_SUMMARY_SIZE_BYTES) {
      setFileError(`Arquivo muito grande (${(picked.size / (1024 * 1024)).toFixed(1)}MB). O limite é 50MB.`);
      return;
    }
    setFileError(null);
    setFile(picked);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    pickFile(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    pickFile(e.dataTransfer.files?.[0]);
  };

  const updatePerson = (key: string, patch: Partial<PastSessionPerson>) =>
    setPeople((prev) => prev.map((p) => (p.key === key ? { ...p, ...patch } : p)));

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave(
        {
          title: title.trim(),
          series: series.trim() || undefined,
          date,
          people: people.filter((p) => p.names.trim()).map(({ role, names }) => ({ role, names: names.trim() })),
        },
        file ?? undefined,
      );
      onClose();
    } catch (err) {
      console.error(err);
      setSaveError('Não foi possível salvar o encontro. Tente novamente.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="past-session-form-heading">
      <ModalHeader
        titleId="past-session-form-heading"
        title="Novo encontro"
        subtitle="Adicione um encontro ao seu Acervo"
        icon={History}
        iconClassName="bg-primary/10 text-primary"
        onClose={onClose}
      />
      <div className="overflow-y-auto p-6 sm:p-8">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="past-session-series" className={labelClass}>
              Série (opcional)
            </label>
            <input
              id="past-session-series"
              type="text"
              maxLength={160}
              value={series}
              onChange={(e) => setSeries(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="past-session-title" className={labelClass}>
              Título *
            </label>
            <input
              id="past-session-title"
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label htmlFor="past-session-date" className={labelClass}>
              Data *
            </label>
            <DatePicker id="past-session-date" value={date} onChange={setDate} />
          </div>

          <fieldset>
            <legend className={labelClass}>Facilitadores</legend>
            <div className="space-y-2">
              {people.map((person, index) => (
                <div key={person.key} className="flex items-start gap-2">
                  <div className="w-36 shrink-0">
                    <SelectDropdown
                      value={person.role}
                      ariaLabel={`Papel da pessoa ${index + 1}`}
                      options={PAST_SESSION_ROLES.map((role) => ({ value: role, label: role }))}
                      onChange={(role) => updatePerson(person.key, { role: role as PastSessionPerson['role'] })}
                    />
                  </div>
                  <input
                    type="text"
                    aria-label={`Nomes da pessoa ${index + 1}`}
                    value={person.names}
                    onChange={(e) => updatePerson(person.key, { names: e.target.value })}
                    className={`${inputClass} flex-1 min-w-0`}
                  />
                  <button
                    type="button"
                    onClick={() => setPeople((prev) => prev.filter((p) => p.key !== person.key))}
                    disabled={people.length === 1}
                    aria-label={`Remover pessoa ${index + 1}`}
                    className="mt-1.5 p-1.5 rounded-lg text-gray-400 hover:text-danger hover:bg-danger/10 disabled:opacity-40 disabled:pointer-events-none shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setPeople((prev) => [...prev, newPerson()])}
              className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
            >
              <Plus aria-hidden="true" className="w-3.5 h-3.5" />
              Adicionar pessoa
            </button>
          </fieldset>

          <div>
            <span className={labelClass}>Resumo do encontro (opcional)</span>
            {file ? (
              <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-gray-50 border border-gray-200">
                <FileText aria-hidden="true" className="w-4 h-4 text-primary shrink-0" />
                <span className="text-xs font-medium text-gray-700 truncate flex-1">{file.name}</span>
                <span className="text-2xs text-gray-400 shrink-0">{formatFileSize(file.size)}</span>
                <button
                  type="button"
                  onClick={() => setFile(null)}
                  aria-label="Remover arquivo do resumo"
                  className="p-1 rounded-lg text-gray-400 hover:text-danger hover:bg-danger/10 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onDragOver={(e) => e.preventDefault()}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                className="w-full border-2 border-dashed border-gray-300 hover:border-primary bg-surface-muted rounded-2xl p-5 text-center transition-colors space-y-2"
              >
                <span className="w-10 h-10 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
                  <Upload aria-hidden="true" className="w-5 h-5" />
                </span>
                <span className="block text-sm font-semibold text-gray-800">Arraste ou clique para anexar</span>
                <span className="block text-2xs text-gray-400">PDF, Word, texto ou imagem até 50MB</span>
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept={SUMMARY_ACCEPT}
              onChange={handleFileChange}
              className="hidden"
              aria-label="Arquivo do resumo"
            />
            {fileError && (
              <p role="alert" className="mt-2 text-xs font-semibold text-danger-600">
                {fileError}
              </p>
            )}
          </div>

          {saveError && (
            <p
              role="alert"
              className="text-xs font-semibold text-danger-600 bg-danger/10 border border-danger/20 rounded-xl px-3.5 py-2.5"
            >
              {saveError}
            </p>
          )}

          <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
            <button type="button" onClick={onClose} className={buttonClasses({ variant: 'ghost' })}>
              Cancelar
            </button>
            <button type="submit" disabled={!canSave} className={buttonClasses({ variant: 'primary' })}>
              {isSaving && <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />}
              {isSaving ? (file ? 'Enviando...' : 'Salvando...') : 'Salvar'}
            </button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
