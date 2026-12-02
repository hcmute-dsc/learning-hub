import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

import { LinkSubmitForm } from './LinkSubmitForm';

describe('LinkSubmitForm (#249)', () => {
  it('shows the public-repo hint under the URL input by default', () => {
    const html = renderToStaticMarkup(
      createElement(LinkSubmitForm, {
        exerciseId: 'ex-1',
        urlLabel: 'URL repo hoặc pull request trên GitHub',
        urlPlaceholder: 'https://github.com/ten-ban/du-an',
      }),
    );
    expect(html).toContain('Repo phải public');
    expect(html).toContain('Nộp bài');
  });

  it('uses useMutation (router.refresh) so server badges and attempt history update immediately', () => {
    const src = readFileSync(resolve(__dirname, 'LinkSubmitForm.tsx'), 'utf8');
    const hook = readFileSync(resolve(__dirname, '../../lib/use-mutation.ts'), 'utf8');
    expect(src).toContain('useMutation');
    expect(hook).toContain('router.refresh()');
  });
});
