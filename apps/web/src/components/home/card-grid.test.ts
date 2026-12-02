import { describe, expect, it } from 'vitest';
import { bentoSpanClass } from './card-grid';

describe('bentoSpanClass', () => {
  it('balances 5 cards into 3 + 2 on a 6-column desktop grid', () => {
    expect([0, 1, 2, 3, 4].map((i) => bentoSpanClass(i, 5))).toEqual([
      'lg:col-span-2',
      'lg:col-span-2',
      'lg:col-span-2',
      'lg:col-span-3',
      'lg:col-span-3',
    ]);
  });

  it('balances 7 cards into 3 + 2 + 2 on a 6-column desktop grid', () => {
    expect([0, 1, 2, 3, 4, 5, 6].map((i) => bentoSpanClass(i, 7))).toEqual([
      'lg:col-span-2',
      'lg:col-span-2',
      'lg:col-span-2',
      'lg:col-span-3',
      'lg:col-span-3',
      'lg:col-span-3',
      'lg:col-span-3',
    ]);
  });

  it('gives 3 equal columns for other counts', () => {
    expect([0, 1, 2].map((i) => bentoSpanClass(i, 3))).toEqual([
      'lg:col-span-2',
      'lg:col-span-2',
      'lg:col-span-2',
    ]);
  });
});
