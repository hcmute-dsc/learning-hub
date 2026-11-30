import { QA_BODY_MAX, QA_TITLE_MAX, type QuestionView } from '@hub/shared';

/** Pure helpers for the "Hỏi đáp" section (learning-hub#139), tested in qa-format.test.ts. */

/** Error under a text box, or null when it can be sent (the API checks again). */
export function bodyError(text: string): string | null {
  const body = text.trim();
  if (!body) return 'Hãy viết nội dung.';
  if (body.length > QA_BODY_MAX) return `Nội dung dài tối đa ${QA_BODY_MAX} ký tự.`;
  return null;
}

export function titleError(text: string): string | null {
  return text.trim().length > QA_TITLE_MAX ? `Tiêu đề dài tối đa ${QA_TITLE_MAX} ký tự.` : null;
}

/** "Hỏi đáp (3)", counting the questions the viewer sees. */
export function sectionTitle(count: number): string {
  return count > 0 ? `Hỏi đáp (${count})` : 'Hỏi đáp';
}

/** Small tag next to a question: what it needs, or that it is done or hidden. */
export function questionTag(q: Pick<QuestionView, 'status' | 'answers'>): {
  label: string;
  tone: 'open' | 'done' | 'hidden';
} {
  if (q.status === 'hidden') return { label: 'Đã ẩn', tone: 'hidden' };
  if (q.status === 'resolved') return { label: 'Đã giải quyết', tone: 'done' };
  if (q.answers.length === 0) return { label: 'Chưa có trả lời', tone: 'open' };
  return { label: `${q.answers.length} trả lời`, tone: 'open' };
}

/** Shown instead of answers on an exercise the viewer has not completed (the API sends no text). */
export const SPOILER_NOTE =
  'Câu trả lời ở bài tập có thể chứa lời giải, nên được che cho đến khi bạn làm xong bài này. Câu trả lời cho câu hỏi của bạn thì bạn vẫn xem được.';
