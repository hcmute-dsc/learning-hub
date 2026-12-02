import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { MarkLessonDone } from './MarkLessonDone';

describe('MarkLessonDone (#249)', () => {
  it('renders the primary mark-done button while not completed', () => {
    const html = renderToStaticMarkup(
      createElement(MarkLessonDone, {
        lessonId: 'l-1',
        status: 'not_started',
        next: { kind: 'lesson', id: 'l-2', title: 'Bài 2' },
      }),
    );
    expect(html).toContain('Đánh dấu đã học');
    expect(html).not.toContain('Bài sau');
  });

  it('shows a "Bài sau" link once the lesson is completed', () => {
    const html = renderToStaticMarkup(
      createElement(MarkLessonDone, {
        lessonId: 'l-1',
        status: 'completed',
        next: { kind: 'exercise', id: 'ex-2', title: 'Bài tập 2' },
      }),
    );
    expect(html).toContain('Bạn đã học xong bài này.');
    expect(html).toContain('Bài sau');
    expect(html).toContain('/exercises/ex-2');
  });

  it('uses useMutation for router.refresh and keeps lesson/exercise routes free of loading.tsx', () => {
    const src = readFileSync(resolve(__dirname, 'MarkLessonDone.tsx'), 'utf8');
    expect(src).toContain('useMutation');
    expect(existsSync(resolve(__dirname, '../../app/lessons/[id]/loading.tsx'))).toBe(false);
    expect(existsSync(resolve(__dirname, '../../app/exercises/[id]/loading.tsx'))).toBe(false);
  });
});
