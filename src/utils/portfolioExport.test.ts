import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPortfolioPdf, exportPortfolioAsPdf } from './portfolioExport';
import { makeCertificate, makeProfile } from '../test/factories';

describe('buildPortfolioPdf', () => {
  it('writes the profile and certificates as PDF text, escaping special characters', () => {
    const pdf = buildPortfolioPdf(makeProfile({ name: 'Ana (GSA)' }), [
      makeCertificate({ title: 'Gemini \\ Avançado' }),
    ]).toString();

    expect(pdf.startsWith('%PDF-1.4')).toBe(true);
    expect(pdf.trimEnd().endsWith('%%EOF')).toBe(true);
    expect(pdf).toContain('(Ana \\(GSA\\))');
    expect(pdf).toContain('(Gemini \\\\ Avan\\347ado)');
  });

  it('shows a fallback message when there are no certificates', () => {
    expect(buildPortfolioPdf(makeProfile(), []).toString()).toContain('(Nenhum certificado cadastrado ainda.)');
  });

  it('adds pages when the content does not fit on one', () => {
    const many = Array.from({ length: 40 }, (_, i) => makeCertificate({ id: `c${i}`, title: `Certificado ${i}` }));
    expect(buildPortfolioPdf(makeProfile(), many).toString()).toMatch(/\/Count [2-9]/);
  });
});

describe('exportPortfolioAsPdf', () => {
  afterEach(() => vi.restoreAllMocks());

  it('downloads a .pdf file without opening a popup', () => {
    const open = vi.spyOn(window, 'open');
    URL.createObjectURL = vi.fn(() => 'blob:pdf');
    URL.revokeObjectURL = vi.fn();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe('portfolio-maria-eduarda.pdf');
      expect(this.href).toBe('blob:pdf');
    });

    expect(exportPortfolioAsPdf(makeProfile({ name: 'Maria Eduarda' }), [makeCertificate()])).toBe(true);
    expect(click).toHaveBeenCalledTimes(1);
    expect(open).not.toHaveBeenCalled();
  });

  it('returns false when the file cannot be generated', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    URL.createObjectURL = vi.fn(() => {
      throw new Error('fail');
    });
    expect(exportPortfolioAsPdf(makeProfile(), [makeCertificate()])).toBe(false);
  });
});
