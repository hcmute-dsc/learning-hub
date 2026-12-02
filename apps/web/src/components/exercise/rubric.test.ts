import { describe, expect, it } from 'vitest';
import { rubricShares } from './rubric';

describe('rubricShares', () => {
  it('turns relative weights into percents', () => {
    expect(rubricShares([{ weight: 2 }, { weight: 1 }, { weight: 1 }])).toEqual([50, 25, 25]);
  });

  it('gives zeros when nothing has weight', () => {
    expect(rubricShares([{ weight: 0 }, { weight: 0 }])).toEqual([0, 0]);
    expect(rubricShares([])).toEqual([]);
  });

  it('ignores negative weights', () => {
    expect(rubricShares([{ weight: -1 }, { weight: 3 }])).toEqual([0, 100]);
  });

  it('always sums to 100% using largest-remainder rounding (learning-hub#206)', () => {
    const docker = rubricShares([{ weight: 3 }, { weight: 2 }, { weight: 1 }, { weight: 2 }]);
    expect(docker).toEqual([38, 25, 12, 25]);
    expect(docker.reduce((a, b) => a + b, 0)).toBe(100);

    const thirds = rubricShares([{ weight: 1 }, { weight: 1 }, { weight: 1 }]);
    expect(thirds).toEqual([34, 33, 33]);
    expect(thirds.reduce((a, b) => a + b, 0)).toBe(100);
  });
});
