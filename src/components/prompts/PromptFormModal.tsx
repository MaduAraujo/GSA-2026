import confetti from 'canvas-confetti';
import { buttonClasses } from '../ui/buttonClasses';
import { Modal, ModalHeader } from '../ui/Modal';
import { ChevronDown, FileText, Link2, Pencil, Plus, Sparkles, Upload, X } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { useToast } from '../../app/ToastProvider';
import { useDismiss } from '../../hooks/useDismiss';
import { MAX_PROMPT_CHARS } from '../../shared/aiSchemas';
import { SupabaseStorageService } from '../../services/supabaseStorage';
import type { PromptDoc, PromptItem } from '../../types';
import { errorMessage } from '../../utils/errors';
import { SelectDropdown } from '../SelectDropdown';
import { getPromptVariables } from './fillPromptVariables';
import type { PromptFormState } from './usePromptForm';
import {
  ACCEPTED_PROMPT_FILE_INPUT,
  ACCEPTED_PROMPT_FILE_TYPES,
  formatFileSize,
  formatMegabytes,
  MAX_TEST_FILE_SIZE_BYTES,
} from './promptFiles';
import { BRAND } from '../../theme/colors';

interface PromptFormModalProps {
  form: PromptFormState;
  sections: string[];
  promptDocs: PromptDoc[];
  onSavePrompt: (prompt: PromptItem) => Promise<void>;
  onSavePromptDoc: (doc: PromptDoc) => Promise<void>;
}

function submitOnEnter(action: () => void) {
  return (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      action();
    }
  };
}

const normalizeTag = (raw: string) => raw.trim();
const normalizeVar = (raw: string) => raw.trim().toUpperCase();
function normalizeDoc(raw: string) {
  const value = raw.trim();
  if (!value) return '';
  return /^https?:\/\//i.test(value) ? value : `https://${value}`;
}

function withEntry(list: string[] | undefined, entry: string): string[] {
  const current = list ?? [];
  return entry && !current.includes(entry) ? [...current, entry] : current;
}

export function PromptFormModal({ form, sections, promptDocs, onSavePrompt, onSavePromptDoc }: PromptFormModalProps) {
  const { formData, setFormData, isEditMode, tagInput, setTagInput, varInput, setVarInput, docInput, setDocInput } =
    form;
  const toast = useToast();
  const [isSectionSuggestOpen, setIsSectionSuggestOpen] = useState(false);
  const sectionSuggestRef = useRef<HTMLDivElement>(null);
  useDismiss(sectionSuggestRef, isSectionSuggestOpen, () => setIsSectionSuggestOpen(false));
  const [isSaving, setIsSaving] = useState(false);
  const [isConfirmingDiscard, setIsConfirmingDiscard] = useState(false);
  const [showDraftNotice, setShowDraftNotice] = useState(!isEditMode && form.hasCreateDraft);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const requestClose = () => {
    if (isEditMode && form.isDirty) setIsConfirmingDiscard(true);
    else form.close();
  };
  useEffect(() => titleRef.current?.focus(), []);

  const promptText = formData.promptText ?? '';
  const declaredVars = formData.variables ?? [];
  const detectedVars = getPromptVariables({ promptText, variables: [] }).filter(
    (v) => !declaredVars.some((d) => d.toUpperCase() === v),
  );
  const hasVariables = declaredVars.length > 0 || detectedVars.length > 0;

  const insertVariable = (name: string) => {
    const token = `[${name}]`;
    const el = textRef.current;
    const start = el?.selectionStart ?? promptText.length;
    const end = el?.selectionEnd ?? promptText.length;
    setFormData({ ...formData, promptText: promptText.slice(0, start) + token + promptText.slice(end) });
    requestAnimationFrame(() => {
      el?.focus();
      el?.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const handleAddTag = () => {
    setFormData({ ...formData, tags: withEntry(formData.tags, normalizeTag(tagInput)) });
    setTagInput('');
  };

  const handleAddVar = () => {
    setFormData({ ...formData, variables: withEntry(formData.variables, normalizeVar(varInput)) });
    setVarInput('');
  };

  const handleAddDoc = () => {
    setFormData({ ...formData, sharedDocs: withEntry(formData.sharedDocs, normalizeDoc(docInput)) });
    setDocInput('');
  };

  const attachedDocIds = formData.docIds ?? [];
  const attachedDocs = attachedDocIds
    .map((id) => promptDocs.find((d) => d.id === id))
    .filter((d): d is PromptDoc => !!d);

  const uploadFiles = async (files: File[]) => {
    setUploadError(null);
    const errors: string[] = [];
    const valid = files.filter((file) => {
      if (!ACCEPTED_PROMPT_FILE_TYPES.includes(file.type)) {
        errors.push(`"${file.name}": formato não suportado. Envie PNG, JPG, PDF, DOCX ou XLSX.`);
        return false;
      }
      if (file.size > MAX_TEST_FILE_SIZE_BYTES) {
        errors.push(`"${file.name}" tem ${formatMegabytes(file.size)}MB. O limite para teste é 4MB.`);
        return false;
      }
      return true;
    });

    setUploadingCount((n) => n + valid.length);
    const uploadedIds: string[] = [];
    await Promise.all(
      valid.map(async (file) => {
        try {
          const docId = crypto.randomUUID();
          const filePath = await SupabaseStorageService.uploadPromptDocFile(file, docId);
          await onSavePromptDoc({
            id: docId,
            name: file.name,
            filePath,
            fileType: file.type,
            fileSize: file.size,
            createdAt: new Date().toISOString(),
          });
          uploadedIds.push(docId);
        } catch (err) {
          errors.push(`"${file.name}": ${errorMessage(err, 'não foi possível enviar o arquivo.')}`);
        } finally {
          setUploadingCount((n) => n - 1);
        }
      }),
    );

    if (uploadedIds.length > 0) {
      setFormData((prev) => ({ ...prev, docIds: [...(prev.docIds ?? []), ...uploadedIds] }));
    }
    if (errors.length > 0) setUploadError(errors.join(' '));
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length > 0) void uploadFiles(files);
  };

  const handleFileDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) void uploadFiles(files);
  };

  const removeAttachedDoc = (id: string) =>
    setFormData({ ...formData, docIds: attachedDocIds.filter((d) => d !== id) });

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!formData.title?.trim() || !formData.promptText?.trim()) return;

    const prompt: PromptItem = {
      id: formData.id || crypto.randomUUID(),
      title: formData.title || 'Novo Prompt',
      promptText: formData.promptText || '',
      section: (formData.section || '').trim(),
      tags: withEntry(formData.tags, normalizeTag(tagInput)),
      variables: withEntry(formData.variables, normalizeVar(varInput)),
      sharedDocs: withEntry(formData.sharedDocs, normalizeDoc(docInput)),
      docIds: attachedDocIds,
      recommendedModel: formData.recommendedModel || 'gemini-3.7-flash',
      isFavorite: formData.isFavorite || false,
      usageCount: formData.usageCount || 0,
      lastUsed: formData.lastUsed,
      createdAt: formData.createdAt || new Date().toISOString(),
    };

    setIsSaving(true);
    try {
      await onSavePrompt(prompt);
    } catch (err) {
      console.error(err);
      toast.show({ message: 'Não foi possível salvar o prompt. Tente novamente.', tone: 'error' });
      return;
    } finally {
      setIsSaving(false);
    }
    form.finishSave();

    if (isEditMode) {
      toast.show({ message: 'Prompt atualizado', tone: 'success' });
    } else {
      toast.show({ message: 'Prompt criado', tone: 'success' });
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
        colors: [BRAND.warning, BRAND.primary, BRAND.success],
      });
    }
  };

  return (
    <Modal onClose={requestClose} labelledBy="prompt-form-heading" size="2xl">
      <ModalHeader
        titleId="prompt-form-heading"
        title={isEditMode ? 'Editar Prompt' : 'Cadastrar Prompt'}
        subtitle={isEditMode ? 'Atualize os dados do prompt.' : 'Salve prompts reutilizáveis.'}
        icon={isEditMode ? Pencil : Sparkles}
        iconClassName="bg-primary/10 text-primary"
        onClose={requestClose}
      />
      <div className="overflow-y-auto p-6 sm:p-8 space-y-6">
        {showDraftNotice && (
          <div
            role="status"
            className="flex items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-primary/5 border border-primary/20 text-xs text-gray-700"
          >
            <span>Continuando o rascunho que você não salvou.</span>
            <button
              type="button"
              onClick={() => {
                form.reset();
                setShowDraftNotice(false);
                titleRef.current?.focus();
              }}
              className="shrink-0 font-semibold text-primary hover:underline"
            >
              Descartar rascunho
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="prompt-form-title" className="block text-sm font-medium text-gray-700 mb-1">
              Título do Prompt *
            </label>
            <input
              ref={titleRef}
              id="prompt-form-title"
              type="text"
              required
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm border border-gray-200 bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="prompt-form-section" className="block text-sm font-medium text-gray-700 mb-1">
                Categoria
              </label>
              <div className="relative" ref={sectionSuggestRef}>
                <input
                  id="prompt-form-section"
                  type="text"
                  value={formData.section}
                  onChange={(e) => setFormData({ ...formData, section: e.target.value })}
                  className={`w-full px-3.5 py-2.5 rounded-xl text-sm border border-gray-200 bg-gray-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 focus:border-primary ${sections.length > 0 ? 'pr-8' : ''}`}
                />
                {sections.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setIsSectionSuggestOpen((v) => !v)}
                    aria-label="Ver categorias já criadas"
                    aria-haspopup="listbox"
                    aria-expanded={isSectionSuggestOpen}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${isSectionSuggestOpen ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}
                {isSectionSuggestOpen && sections.length > 0 && (
                  <div
                    role="listbox"
                    className="absolute z-10 top-full left-0 right-0 mt-1 bg-white rounded-xl border border-gray-200 shadow-lg max-h-48 overflow-y-auto"
                  >
                    {sections.map((sec) => (
                      <button
                        key={sec}
                        type="button"
                        role="option"
                        aria-selected={formData.section === sec}
                        onClick={() => {
                          setFormData({ ...formData, section: sec });
                          setIsSectionSuggestOpen(false);
                        }}
                        className="w-full text-left px-3.5 py-2 text-sm text-gray-700 hover:bg-gray-50 first:rounded-t-xl last:rounded-b-xl"
                      >
                        {sec}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div>
              <span className="block text-sm font-medium text-gray-700 mb-1">Modelo recomendado</span>
              <SelectDropdown
                value={formData.recommendedModel || 'gemini-3.7-flash'}
                onChange={(v) => setFormData({ ...formData, recommendedModel: v as PromptItem['recommendedModel'] })}
                options={[
                  { value: 'gemini-3.7-flash', label: 'Gemini 3.7 Flash (Rápido & Inteligente)' },
                  { value: 'gemini-3.1-pro-preview', label: 'Gemini 3.1 Pro (Raciocínio Profundo)' },
                  { value: 'gemini-3.1-flash-lite', label: 'Gemini Flash Lite (Super Leve)' },
                ]}
                ariaLabel="Modelo recomendado"
                align="left"
              />
              <p className="mt-1 text-2xs text-gray-500">
                Onde este prompt funciona melhor. O teste aqui no Hub usa o modelo de IA do próprio Hub.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="prompt-form-text" className="block text-sm font-medium text-gray-700 mb-1">
              Texto do Prompt *
            </label>
            <textarea
              ref={textRef}
              id="prompt-form-text"
              rows={6}
              required
              maxLength={MAX_PROMPT_CHARS}
              aria-describedby="prompt-form-text-help"
              value={formData.promptText}
              onChange={(e) => setFormData({ ...formData, promptText: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-xl text-sm font-mono border border-gray-200 bg-gray-50 focus-visible:ring-2 focus-visible:ring-primary/30"
            />
            <div
              id="prompt-form-text-help"
              className="mt-1 flex items-start justify-between gap-3 text-2xs text-gray-500"
            >
              <span>
                Use <span className="font-mono">[NOME]</span> em maiúsculas para criar variáveis, preenchidas na hora de
                usar.
              </span>
              <span
                className={`shrink-0 tabular-nums ${promptText.length > MAX_PROMPT_CHARS * 0.9 ? 'text-danger-600 font-semibold' : ''}`}
              >
                {promptText.length.toLocaleString('pt-BR')}/{MAX_PROMPT_CHARS.toLocaleString('pt-BR')}
              </span>
            </div>
          </div>

          <div>
            <label htmlFor="prompt-form-var" className="block text-sm font-medium text-gray-700 mb-1">
              Parâmetros do Prompt
            </label>
            <div className="flex gap-2">
              <input
                id="prompt-form-var"
                type="text"
                value={varInput}
                onChange={(e) => setVarInput(e.target.value)}
                onKeyDown={submitOnEnter(handleAddVar)}
                className="flex-1 px-3.5 py-2 rounded-xl text-sm border border-gray-200 bg-gray-50"
              />
              <button
                type="button"
                onClick={handleAddVar}
                aria-label="Adicionar variável"
                title="Adicionar variável"
                className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-bold"
              >
                +
              </button>
            </div>
            {hasVariables && (
              <p className="mt-2 text-2xs text-gray-500">Clique numa variável para inseri-la no texto.</p>
            )}
            {hasVariables && (
              <div className="flex flex-wrap gap-1.5 mt-1.5">
                {declaredVars.map((v) => (
                  <span
                    key={v}
                    className="inline-flex items-center gap-1 pl-1 pr-2.5 py-0.5 rounded-lg text-xs font-bold bg-primary/10 text-primary"
                  >
                    <button
                      type="button"
                      onClick={() => insertVariable(v)}
                      aria-label={`Inserir [${v}] no texto`}
                      className="px-1.5 py-0.5 rounded-md hover:bg-primary/15"
                    >
                      [{v}]
                    </button>
                    <button
                      type="button"
                      aria-label={`Remover variável ${v}`}
                      onClick={() =>
                        setFormData({ ...formData, variables: formData.variables?.filter((x) => x !== v) })
                      }
                      className="hover:text-danger"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
                {detectedVars.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => setFormData({ ...formData, variables: withEntry(formData.variables, v) })}
                    aria-label={`Adicionar variável detectada ${v}`}
                    title="Encontrada no texto. Clique para adicionar."
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold border border-dashed border-primary/50 text-primary hover:bg-primary/5"
                  >
                    <Plus className="w-3 h-3" />[{v}]
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="prompt-form-tag" className="block text-sm font-medium text-gray-700 mb-1">
              Tags de Busca
            </label>
            <div className="flex gap-2">
              <input
                id="prompt-form-tag"
                type="text"
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={submitOnEnter(handleAddTag)}
                className="flex-1 px-3.5 py-2 rounded-xl text-sm border border-gray-200 bg-gray-50"
              />
              <button
                type="button"
                onClick={handleAddTag}
                aria-label="Adicionar tag"
                title="Adicionar tag"
                className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-bold"
              >
                +
              </button>
            </div>
            {formData.tags && formData.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {formData.tags.map((tag) => (
                  <span
                    key={tag}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium bg-gray-100 text-gray-700"
                  >
                    #{tag}
                    <button
                      type="button"
                      aria-label={`Remover tag ${tag}`}
                      onClick={() => setFormData({ ...formData, tags: formData.tags?.filter((t) => t !== tag) })}
                      className="hover:text-danger"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div>
            <label htmlFor="prompt-form-doc" className="block text-sm font-medium text-gray-700 mb-1">
              Documentos Compartilhados
            </label>
            <p className="text-2xs text-gray-500 mb-1.5">
              Cole links de Google Docs, Sheets ou Slides ou envie arquivos (PNG, JPG, PDF) para usar ao testar este
              prompt.
            </p>
            <div className="flex gap-2">
              <input
                id="prompt-form-doc"
                type="text"
                inputMode="url"
                value={docInput}
                onChange={(e) => setDocInput(e.target.value)}
                onKeyDown={submitOnEnter(handleAddDoc)}
                className="flex-1 px-3.5 py-2 rounded-xl text-sm border border-gray-200 bg-gray-50"
              />
              <button
                type="button"
                onClick={handleAddDoc}
                aria-label="Adicionar documento compartilhado"
                title="Adicionar documento compartilhado"
                className="px-3.5 py-2 rounded-xl bg-gray-100 hover:bg-gray-200 text-sm font-bold"
              >
                +
              </button>
            </div>
            {formData.sharedDocs && formData.sharedDocs.length > 0 && (
              <div className="flex flex-col gap-1.5 mt-2">
                {formData.sharedDocs.map((doc) => (
                  <div
                    key={doc}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700"
                  >
                    <Link2 className="w-3.5 h-3.5 text-primary shrink-0" />
                    <span className="flex-1 min-w-0 truncate">{doc}</span>
                    <button
                      type="button"
                      aria-label={`Remover documento ${doc}`}
                      onClick={() =>
                        setFormData({ ...formData, sharedDocs: formData.sharedDocs?.filter((d) => d !== doc) })
                      }
                      className="hover:text-danger shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept={ACCEPTED_PROMPT_FILE_INPUT}
              className="hidden"
              onChange={handleFileChange}
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleFileDrop}
              className={`mt-2 w-full flex items-center gap-2.5 p-3 rounded-xl border-2 border-dashed bg-surface-muted text-left transition-all ${
                isDragging ? 'border-primary bg-primary/5' : 'border-gray-300 hover:border-primary'
              }`}
            >
              {uploadingCount > 0 ? (
                <div className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin shrink-0" />
              ) : (
                <Upload className="w-4 h-4 text-gray-500 shrink-0" />
              )}
              <span className="text-xs text-gray-600">
                {uploadingCount > 0
                  ? `Enviando ${uploadingCount} arquivo${uploadingCount > 1 ? 's' : ''}...`
                  : 'Clique ou arraste arquivos (PNG, JPG, PDF, DOCX, XLSX — até 4MB)'}
              </span>
            </button>
            {uploadError && (
              <p
                role="alert"
                className="mt-2 text-xs font-semibold text-danger-600 bg-danger/10 border border-danger/20 rounded-xl px-3.5 py-2.5"
              >
                {uploadError}
              </p>
            )}
            {attachedDocs.length > 0 && (
              <ul aria-label="Arquivos do prompt" className="flex flex-col gap-1.5 mt-2">
                {attachedDocs.map((doc) => (
                  <li
                    key={doc.id}
                    className="flex items-center gap-2 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-gray-100 text-gray-700"
                  >
                    {doc.fileType.startsWith('image/') && doc.fileData ? (
                      <img src={doc.fileData} alt="" className="w-5 h-5 rounded object-cover shrink-0" />
                    ) : (
                      <FileText className="w-3.5 h-3.5 text-danger shrink-0" />
                    )}
                    <span className="flex-1 min-w-0 truncate">{doc.name}</span>
                    <span className="shrink-0 text-2xs text-gray-500">{formatFileSize(doc.fileSize)}</span>
                    <button
                      type="button"
                      aria-label={`Remover arquivo ${doc.name}`}
                      onClick={() => removeAttachedDoc(doc.id)}
                      className="hover:text-danger shrink-0"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {isConfirmingDiscard ? (
            <div
              role="alertdialog"
              aria-label="Descartar alterações"
              className="pt-4 border-t border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <p className="text-sm font-semibold text-gray-800">Descartar as alterações não salvas?</p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsConfirmingDiscard(false)}
                  className={buttonClasses({ variant: 'ghost' })}
                >
                  Continuar editando
                </button>
                <button
                  type="button"
                  onClick={form.discard}
                  className="px-4 py-2.5 rounded-xl text-sm font-bold bg-danger-600 hover:bg-danger-800 text-white"
                >
                  Descartar
                </button>
              </div>
            </div>
          ) : (
            <div className="pt-4 border-t border-gray-100 flex items-center justify-end gap-3">
              <button type="button" onClick={requestClose} className={buttonClasses({ variant: 'ghost' })}>
                {isEditMode ? 'Cancelar' : 'Fechar'}
              </button>
              <button
                type="submit"
                disabled={isSaving || uploadingCount > 0 || !formData.title?.trim() || !formData.promptText?.trim()}
                className={buttonClasses({ variant: 'primary' })}
              >
                {isSaving ? 'Salvando...' : 'Salvar'}
              </button>
            </div>
          )}
        </form>
      </div>
    </Modal>
  );
}
