import { describe, expect, it } from 'vitest';
import { UI_TERMS } from './labels';

describe('UI_TERMS (#265)', () => {
  it('defines canonical Vietnamese labels for shared concepts', () => {
    expect(UI_TERMS.track).toBe('Lộ trình');
    expect(UI_TERMS.contentError).toBe('Lỗi nội dung');
    expect(UI_TERMS.progressReport).toBe('Báo cáo tiến độ');
    expect(UI_TERMS.abuseReport).toBe('Báo vi phạm');
    expect(UI_TERMS.discordPost).toBe('Đăng Discord');
    expect(UI_TERMS.rubric).toBe('Tiêu chí chấm');
  });
});
