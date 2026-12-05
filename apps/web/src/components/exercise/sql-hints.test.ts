import { describe, expect, it } from 'vitest';
import { githubSlug } from '@/components/markdown/heading-ids';
import { getSqlHints } from './sql-hints';

const GROUP_BY_ERROR =
  'column "payments.order_id" must appear in the GROUP BY clause or be used in an aggregate function';

function ids(sql: string, error?: string): string[] {
  return getSqlHints({ sql, error }).map((hint) => hint.id);
}

describe('column-not-grouped', () => {
  it('fires on the PostgreSQL GROUP BY error', () => {
    expect(ids('SELECT order_id, MAX(amount) FROM payments', GROUP_BY_ERROR)).toContain(
      'column-not-grouped',
    );
  });

  it('does not fire on an unrelated error', () => {
    expect(ids('SELECT 1', 'relation "payments" does not exist')).not.toContain(
      'column-not-grouped',
    );
  });
});

describe('aggregate-in-where', () => {
  const error = 'aggregate functions are not allowed in WHERE';

  it('fires when an aggregate is used in WHERE', () => {
    expect(ids('SELECT status FROM orders WHERE COUNT(*) >= 3', error)).toContain(
      'aggregate-in-where',
    );
  });

  it('does not fire when the same condition is in HAVING', () => {
    expect(ids('SELECT status FROM orders GROUP BY status HAVING COUNT(*) >= 3')).not.toContain(
      'aggregate-in-where',
    );
  });
});

describe('alias-in-where-or-having', () => {
  const sqlWithAlias =
    'SELECT status, COUNT(*) AS so_don FROM orders GROUP BY status HAVING so_don >= 3';
  const error = 'column "so_don" does not exist';

  it('fires when a SELECT alias is used in HAVING', () => {
    expect(ids(sqlWithAlias, error)).toContain('alias-in-where-or-having');
  });

  it('does not fire when the name is not an alias of this query', () => {
    expect(ids('SELECT status FROM orders WHERE so_don >= 3', error)).not.toContain(
      'alias-in-where-or-having',
    );
  });

  it('does not fire when the alias is used in ORDER BY, which is allowed', () => {
    const sql =
      'SELECT status, COUNT(*) AS so_don FROM orders GROUP BY status ORDER BY so_don DESC';
    expect(ids(sql, error)).not.toContain('alias-in-where-or-having');
  });
});

describe('ambiguous-column-in-join', () => {
  it('fires on the ambiguous column error', () => {
    expect(
      ids(
        'SELECT customer_id FROM orders JOIN customers ON customers.customer_id = orders.customer_id',
        'column reference "customer_id" is ambiguous',
      ),
    ).toContain('ambiguous-column-in-join');
  });

  it('does not fire when the column is qualified', () => {
    expect(
      ids('SELECT o.customer_id FROM orders o JOIN customers c ON c.customer_id = o.customer_id'),
    ).not.toContain('ambiguous-column-in-join');
  });
});

describe('sum-times-sum', () => {
  it('fires when two sums are multiplied', () => {
    expect(ids('SELECT SUM(quantity) * SUM(unit_price) AS sai FROM order_items')).toContain(
      'sum-times-sum',
    );
  });

  it('does not fire on the correct per-row sum', () => {
    expect(ids('SELECT SUM(quantity * unit_price) AS dung FROM order_items')).not.toContain(
      'sum-times-sum',
    );
  });

  it('does not fire on a ratio of two sums', () => {
    expect(ids('SELECT SUM(a) * 100.0 / SUM(b) FROM t')).not.toContain('sum-times-sum');
  });
});

describe('count-star-after-left-join', () => {
  it('fires on COUNT(*) with a LEFT JOIN', () => {
    expect(
      ids(
        'SELECT c.customer_id, COUNT(*) AS dem_sao FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id GROUP BY c.customer_id',
      ),
    ).toContain('count-star-after-left-join');
  });

  it('does not fire when counting the right-hand column', () => {
    expect(
      ids(
        'SELECT c.customer_id, COUNT(o.order_id) AS dem_don FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id GROUP BY c.customer_id',
      ),
    ).not.toContain('count-star-after-left-join');
  });

  it('does not fire on COUNT(*) with an INNER JOIN', () => {
    expect(
      ids('SELECT COUNT(*) FROM orders o JOIN customers c ON c.customer_id = o.customer_id'),
    ).not.toContain('count-star-after-left-join');
  });

  it('ignores COUNT(*) written only in a comment', () => {
    expect(
      ids(
        'SELECT COUNT(o.order_id) FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id -- COUNT(*)',
      ),
    ).not.toContain('count-star-after-left-join');
  });
});

describe('left-join-condition-in-where', () => {
  it('fires on a condition on the right table in WHERE', () => {
    expect(
      ids(
        "SELECT c.full_name, COUNT(o.order_id) FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id WHERE o.status = 'paid' GROUP BY c.full_name",
      ),
    ).toContain('left-join-condition-in-where');
  });

  it('does not fire when the condition is in ON', () => {
    expect(
      ids(
        "SELECT c.full_name, COUNT(o.order_id) FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id AND o.status = 'paid' GROUP BY c.full_name",
      ),
    ).not.toContain('left-join-condition-in-where');
  });

  it('does not fire on an IS NULL check for an anti-join', () => {
    expect(
      ids(
        'SELECT c.customer_id FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id WHERE o.order_id IS NULL',
      ),
    ).not.toContain('left-join-condition-in-where');
  });

  it('does not fire on a condition on the left table', () => {
    expect(
      ids(
        'SELECT c.customer_id, COUNT(o.order_id) FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id WHERE c.customer_id IN (15, 16, 17) GROUP BY c.customer_id',
      ),
    ).not.toContain('left-join-condition-in-where');
  });
});

describe('hints', () => {
  it('link to the "Lỗi thường gặp" section of the right lesson', () => {
    const [hint] = getSqlHints({ sql: 'SELECT 1', error: GROUP_BY_ERROR });
    expect(hint.lessonPath).toBe(
      'tracks/sql-30-days/modules/02-aggregation-and-joins/lessons/09-group-by-having.md',
    );
    expect(hint.anchor).toBe(githubSlug('Lỗi thường gặp'));
    expect(hint.anchor).not.toBe('');
  });

  it('address the learner as "bạn"', () => {
    const hints = getSqlHints({
      sql: 'SELECT SUM(quantity) * SUM(unit_price) FROM order_items',
      error: 'aggregate functions are not allowed in WHERE',
    });
    expect(hints.length).toBeGreaterThan(0);
    for (const hint of hints) {
      expect(hint.message).toMatch(/bạn/i);
    }
  });

  it('stays silent on correct answers from chapter 2', () => {
    const correct = [
      'SELECT SUM(quantity * unit_price) AS dung FROM order_items WHERE order_id = 13',
      'SELECT o.order_id, c.full_name FROM orders o JOIN customers c ON o.customer_id = c.customer_id ORDER BY o.order_id LIMIT 3',
      'SELECT c.customer_id, c.full_name, COUNT(o.order_id) AS dem_don FROM customers c LEFT JOIN orders o ON o.customer_id = c.customer_id WHERE c.customer_id IN (15, 16, 17) GROUP BY c.customer_id, c.full_name ORDER BY c.customer_id',
      'SELECT status, COUNT(*) AS so_don FROM orders GROUP BY status HAVING COUNT(*) >= 3',
      'SELECT order_id, amount FROM payments ORDER BY amount DESC LIMIT 1',
    ];
    for (const sql of correct) {
      expect(getSqlHints({ sql })).toEqual([]);
    }
  });
});
