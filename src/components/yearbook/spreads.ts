export type Spread = readonly [number | null, number | null];

export function buildSpreads(numPages: number, double: boolean): Spread[] {
  if (numPages <= 0) return [];
  if (!double) return Array.from({ length: numPages }, (_, i) => [i + 1, null] as const);
  const spreads: Spread[] = [[null, 1]];
  for (let page = 2; page <= numPages; page += 2) {
    spreads.push([page, page + 1 <= numPages ? page + 1 : null]);
  }
  return spreads;
}

export function spreadIndexOf(spreads: Spread[], page: number): number {
  const index = spreads.findIndex(([left, right]) => left === page || right === page);
  return index === -1 ? 0 : index;
}

export function spreadLabel([left, right]: Spread, numPages: number): string {
  const pages = [left, right].filter((p): p is number => p !== null);
  if (pages.length === 1 && pages[0] === 1) return `Capa · ${numPages} páginas`;
  return `${pages.join('–')} de ${numPages}`;
}
