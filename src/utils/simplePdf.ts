/**
 * Gerador de PDF mínimo, sem dependências: texto com Helvetica, quebra de linha e de página, linhas
 * horizontais e cores. Gera um arquivo .pdf real, que pode ser baixado em qualquer navegador — inclusive
 * no celular, onde `window.print()` em pop-up ou iframe costuma não fazer nada.
 */

type Rgb = [number, number, number];

export interface TextStyle {
  size?: number;
  bold?: boolean;
  color?: Rgb;
  /** Recuo à esquerda, em pontos, a partir da margem. */
  indent?: number;
  /** Espaço extra antes do bloco, em pontos. */
  spaceBefore?: number;
  /** Altura da linha como múltiplo do tamanho da fonte. */
  lineHeight?: number;
}

const PAGE_WIDTH = 595.28; // A4
const PAGE_HEIGHT = 841.89;
const MARGIN = 48;
const CONTENT_WIDTH = PAGE_WIDTH - MARGIN * 2;

// Larguras AFM (1/1000 em) de Helvetica e Helvetica-Bold para os caracteres 32–126.
const HELVETICA = [
  278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833,
  722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556,
  556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500, 334,
  260, 334, 584,
];
const HELVETICA_BOLD = [
  278, 333, 474, 556, 556, 889, 722, 238, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556,
  556, 556, 556, 333, 333, 584, 584, 584, 611, 975, 722, 722, 722, 722, 667, 611, 778, 722, 278, 556, 722, 611, 833,
  722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611, 333, 278, 333, 584, 556, 333, 556, 611, 556, 611,
  556, 333, 611, 611, 278, 278, 556, 278, 889, 611, 611, 611, 611, 389, 556, 333, 611, 556, 778, 556, 556, 500, 389,
  280, 389, 584,
];

// Caracteres fora do Latin-1 que existem na WinAnsiEncoding.
const WIN_ANSI_EXTRA: Record<string, number> = {
  '€': 0x80,
  '‚': 0x82,
  '„': 0x84,
  '…': 0x85,
  '‘': 0x91,
  '’': 0x92,
  '“': 0x93,
  '”': 0x94,
  '•': 0x95,
  '–': 0x96,
  '—': 0x97,
  '™': 0x99,
};

function toWinAnsiCode(char: string): number {
  const extra = WIN_ANSI_EXTRA[char];
  if (extra !== undefined) return extra;
  const code = char.codePointAt(0) ?? 63;
  if (code === 0x09) return 32;
  if ((code >= 32 && code <= 126) || (code >= 0xa0 && code <= 0xff)) return code;
  return 63; // "?"
}

function charWidth(char: string, bold: boolean): number {
  const table = bold ? HELVETICA_BOLD : HELVETICA;
  let code = char.codePointAt(0) ?? 32;
  if (code > 126) {
    const base = char.normalize('NFD')[0] ?? '';
    code = base.codePointAt(0) ?? 0;
    if (code < 32 || code > 126) return 556;
  }
  return table[code - 32] ?? 556;
}

export function textWidth(text: string, size: number, bold = false): number {
  let total = 0;
  for (const char of text) total += charWidth(char, bold);
  return (total * size) / 1000;
}

/** Quebra o texto em linhas que cabem em `maxWidth`, respeitando as quebras de linha originais. */
export function wrapText(text: string, maxWidth: number, size: number, bold = false): string[] {
  const lines: string[] = [];
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    const words = paragraph.split(/ +/);
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (textWidth(candidate, size, bold) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) lines.push(current);
      // Palavra maior que a linha inteira: quebra por caractere.
      let rest = word;
      while (textWidth(rest, size, bold) > maxWidth) {
        let cut = 1;
        while (cut < rest.length && textWidth(rest.slice(0, cut + 1), size, bold) <= maxWidth) cut++;
        lines.push(rest.slice(0, cut));
        rest = rest.slice(cut);
      }
      current = rest;
    }
    lines.push(current);
  }
  return lines;
}

function pdfString(text: string): string {
  let out = '';
  for (const char of text) {
    const code = toWinAnsiCode(char);
    if (code === 0x28 || code === 0x29 || code === 0x5c) out += `\\${char}`;
    else if (code < 32 || code > 126) out += `\\${code.toString(8).padStart(3, '0')}`;
    else out += char;
  }
  return `(${out})`;
}

const fmt = (n: number) => (Math.round(n * 100) / 100).toString();
const rgb = ([r, g, b]: Rgb) => `${fmt(r / 255)} ${fmt(g / 255)} ${fmt(b / 255)}`;

export class SimplePdf {
  private ops: string[] = [];
  private pages: string[][] = [this.ops];
  private y = PAGE_HEIGHT - MARGIN;

  readonly contentWidth = CONTENT_WIDTH;

  private ensureSpace(height: number) {
    if (this.y - height >= MARGIN) return;
    this.ops = [];
    this.pages.push(this.ops);
    this.y = PAGE_HEIGHT - MARGIN;
  }

  /** Começa uma nova página se o bloco de `height` pontos não couber na atual. */
  keepTogether(height: number) {
    if (height < PAGE_HEIGHT - MARGIN * 2) this.ensureSpace(height);
  }

  /** Altura que `text` vai ocupar com o estilo dado. */
  measure(text: string, style: TextStyle = {}): number {
    const size = style.size ?? 11;
    const lines = wrapText(text, CONTENT_WIDTH - (style.indent ?? 0), size, style.bold);
    return (style.spaceBefore ?? 0) + lines.length * size * (style.lineHeight ?? 1.35);
  }

  text(text: string, style: TextStyle = {}) {
    const size = style.size ?? 11;
    const indent = style.indent ?? 0;
    const lineHeight = size * (style.lineHeight ?? 1.35);
    this.y -= style.spaceBefore ?? 0;
    for (const line of wrapText(text, CONTENT_WIDTH - indent, size, style.bold)) {
      this.ensureSpace(lineHeight);
      this.y -= lineHeight;
      if (!line) continue;
      const baseline = this.y + (lineHeight - size) / 2 + size * 0.22;
      this.ops.push(
        `BT /${style.bold ? 'F2' : 'F1'} ${fmt(size)} Tf ${rgb(style.color ?? [32, 33, 36])} rg ${fmt(MARGIN + indent)} ${fmt(baseline)} Td ${pdfString(line)} Tj ET`,
      );
    }
  }

  rule({
    color = [232, 234, 237],
    width = 0.75,
    spaceBefore = 8,
    spaceAfter = 8,
  }: { color?: Rgb; width?: number; spaceBefore?: number; spaceAfter?: number } = {}) {
    this.ensureSpace(spaceBefore + spaceAfter);
    this.y -= spaceBefore;
    this.ops.push(
      `${rgb(color)} RG ${fmt(width)} w ${fmt(MARGIN)} ${fmt(this.y)} m ${fmt(PAGE_WIDTH - MARGIN)} ${fmt(this.y)} l S`,
    );
    this.y -= spaceAfter;
  }

  space(height: number) {
    this.y -= height;
  }

  /** Monta o arquivo PDF (todas as partes em ASCII, então o tamanho em bytes é o tamanho da string). */
  toString(title = 'Documento'): string {
    const objects: string[] = [];
    const add = (body: string) => objects.push(body); // número do objeto (1-based)

    const catalogId = add('');
    const pagesId = add('');
    const fontId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const boldId = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
    const infoId = add(`<< /Title ${pdfString(title)} /Producer (Hub GSA) >>`);

    const pageIds = this.pages.map((ops) => {
      const stream = ops.join('\n');
      const contentId = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      return add(
        `<< /Type /Page /Parent ${pagesId} 0 R /MediaBox [0 0 ${PAGE_WIDTH} ${PAGE_HEIGHT}] /Resources << /Font << /F1 ${fontId} 0 R /F2 ${boldId} 0 R >> >> /Contents ${contentId} 0 R >>`,
      );
    });

    objects[catalogId - 1] = `<< /Type /Catalog /Pages ${pagesId} 0 R >>`;
    objects[pagesId - 1] =
      `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let out = '%PDF-1.4\n';
    const offsets = objects.map((body, i) => {
      const offset = out.length;
      out += `${i + 1} 0 obj\n${body}\nendobj\n`;
      return offset;
    });
    const xref = out.length;
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    out += offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
    out += `trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R /Info ${infoId} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return out;
  }

  toBlob(title?: string): Blob {
    return new Blob([this.toString(title)], { type: 'application/pdf' });
  }
}

export function slugifyFileName(value: string): string {
  return (
    value
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'documento'
  );
}

/** Baixa o PDF. Funciona em desktop e celular (no iOS/Android abre o visualizador ou salva em Downloads). */
export function downloadPdf(pdf: SimplePdf, fileName: string, title?: string): void {
  const url = URL.createObjectURL(pdf.toBlob(title));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.pdf') ? fileName : `${fileName}.pdf`;
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
