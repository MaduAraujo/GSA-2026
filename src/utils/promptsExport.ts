import { type PromptItem } from '../types';
import { downloadPdf, SimplePdf, type TextStyle } from './simplePdf';

type Block = [text: string, style: TextStyle];

const BLUE: [number, number, number] = [26, 115, 232];
const YELLOW: [number, number, number] = [251, 188, 4];
const GRAY: [number, number, number] = [95, 99, 104];
const DARK_GRAY: [number, number, number] = [60, 64, 67];

export function buildPromptsPdf(prompts: PromptItem[]): SimplePdf {
  const pdf = new SimplePdf();
  const sorted = [...prompts].sort((a, b) => a.section.localeCompare(b.section) || a.title.localeCompare(b.title));

  pdf.text('Prompts', { size: 22, bold: true });
  pdf.text(
    `${prompts.length} prompt${prompts.length === 1 ? '' : 's'} exportado${prompts.length === 1 ? '' : 's'} • Hub GSA`,
    { size: 11, color: GRAY, spaceBefore: 2 },
  );
  pdf.rule({ color: YELLOW, width: 2.5, spaceBefore: 12, spaceAfter: 6 });

  if (sorted.length === 0) {
    pdf.text('Nenhum prompt selecionado.', { size: 11, color: GRAY, spaceBefore: 6 });
  }

  for (const p of sorted) {
    const blocks: Block[] = [[p.title, { size: 12, bold: true, spaceBefore: 10 }]];
    if (p.section) blocks.push([p.section, { size: 9, bold: true, color: GRAY, spaceBefore: 1 }]);
    if (p.description) blocks.push([p.description, { size: 9.5, color: DARK_GRAY, spaceBefore: 4 }]);
    // O texto do prompt pode ser longo: só o cabeçalho precisa ficar junto.
    const header = blocks.reduce((h, [text, style]) => h + pdf.measure(text, style), 0);
    pdf.keepTogether(header + 40);
    for (const [text, style] of blocks) pdf.text(text, style);

    pdf.text(p.promptText, { size: 9.5, indent: 10, spaceBefore: 6 });
    if (p.tags?.length) pdf.text(p.tags.map((t) => `#${t}`).join('  '), { size: 9, color: BLUE, spaceBefore: 4 });
    pdf.rule({ spaceBefore: 8, spaceAfter: 0 });
  }

  return pdf;
}

/** Gera e baixa os prompts selecionados em PDF. */
export function exportPromptsAsPdf(prompts: PromptItem[]): boolean {
  try {
    downloadPdf(buildPromptsPdf(prompts), 'prompts-hub-gsa', 'Prompts — Hub GSA');
    return true;
  } catch (err) {
    console.error(err);
    return false;
  }
}
