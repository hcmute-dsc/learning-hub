import { describe, expect, it } from 'vitest';
import { QA_BODY_MAX, QA_TITLE_MAX, type AnswerView } from '@hub/shared';
import { bodyError, questionTag, sectionTitle, titleError } from './qa-format';

const answer = { id: 'a' } as AnswerView;

describe('qa-format (learning-hub#139)', () => {
  it('asks for some text and keeps it under the limits', () => {
    expect(bodyError('   ')).toBe('Hãy viết nội dung.');
    expect(bodyError('x'.repeat(QA_BODY_MAX + 1))).toMatch(/tối đa/);
    expect(bodyError('  Vì sao git push bị từ chối?  ')).toBeNull();
    expect(titleError('')).toBeNull();
    expect(titleError('x'.repeat(QA_TITLE_MAX + 1))).toMatch(/tối đa/);
  });

  it('counts questions in the heading', () => {
    expect(sectionTitle(0)).toBe('Hỏi đáp');
    expect(sectionTitle(3)).toBe('Hỏi đáp (3)');
  });

  it('tags a question by what it needs', () => {
    expect(questionTag({ status: 'open', answers: [] })).toEqual({
      label: 'Chưa có trả lời',
      tone: 'open',
    });
    expect(questionTag({ status: 'open', answers: [answer, answer] }).label).toBe('2 trả lời');
    expect(questionTag({ status: 'resolved', answers: [answer] }).tone).toBe('done');
    expect(questionTag({ status: 'hidden', answers: [] }).label).toBe('Đã ẩn');
  });
});
