import React, { useRef, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Eye,
  History,
  Loader2,
  Plus,
  PlusCircle,
  Trash2,
  Upload,
  UserRound,
  Users,
} from 'lucide-react';
import { useNavigate } from 'react-router';
import { useConfirm } from '../app/ConfirmProvider';
import { useToast } from '../app/ToastProvider';
import { useCollection, useCollectionMutation } from '../data/queries';
import { TAB_PATHS } from '../routes';
import { SupabaseStorageService as Storage } from '../services/supabaseStorage';
import type { SessionSummary } from '../types';
import { ActionMenu } from './ActionMenu';
import { MAX_SUMMARY_SIZE_BYTES, PastSessionFormModal, SUMMARY_ACCEPT } from './acervo/PastSessionFormModal';
import { mergePastSessions, type NewPastSessionInput, type PastSession } from './pastSessions';
import { pastSessionType } from './sessions/sessionView';
import { buttonClasses } from './ui/buttonClasses';
import { PageIntro } from './ui/PageIntro';

interface SummaryActionProps {
  session: PastSession;
  summary?: SessionSummary;
  isLoading: boolean;
  onUpload: (sessionId: string, file: File) => Promise<void>;
}

const SummaryAction: React.FC<SummaryActionProps> = ({ session, summary, isLoading, onUpload }) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (isLoading) {
    return (
      <span
        role="status"
        aria-label="Carregando resumo"
        className="block shrink-0 h-9 w-9 sm:w-32 rounded-full bg-gray-200 dark:bg-gray-700 animate-pulse"
      />
    );
  }

  if (summary) {
    return summary.url ? (
      <a
        href={summary.url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Ver resumo"
        title="Ver resumo"
        className="inline-flex shrink-0 items-center gap-2 rounded-full bg-primary p-2.5 sm:px-4 sm:py-2 text-sm font-semibold text-white shadow-sm hover:bg-primary-700 transition-colors"
      >
        <Eye aria-hidden="true" className="h-4 w-4" />
        <span className="hidden sm:inline">Ver resumo</span>
      </a>
    ) : null;
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setError(null);
    if (file.size > MAX_SUMMARY_SIZE_BYTES) {
      setError(`Arquivo muito grande (${(file.size / (1024 * 1024)).toFixed(1)}MB). O limite é 50MB.`);
      return;
    }

    setIsUploading(true);
    try {
      await onUpload(session.id, file);
    } catch {
      setError('Não foi possível enviar o resumo. Tente novamente.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="flex shrink-0 flex-col items-end">
      <input
        ref={inputRef}
        type="file"
        accept={SUMMARY_ACCEPT}
        onChange={handleFileChange}
        className="hidden"
        aria-label={`Arquivo do resumo de ${session.title}`}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={isUploading}
        aria-label={isUploading ? 'Enviando...' : 'Enviar resumo'}
        title="Enviar resumo"
        className="inline-flex items-center gap-2 rounded-full border border-primary p-2.5 sm:px-4 sm:py-2 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-60 disabled:cursor-wait transition-colors"
      >
        {isUploading ? (
          <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
        ) : (
          <Upload aria-hidden="true" className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">{isUploading ? 'Enviando...' : 'Enviar resumo'}</span>
      </button>
      {error && (
        <p role="alert" className="mt-2 max-w-48 text-right text-xs text-danger">
          {error}
        </p>
      )}
    </div>
  );
};

interface PastSessionsListProps {
  summaries: SessionSummary[];
  isLoading: boolean;
  onUpload: (sessionId: string, file: File) => Promise<void>;
  customSessions?: PastSession[];
  onCreate?: (input: NewPastSessionInput, summaryFile?: File) => Promise<void>;
  onDelete?: (session: PastSession) => void;
  registeredRecords?: Map<string, string>;
  onRegister?: (pastSessionId: string) => void;
  onOpenRecord?: (recordId: string) => void;
}

const RecordAction: React.FC<{
  session: PastSession;
  recordId?: string;
  onRegister?: (pastSessionId: string) => void;
  onOpenRecord?: (recordId: string) => void;
}> = ({ session, recordId, onRegister, onOpenRecord }) => {
  if (recordId && onOpenRecord) {
    return (
      <button
        type="button"
        onClick={() => onOpenRecord(recordId)}
        className="inline-flex items-center gap-1.5 rounded-full bg-success/10 px-3 py-1.5 text-xs font-semibold text-success-700 hover:bg-success/15 transition-colors"
      >
        <CheckCircle2 aria-hidden="true" className="h-3.5 w-3.5" />
        Registrado · ver registro
      </button>
    );
  }
  if (!onRegister) return null;
  return (
    <button
      type="button"
      onClick={() => onRegister(session.id)}
      aria-label={`Registrar presença em ${session.title}`}
      className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 dark:border-gray-700 px-3 py-1.5 text-xs font-semibold text-gray-700 dark:text-gray-300 hover:border-success hover:text-success-700 transition-colors"
    >
      <PlusCircle aria-hidden="true" className="h-3.5 w-3.5" />
      Registrar presença
    </button>
  );
};

export const PastSessionsList: React.FC<PastSessionsListProps> = ({
  summaries,
  isLoading,
  onUpload,
  customSessions,
  onCreate,
  onDelete,
  registeredRecords,
  onRegister,
  onOpenRecord,
}) => {
  const summaryBySession = new Map(summaries.map((s) => [s.sessionId, s]));
  const sessions = mergePastSessions(customSessions);
  const [isCreating, setIsCreating] = useState(false);

  return (
    <section
      aria-labelledby="past-sessions-heading"
      className="max-w-4xl mx-auto rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-8 sm:p-12"
    >
      <PageIntro
        icon={History}
        headingId="past-sessions-heading"
        title="Revisite os momentos da jornada"
        description="Aqui ficam reunidos os encontros que já aconteceram ao longo do programa. Consulte a data, conheça os facilitadores e guarde o seu resumo de cada encontro para retomar os principais aprendizados sempre que quiser."
        descriptionAlign="left"
      />

      {onCreate && (
        <div className="mt-8 flex justify-end">
          <button type="button" onClick={() => setIsCreating(true)} className={buttonClasses({ variant: 'primary' })}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            Novo encontro
          </button>
        </div>
      )}

      <ol className="mt-10 space-y-3">
        {sessions.map((session) => (
          <li
            key={session.id}
            className="rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                {session.series && <p className="mb-1 text-xs font-semibold text-primary">{session.series}</p>}
                <h2 className="text-lg font-semibold text-gray-900 dark:text-gray-100">{session.title}</h2>
                {session.custom && (
                  <span className="mt-1 inline-block rounded-full bg-gray-200 dark:bg-gray-700 px-2 py-0.5 text-2xs font-semibold text-gray-600 dark:text-gray-300">
                    Adicionado por você
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-start gap-1">
                <SummaryAction
                  session={session}
                  summary={summaryBySession.get(session.id)}
                  isLoading={isLoading}
                  onUpload={onUpload}
                />
                {session.custom && onDelete && (
                  <ActionMenu
                    label={`Ações de ${session.title}`}
                    items={[{ label: 'Excluir', icon: Trash2, onSelect: () => onDelete(session), tone: 'danger' }]}
                  />
                )}
              </div>
            </div>

            <dl className="mt-3 space-y-1.5 text-sm text-gray-600 dark:text-gray-400">
              <div className="flex items-center gap-2">
                <dt>
                  <CalendarDays aria-hidden="true" className="h-4 w-4 text-gray-400" />
                  <span className="sr-only">Data</span>
                </dt>
                <dd>{session.date}</dd>
              </div>
              {session.people.map(({ role, names }) => {
                const Icon = role.startsWith('Team Leader') ? Users : UserRound;
                return (
                  <div key={role} className="flex flex-wrap items-start gap-x-2">
                    <dt className="flex shrink-0 items-center gap-2 font-medium text-gray-700 dark:text-gray-300">
                      <Icon aria-hidden="true" className="h-4 w-4 text-gray-400" />
                      {role}:
                    </dt>
                    <dd className="basis-full pl-6 sm:basis-auto sm:flex-1 sm:pl-0">{names}</dd>
                  </div>
                );
              })}
            </dl>

            {(onRegister || onOpenRecord) && (
              <div className="mt-4">
                <RecordAction
                  session={session}
                  recordId={registeredRecords?.get(session.id)}
                  onRegister={onRegister}
                  onOpenRecord={onOpenRecord}
                />
              </div>
            )}
          </li>
        ))}
      </ol>

      {isCreating && onCreate && <PastSessionFormModal onSave={onCreate} onClose={() => setIsCreating(false)} />}
    </section>
  );
};

export const PastSessionsPage: React.FC = () => {
  const summaries = useCollection('sessionSummaries');
  const uploadSummary = useCollectionMutation(['sessionSummaries'], Storage.uploadSessionSummary);
  const customSessions = useCollection('userPastSessions');
  const createSession = useCollectionMutation(['userPastSessions', 'sessionSummaries'], Storage.createUserPastSession);
  const deleteSession = useCollectionMutation(['userPastSessions', 'sessionSummaries'], Storage.deleteUserPastSession);
  const records = useCollection('sessions');
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const allSessions = mergePastSessions(customSessions.data);

  const registeredRecords = new Map<string, string>();
  for (const record of records.data ?? []) {
    if (record.pastSessionId) registeredRecords.set(record.pastSessionId, record.id);
  }
  const sessionsUrl = (params: Record<string, string>) => `${TAB_PATHS.sessions}?${new URLSearchParams(params)}`;

  return (
    <PastSessionsList
      summaries={summaries.data ?? []}
      isLoading={summaries.isPending}
      onUpload={uploadSummary}
      customSessions={customSessions.data}
      onCreate={async (input, file) => {
        await createSession(input, file);
        toast.show({ message: 'Encontro adicionado ao Acervo.', tone: 'success' });
      }}
      onDelete={async (session) => {
        const confirmed = await confirm({
          title: 'Excluir encontro do Acervo?',
          description: `Você vai excluir "${session.title}" e o resumo anexado. Esta ação não pode ser desfeita.`,
        });
        if (!confirmed) return;
        deleteSession(session.id).catch(() =>
          toast.show({ message: 'Não foi possível excluir o encontro. Tente novamente.', tone: 'error' }),
        );
      }}
      registeredRecords={registeredRecords}
      onRegister={
        records.isPending
          ? undefined
          : (id) => {
              const past = allSessions.find((p) => p.id === id);
              navigate(sessionsUrl({ tipo: past ? pastSessionType(past) : 'Sessão', registrar: id }));
            }
      }
      onOpenRecord={(id) => {
        const record = records.data?.find((r) => r.id === id);
        navigate(sessionsUrl({ tipo: record?.type ?? 'Sessão', abrir: id }));
      }}
    />
  );
};
