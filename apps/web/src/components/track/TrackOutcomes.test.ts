import { describe, expect, it } from 'vitest';
import { outcomeItems } from './TrackOutcomes';

const modules = [
  { id: 'm1', title: 'Nền tảng', summary: 'Bảng và `SELECT`.' },
  { id: 'm2', title: 'Kết bảng', summary: null },
];

describe('outcomeItems', () => {
  it('uses the track outcomes when the API returns them (learning-hub#167)', () => {
    expect(outcomeItems(['Viết câu SELECT', 'Dùng JOIN'], modules)).toEqual([
      { key: 'o0', text: 'Viết câu SELECT' },
      { key: 'o1', text: 'Dùng JOIN' },
    ]);
  });

  it('falls back to the chapters until then', () => {
    expect(outcomeItems(undefined, modules)).toEqual([
      { key: 'm1', title: 'Nền tảng', text: 'Bảng và `SELECT`.' },
      { key: 'm2', title: 'Kết bảng', text: null },
    ]);
    expect(outcomeItems([], [])).toEqual([]);
  });
});
