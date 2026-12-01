import { describe, expect, it } from 'vitest';
import { communityNote, communityTitle, SOLUTION_LINK_LABEL } from './community-format';

describe('community-format (learning-hub#40)', () => {
  it('counts the members who share in the heading', () => {
    expect(communityTitle(0)).toBe('Lời giải cộng đồng');
    expect(communityTitle(4)).toBe('Lời giải cộng đồng (4)');
  });

  it('explains the lock before the member completed the exercise', () => {
    expect(communityNote({ unlocked: false, total: 3 })).toMatch(
      /^3 bạn đã chia sẻ.*Hoàn thành bài này/,
    );
    expect(communityNote({ unlocked: false, total: 0 })).toMatch(/Hoàn thành bài này/);
  });

  it('invites the first share when the list is empty', () => {
    expect(communityNote({ unlocked: true, total: 0 })).toMatch(/người đầu tiên/);
    expect(communityNote({ unlocked: true, total: 2 })).toMatch(/mới nhất trước/);
  });

  it('names the link by kind', () => {
    expect(SOLUTION_LINK_LABEL.github_pr).toBe('Xem pull request');
    expect(SOLUTION_LINK_LABEL.link).toBe('Xem bài làm');
  });
});
