import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { CONTRIBUTE_LINKS } from '@/lib/contribute';
import ErrorPage from './error';

describe('ErrorPage (#257)', () => {
  it('shows digest box, copy button, support link and dashboard link when digest exists', () => {
    const err = Object.assign(new Error('boom'), { digest: 'err-digest-123' });
    const html = renderToStaticMarkup(createElement(ErrorPage, { error: err, reset: () => {} }));
    expect(html).toContain('err-digest-123');
    expect(html).toContain('gửi mã bên dưới');
    expect(html).toContain('Chép mã');
    expect(html).toContain(CONTRIBUTE_LINKS.appBug);
    expect(html).toContain('href="/dashboard"');
  });

  it('omits digest wording and copy button when digest is absent', () => {
    const err = new Error('boom');
    const html = renderToStaticMarkup(createElement(ErrorPage, { error: err, reset: () => {} }));
    expect(html).not.toContain('gửi mã');
    expect(html).not.toContain('Chép mã');
    expect(html).toContain(CONTRIBUTE_LINKS.appBug);
    expect(html).toContain('href="/dashboard"');
  });
});
