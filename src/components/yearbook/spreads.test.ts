import { describe, expect, it } from 'vitest';
import { buildSpreads, spreadIndexOf, spreadLabel } from './spreads';

describe('buildSpreads', () => {
  it('shows the cover alone on the right, then pairs of pages', () => {
    expect(buildSpreads(5, true)).toEqual([
      [null, 1],
      [2, 3],
      [4, 5],
    ]);
  });

  it('leaves the last page alone on the left when the count is even', () => {
    expect(buildSpreads(4, true)).toEqual([
      [null, 1],
      [2, 3],
      [4, null],
    ]);
  });

  it('shows one page at a time on narrow screens', () => {
    expect(buildSpreads(3, false)).toEqual([
      [1, null],
      [2, null],
      [3, null],
    ]);
  });

  it('returns no spreads for an empty document', () => {
    expect(buildSpreads(0, true)).toEqual([]);
  });
});

describe('spreadIndexOf', () => {
  it('finds the spread that contains a page, keeping position when the layout changes', () => {
    const spreads = buildSpreads(6, true);
    expect(spreadIndexOf(spreads, 1)).toBe(0);
    expect(spreadIndexOf(spreads, 3)).toBe(1);
    expect(spreadIndexOf(spreads, 6)).toBe(3);
    expect(spreadIndexOf(spreads, 99)).toBe(0);
  });
});

describe('spreadLabel', () => {
  it('labels the cover and page ranges', () => {
    expect(spreadLabel([null, 1], 10)).toBe('Capa · 10 páginas');
    expect(spreadLabel([2, 3], 10)).toBe('2–3 de 10');
    expect(spreadLabel([4, null], 4)).toBe('4 de 4');
  });
});
