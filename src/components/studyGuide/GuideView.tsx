import { BadgeCheck, Download, FileDown, Folder, FolderOpen, Palette, Presentation, ShieldAlert } from 'lucide-react';
import { useState } from 'react';
import {
  BRAND_MANUAL_URL,
  COMPLIANCE_RULES,
  EVENT_STEPS,
  MEDIA_KIT,
  MEDIA_KIT_DRIVE_FOLDERS,
  MEDIA_KIT_FOLDERS,
  TEMPLATES,
  VALIDATION_RULES,
} from './guideContent';
import { LinkButton } from './QuickAccessBar';

const cardClass = 'bg-white rounded-2xl border border-gray-200 shadow-xs p-5 sm:p-6';

const folderPanelId = (label: string) => `media-kit-folder-${label.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

export function GuideView() {
  const [openFolder, setOpenFolder] = useState<string | null>(null);
  return (
    <div className="space-y-5">
      <section aria-labelledby="guide-steps-heading" className={cardClass}>
        <h3 id="guide-steps-heading" className="text-base font-bold text-gray-900 flex items-center gap-2">
          <Presentation className="w-5 h-5 text-primary" />
          Passo a passo de eventos
        </h3>
        <p className="mt-1 text-sm text-gray-500">Sessões presenciais de 30 a 60 minutos, em 6 etapas.</p>
        <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {EVENT_STEPS.map((step, i) => (
            <li key={step.title} className="flex gap-3 p-4 rounded-2xl bg-surface-muted border border-gray-100">
              <span
                aria-hidden="true"
                className="w-8 h-8 shrink-0 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center"
              >
                {i + 1}
              </span>
              <div className="min-w-0">
                <p className="font-semibold text-gray-900">{step.title}</p>
                <p className="mt-0.5 text-sm text-gray-600 leading-relaxed wrap-break-word">{step.description}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section aria-labelledby="guide-rules-heading" className={`${cardClass} border-success/30`}>
          <h3 id="guide-rules-heading" className="text-base font-bold text-gray-900 flex items-center gap-2">
            <BadgeCheck className="w-5 h-5 text-success" />
            Regras de validação
            <span className="text-2xs font-semibold px-2 py-0.5 rounded-full bg-danger/10 text-danger-600">
              Obrigatório
            </span>
          </h3>
          <p className="mt-1 text-sm text-gray-500">Sem estes critérios, o evento não conta pontos.</p>
          <ul className="mt-4 space-y-2.5">
            {VALIDATION_RULES.map((rule) => (
              <li key={rule} className="flex gap-2.5 text-sm text-gray-700 leading-relaxed">
                <BadgeCheck className="w-4 h-4 mt-0.5 shrink-0 text-success" />
                {rule}
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="guide-compliance-heading" className={`${cardClass} border-warning/40`}>
          <h3 id="guide-compliance-heading" className="text-base font-bold text-gray-900 flex items-center gap-2">
            <ShieldAlert className="w-5 h-5 text-warning-600" />
            Limites de atuação e conformidade
          </h3>
          <p className="mt-1 text-sm text-gray-500">Como representar o programa e usar a marca.</p>
          <ul className="mt-4 space-y-2.5">
            {COMPLIANCE_RULES.map((rule) => (
              <li key={rule} className="flex gap-2.5 text-sm text-gray-700 leading-relaxed">
                <ShieldAlert className="w-4 h-4 mt-0.5 shrink-0 text-warning-600" />
                {rule}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section aria-labelledby="guide-templates-heading" className={cardClass}>
        <h3 id="guide-templates-heading" className="text-base font-bold text-gray-900 flex items-center gap-2">
          <FileDown className="w-5 h-5 text-danger" />
          Modelos oficiais
        </h3>
        <div className="mt-4 flex flex-wrap gap-2">
          {TEMPLATES.map((template) => (
            <LinkButton key={template.url} href={template.url} label={template.label} />
          ))}
          <LinkButton href={BRAND_MANUAL_URL} label="Manual da Marca" />
        </div>
      </section>

      <section aria-labelledby="guide-media-kit-heading" className={`${cardClass} scroll-mt-24`}>
        <h3 id="guide-media-kit-heading" className="text-base font-bold text-gray-900 flex items-center gap-2">
          <Palette className="w-5 h-5 text-primary" />
          Media Kit
        </h3>
        <div className="mt-4 flex flex-wrap gap-2">
          {MEDIA_KIT.map((item) => (
            <LinkButton key={item.url} href={item.url} label={item.label} />
          ))}
          {MEDIA_KIT_FOLDERS.map((folder) => {
            const isOpen = openFolder === folder.label;
            return (
              <button
                key={folder.label}
                type="button"
                aria-expanded={isOpen}
                aria-controls={folderPanelId(folder.label)}
                onClick={() => setOpenFolder(isOpen ? null : folder.label)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border whitespace-nowrap transition-all active:scale-95 ${
                  isOpen
                    ? 'bg-primary/10 border-primary/30 text-primary'
                    : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                }`}
              >
                {isOpen ? <FolderOpen className="w-3.5 h-3.5" /> : <Folder className="w-3.5 h-3.5" />}
                {folder.label}
                <span className="text-2xs font-bold px-1.5 rounded-full bg-gray-100 text-gray-500">
                  {folder.files.length}
                </span>
              </button>
            );
          })}
          {MEDIA_KIT_DRIVE_FOLDERS.map((folder) => (
            <LinkButton
              key={folder.url}
              href={folder.url}
              label={folder.label}
              icon={<Folder className="w-3.5 h-3.5" />}
            />
          ))}
        </div>
        {MEDIA_KIT_FOLDERS.filter((folder) => folder.label === openFolder).map((folder) => (
          <ul
            key={folder.label}
            id={folderPanelId(folder.label)}
            aria-label={folder.label}
            className="mt-4 grid gap-3 sm:grid-cols-2 p-3 rounded-2xl bg-surface-muted border border-gray-100"
          >
            {folder.files.map((file) => (
              <li key={file.src} className="rounded-xl border border-gray-100 bg-white overflow-hidden">
                <img
                  src={file.src}
                  alt={`Prévia: ${folder.label} (${file.label})`}
                  width={1920}
                  height={1080}
                  loading="lazy"
                  decoding="async"
                  className="w-full aspect-video object-cover"
                />
                <div className="flex items-center justify-between gap-2 p-3">
                  <p className="text-sm font-semibold text-gray-800 min-w-0 truncate">{file.label}</p>
                  <a
                    href={file.src}
                    download={file.fileName}
                    aria-label={`Baixar ${folder.label} (${file.label})`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border bg-white border-gray-200 text-gray-700 hover:bg-gray-50 active:scale-95 transition-all shrink-0"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Baixar
                  </a>
                </div>
              </li>
            ))}
          </ul>
        ))}
      </section>
    </div>
  );
}
