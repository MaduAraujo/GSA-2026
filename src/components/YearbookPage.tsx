import { BookMarked, ExternalLink, Loader2, RefreshCw, Upload } from 'lucide-react';
import { useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import { errorMessage } from '../utils/errors';
import { buttonClasses } from './ui/buttonClasses';
import { useUploadYearbook, useYearbook } from './yearbook/useYearbook';

export const MAX_YEARBOOK_SIZE_BYTES = 50 * 1024 * 1024;

const isPdf = (file: File) => file.type === 'application/pdf' || /\.pdf$/i.test(file.name);

export function YearbookPage() {
  const yearbook = useYearbook();
  const upload = useUploadYearbook();
  const [fileError, setFileError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const send = (file?: File) => {
    if (!file) return;
    if (!isPdf(file)) {
      setFileError('Envie apenas arquivos PDF.');
      return;
    }
    if (file.size > MAX_YEARBOOK_SIZE_BYTES) {
      setFileError(`Arquivo muito grande (${(file.size / (1024 * 1024)).toFixed(1)}MB). O limite é 50MB.`);
      return;
    }
    setFileError(null);
    upload.mutate(file, {
      onError: (err) => setFileError(errorMessage(err, 'Não foi possível enviar o anuário. Tente novamente.')),
    });
  };

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    send(e.target.files?.[0]);
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    send(e.dataTransfer.files?.[0]);
  };

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      accept="application/pdf,.pdf"
      onChange={handleChange}
      className="hidden"
      aria-label="Arquivo do anuário (PDF)"
    />
  );

  const errorBox = fileError && (
    <p
      role="alert"
      className="text-xs font-semibold text-danger-600 bg-danger/10 border border-danger/20 rounded-xl px-3.5 py-2.5"
    >
      {fileError}
    </p>
  );

  if (yearbook.isPending) {
    return (
      <div className="flex justify-center py-20 text-gray-500" role="status">
        <Loader2 aria-hidden="true" className="w-6 h-6 animate-spin" />
        <span className="sr-only">Carregando anuário…</span>
      </div>
    );
  }

  if (yearbook.data) {
    return (
      <section aria-labelledby="yearbook-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1
            id="yearbook-heading"
            className="flex items-center gap-2 text-2xl font-bold text-gray-900 dark:text-gray-100"
          >
            <BookMarked aria-hidden="true" className="w-6 h-6 text-primary" />
            Anuário
          </h1>
          <div className="flex items-center gap-2">
            <a
              href={yearbook.data.url}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses({ variant: 'ghost' })}
            >
              <ExternalLink aria-hidden="true" className="w-4 h-4" />
              Abrir em nova aba
            </a>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={upload.isPending}
              className={buttonClasses({ variant: 'primary' })}
            >
              {upload.isPending ? (
                <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
              ) : (
                <RefreshCw aria-hidden="true" className="w-4 h-4" />
              )}
              {upload.isPending ? 'Enviando...' : 'Substituir PDF'}
            </button>
          </div>
          {fileInput}
        </div>
        {errorBox}
        <iframe
          title="Anuário"
          src={yearbook.data.url}
          className="w-full h-[calc(100vh-14rem)] min-h-120 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white"
        />
      </section>
    );
  }

  return (
    <div className="flex min-h-[calc(100dvh-14rem)] items-center justify-center">
      <section
        aria-labelledby="yearbook-heading"
        className="w-full max-w-xl rounded-2xl bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 p-6 sm:p-8 flex flex-col gap-4"
      >
        <h1 id="yearbook-heading" className="sr-only">
          Anuário
        </h1>
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          disabled={upload.isPending}
          className={`w-full rounded-2xl border-2 border-dashed p-10 text-center transition-colors space-y-3 disabled:opacity-70 ${
            isDragging ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-primary bg-surface-muted'
          }`}
        >
          <span className="w-14 h-14 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
            {upload.isPending ? (
              <Loader2 aria-hidden="true" className="w-6 h-6 animate-spin" />
            ) : (
              <Upload aria-hidden="true" className="w-6 h-6" />
            )}
          </span>
          <span className="block text-base font-semibold text-gray-800 dark:text-gray-100">
            {upload.isPending ? 'Enviando anuário...' : 'Envie o anuário'}
          </span>
          <span className="block text-xs text-gray-500">Arraste ou clique para anexar · apenas PDF, até 50MB</span>
        </button>
        {fileInput}
        {errorBox}
        {yearbook.isError && !fileError && (
          <p role="alert" className="text-xs font-semibold text-danger-600">
            Não foi possível carregar o anuário. Recarregue a página.
          </p>
        )}
      </section>
    </div>
  );
}
