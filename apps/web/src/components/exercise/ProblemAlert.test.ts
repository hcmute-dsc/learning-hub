import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { ProblemDetails } from '@hub/shared';
import { formatProblem } from './problem-alert';
import { ProblemAlert } from './ProblemAlert';

const problem = (overrides: Partial<ProblemDetails>): ProblemDetails => ({
  type: 'about:blank',
  title: 'Error',
  status: 400,
  code: 'BAD_REQUEST',
  ...overrides,
});

describe('formatProblem & ProblemAlert (#255, #257)', () => {
  it('hides English API titles and keeps only the Vietnamese message', () => {
    const p = problem({ status: 404, code: 'NOT_FOUND', title: 'Submission not found' });
    const formatted = formatProblem(p);
    expect(formatted.headline).toContain('Không tìm thấy');
    expect(formatted.extra).toBeNull();
    const html = renderToStaticMarkup(createElement(ProblemAlert, { problem: p }));
    expect(html).not.toContain('Submission not found');
  });

  it('hides raw English Zod errors and technical field paths', () => {
    const p = problem({
      status: 422,
      code: 'VALIDATION_FAILED',
      title: 'Request validation failed',
      errors: [
        { path: 'body', message: 'Invalid uuid' },
        { path: 'rubricScores', message: 'Thiếu điểm cho tiêu chí "Schema".' },
      ],
    });
    const html = renderToStaticMarkup(createElement(ProblemAlert, { problem: p }));
    expect(html).not.toContain('Request validation failed');
    expect(html).not.toContain('Invalid uuid');
    expect(html).not.toContain('<code>body</code>');
    expect(html).not.toContain('<code>rubricScores</code>');
    expect(html).toContain('Thiếu điểm cho tiêu chí &quot;Schema&quot;.');
  });

  it('keeps specific Vietnamese conflict titles without duplicating identical headlines', () => {
    const specific = formatProblem(
      problem({ status: 409, code: 'CONFLICT', title: 'Một mentor khác vừa nhận review bài này.' }),
    );
    expect(specific.extra).toBe('Một mentor khác vừa nhận review bài này.');

    const duplicate = formatProblem(
      problem({
        status: 403,
        code: 'FORBIDDEN',
        title: 'Bạn không có quyền thực hiện thao tác này.',
      }),
    );
    expect(duplicate.extra).toBeNull();
  });

  it('shows requestId only for 5xx server errors', () => {
    const serverErr = renderToStaticMarkup(
      createElement(ProblemAlert, {
        problem: problem({ status: 500, code: 'INTERNAL_ERROR', requestId: 'req-500-xyz' }),
      }),
    );
    expect(serverErr).toContain('req-500-xyz');

    const clientErr = renderToStaticMarkup(
      createElement(ProblemAlert, {
        problem: problem({ status: 422, code: 'VALIDATION_FAILED', requestId: 'req-422-hide' }),
      }),
    );
    expect(clientErr).not.toContain('req-422-hide');
  });

  it('keeps an empty alert live region mounted when problem is null', () => {
    const html = renderToStaticMarkup(createElement(ProblemAlert, { problem: null }));
    expect(html).toBe('<div aria-live="assertive" role="alert"></div>');
  });
});
