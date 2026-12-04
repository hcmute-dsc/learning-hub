import { describe, expect, it } from 'vitest';
import {
  ASK_AI_PROVIDERS,
  MAX_ASK_URL_LENGTH,
  TRUNCATED_NOTE,
  askUrl,
  buildAskPrompt,
} from './ask-ai';
import { parseAskAiEnabled } from './ask-ai-setting';

describe('buildAskPrompt (learning-hub#327)', () => {
  it('puts the track and page in the question, and fences code', () => {
    const prompt = buildAskPrompt({
      kind: 'code',
      text: 'git commit -m "init"\n',
      context: { trackTitle: 'Git & GitHub', pageTitle: 'Commit đầu tiên' },
    });
    expect(prompt).toContain('lộ trình “Git & GitHub”, bài “Commit đầu tiên”');
    expect(prompt).toContain('```\ngit commit -m "init"\n```');
    expect(prompt).not.toContain(TRUNCATED_NOTE);
  });

  it('quotes a selection or a term and leaves out a missing context', () => {
    const prompt = buildAskPrompt({ kind: 'term', text: '  staging area ' });
    expect(prompt).toContain('“staging area”');
    expect(prompt).not.toContain('Mình đang học');
  });

  it('returns null when there is nothing to ask about', () => {
    expect(buildAskPrompt({ kind: 'selection', text: '  \n ' })).toBeNull();
  });

  it('encodes the question into the provider URL', () => {
    const url = askUrl('a & b?');
    expect(url).toBe(`${ASK_AI_PROVIDERS.chatgpt.baseUrl}a%20%26%20b%3F`);
    expect(new URL(url).searchParams.get('q')).toBe('a & b?');
    expect(askUrl('x', 'claude')).toBe('https://claude.ai/new?q=x');
  });

  it('cuts long text so the URL stays under the limit, and says it was cut', () => {
    const code = 'SELECT * FROM học_viên WHERE điểm > 5;\n'.repeat(200);
    const prompt = buildAskPrompt({
      kind: 'code',
      text: code,
      context: { trackTitle: 'SQL', pageTitle: 'WHERE' },
    });
    expect(prompt).not.toBeNull();
    const url = askUrl(prompt!);
    expect(url.length).toBeLessThanOrEqual(MAX_ASK_URL_LENGTH);
    expect(url.length).toBeGreaterThan(MAX_ASK_URL_LENGTH - 30);
    expect(prompt).toContain(TRUNCATED_NOTE);
    expect(prompt).toContain('lộ trình “SQL”, bài “WHERE”');
    expect(prompt).toMatch(/…\n```/);
  });

  it('never splits a character made of two code units', () => {
    const prompt = buildAskPrompt({ kind: 'selection', text: '😀'.repeat(500) }, 'chatgpt', 300);
    expect(prompt).not.toBeNull();
    expect(() => encodeURIComponent(prompt!)).not.toThrow();
  });
});

describe('parseAskAiEnabled', () => {
  it('is on by default and off only when the learner turned it off', () => {
    expect(parseAskAiEnabled(null)).toBe(true);
    expect(parseAskAiEnabled('on')).toBe(true);
    expect(parseAskAiEnabled('off')).toBe(false);
  });
});
