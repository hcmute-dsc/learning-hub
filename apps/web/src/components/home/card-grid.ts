/**
 * Pure layout helper for CardGrid (tested in card-grid.test.ts).
 * Balances 5 or 7 cards across a 6-column desktop grid so the last row has no awkward empty slot.
 */
export function bentoSpanClass(index: number, total: number): string {
  if (total === 5 || total === 7) {
    return index < 3 ? 'lg:col-span-2' : 'lg:col-span-3';
  }
  return 'lg:col-span-2';
}
