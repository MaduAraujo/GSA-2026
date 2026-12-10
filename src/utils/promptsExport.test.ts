import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPromptsPdf, exportPromptsAsPdf } from './promptsExport';
import { makePrompt } from '../test/factories';

describe('buildPromptsPdf', () => {
  it('includes each prompt title and text, keeping line breaks', () => {
    const pdf = buildPromptsPdf([makePrompt({ title: 'Resumo', promptText: 'Linha 1\nLinha 2' })]).toString();
    expect(pdf).toContain('(Resumo)');
    expect(pdf).toContain('(Linha 1)');
    expect(pdf).toContain('(Linha 2)');
  });

  it('shows a fallback message when no prompts are selected', () => {
    expect(buildPromptsPdf([]).toString()).toContain('(Nenhum prompt selecionado.)');
  });
});

describe('exportPromptsAsPdf', () => {
  afterEach(() => vi.restoreAllMocks());

  it('downloads the PDF file', () => {
    URL.createObjectURL = vi.fn(() => 'blob:pdf');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    expect(exportPromptsAsPdf([makePrompt()])).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
  });

  it('returns false when the file cannot be generated', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => {
      throw new Error('fail');
    });
    expect(exportPromptsAsPdf([makePrompt()])).toBe(false);
  });
});
