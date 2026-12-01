import { publishMode } from './publish-mode';

describe('publishMode', () => {
  it('publishes a draft and restores an older version', () => {
    expect(publishMode('draft')).toBe('publish');
    expect(publishMode('superseded')).toBe('restore');
  });

  // learning-hub#167: fill a new catalog column without a new content commit
  it('applies the live version again', () => {
    expect(publishMode('published')).toBe('reapply');
  });

  it('never publishes a rejected version', () => {
    expect(publishMode('rejected')).toBeNull();
    expect(publishMode('anything else')).toBeNull();
  });
});
