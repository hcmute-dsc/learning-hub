import { describe, expect, it } from 'vitest';
import { QA_BODY_MAX, QA_TITLE_MAX, type AnswerView } from '@hub/shared';
import {
  bodyError,
  placeLabel,
  questionTag,
  scopeNote,
  reportControl,
  reportedTag,
  sectionTitle,
  titleError,
} from './qa-format';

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

  it('offers "Báo cáo" only on posts a member may report (part 2)', () => {
    const post = { mine: false, reportedByMe: false, hidden: false, covered: false };
    expect(reportControl(post, false)).toBe('form');
    expect(reportControl({ ...post, reportedByMe: true }, false)).toBe('done');
    expect(reportControl({ ...post, mine: true }, false)).toBe('none');
    expect(reportControl({ ...post, covered: true }, false)).toBe('none');
    expect(reportControl({ ...post, hidden: true }, false)).toBe('none');
    expect(reportControl(post, true)).toBe('none');
  });

  it('names the place and the scope of the staff lists', () => {
    const track = { slug: 'git', title: 'Git' };
    expect(placeLabel({ title: 'Bài 3', track })).toBe('Git › Bài 3');
    expect(placeLabel({ title: null, track })).toBe('Git › (bài đã gỡ)');
    expect(scopeNote('all')).toMatch(/Mọi lộ trình/);
    expect(scopeNote([])).toMatch(/chưa phụ trách/);
    expect(scopeNote(['Git', 'SQL'])).toMatch(/Git, SQL/);
  });

  it('tags reported posts for staff', () => {
    expect(reportedTag(0)).toBeNull();
    expect(reportedTag(2)).toBe('Bị báo cáo (2)');
  });
});
