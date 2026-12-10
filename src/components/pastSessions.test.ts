import { describe, expect, it } from 'vitest';
import { normalizeAllCaps } from './pastSessions';

describe('normalizeAllCaps', () => {
  it('converts all-caps titles to sentence case, keeping product names', () => {
    expect(normalizeAllCaps('INTRODUÇÃO AO GOOGLE GEMINI')).toBe('Introdução ao Google Gemini');
    expect(normalizeAllCaps('SESSÃO 07 DE GOOGLE GEMINI')).toBe('Sessão 07 de Google Gemini');
    expect(normalizeAllCaps('SESSÃO 07 de GEMINI')).toBe('Sessão 07 de Gemini');
    expect(normalizeAllCaps('NOVIDADES DA IA')).toBe('Novidades da IA');
    expect(normalizeAllCaps('WORKSHOP')).toBe('Workshop');
  });

  it('keeps titles that are not fully uppercase', () => {
    expect(normalizeAllCaps('Canvas com base de dados')).toBe('Canvas com base de dados');
    expect(normalizeAllCaps('Dicas de IA')).toBe('Dicas de IA');
    expect(normalizeAllCaps('2025')).toBe('2025');
  });
});
