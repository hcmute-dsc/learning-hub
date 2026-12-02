import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { AskForm } from './QaForms';

describe('QaForms (#261, #278)', () => {
  it('explains code-block syntax inline and offers the Markdown help trigger', () => {
    const html = renderToStaticMarkup(
      createElement(AskForm, {
        target: { kind: 'lesson', id: '00000000-0000-0000-0000-000000000001' },
      }),
    );
    expect(html).toContain('```');
    expect(html).toContain('Cách viết');
    expect(html).toContain('Đặt câu hỏi');
  });

  it('uses ConfirmDialog instead of window.confirm and replaces raw "rubric" labels', () => {
    const qaSrc = readFileSync(resolve(__dirname, 'QaForms.tsx'), 'utf8');
    expect(qaSrc).not.toContain('window.confirm');
    expect(qaSrc).toContain('ConfirmDialog');

    const peerSrc = readFileSync(resolve(__dirname, '../peer-review/PeerReviewForm.tsx'), 'utf8');
    const reviewSrc = readFileSync(resolve(__dirname, '../review/ReviewForm.tsx'), 'utf8');
    expect(peerSrc).not.toContain('theo rubric');
    expect(reviewSrc).not.toContain('theo rubric');
    expect(reviewSrc).toContain('Chấm theo tiêu chí');
  });
});
