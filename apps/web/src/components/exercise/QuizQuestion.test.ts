import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import type { QuizQuestionView } from '@hub/shared';
import { QuizQuestion } from './QuizQuestion';

const question: QuizQuestionView = {
  id: 'q1',
  type: 'multiple',
  prompt: 'Những dòng nào là JSON hợp lệ?',
  options: ['{"a": 1}', "{'a': 1}"],
};

const render = (number?: number) =>
  renderToStaticMarkup(
    createElement(QuizQuestion, {
      question,
      number,
      value: undefined,
      onChange: () => {},
      feedback: null,
    }),
  );

describe('QuizQuestion', () => {
  it('numbers the question inside a quiz', () => {
    const html = render(3);
    expect(html).toContain('>3</span>');
    expect(html).toContain('Câu 3.');
  });

  // learning-hub#303: a spaced-review card has one question; "1" on card 9/10 was confusing
  it('shows no number when the question stands alone', () => {
    const html = render();
    expect(html).not.toMatch(/>\d+<\/span>/);
    expect(html).not.toContain('Câu ');
    expect(html).toContain('Những dòng nào là JSON hợp lệ?');
  });
});
