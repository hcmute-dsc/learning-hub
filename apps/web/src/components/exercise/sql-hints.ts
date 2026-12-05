import { githubSlug } from '@/components/markdown/heading-ids';

/**
 * Automatic feedback for common SQL mistakes in chapter 2 (aggregation and joins) of the
 * sql-30-days track (learning-hub#323, epic E13). Each rule is a pattern on the learner's
 * SQL and/or the database error, mapped to a short Vietnamese hint and a link to the
 * "Lỗi thường gặp" section of the lesson that explains it.
 *
 * Rules are pure and table-driven so a mentor can add one without touching the caller.
 * Rules never print the answer: a hint names the idea to check, not the query to write.
 * Heuristic rules (SUM times SUM, COUNT(*) after LEFT JOIN, condition on the LEFT JOIN
 * table in WHERE) read the SQL text, so they may fire on an unusual but correct query.
 * Keep their hints phrased as something to check. Tested in sql-hints.test.ts.
 */

export interface SqlHintInput {
  /** The learner's SQL as submitted */
  sql: string;
  /** The PostgreSQL error message, when the query failed */
  error?: string;
}

export interface SqlHint {
  id: string;
  /** Vietnamese, addressed to "bạn" */
  message: string;
  /** Repo-relative path of the lesson in the track repo (resolve it with trackContentLinks) */
  lessonPath: string;
  /** Heading anchor of the "Lỗi thường gặp" section, as the Markdown renderer makes it */
  anchor: string;
}

interface SqlHintRule {
  id: string;
  lessonPath: string;
  message: string;
  matches: (input: { sql: string; error: string }) => boolean;
}

const TRACK = 'tracks/sql-30-days/modules/02-aggregation-and-joins/lessons';
const LESSON_AGGREGATE = `${TRACK}/08-aggregate-functions.md`;
const LESSON_GROUP_BY = `${TRACK}/09-group-by-having.md`;
const LESSON_JOIN = `${TRACK}/10-join.md`;

/** Words that can follow a table name in a FROM/JOIN clause without being an alias. */
const NOT_ALIAS = new Set([
  'ON',
  'USING',
  'WHERE',
  'JOIN',
  'LEFT',
  'RIGHT',
  'INNER',
  'OUTER',
  'FULL',
  'CROSS',
  'GROUP',
  'ORDER',
  'HAVING',
  'LIMIT',
]);

/** SQL with `--` comments removed, so commented-out code cannot trigger a rule. */
function code(sql: string): string {
  return sql.replace(/--[^\n]*/g, '');
}

/** Qualifier (alias or table name) of the first LEFT JOIN, or null. */
function leftJoinQualifier(sql: string): string | null {
  const m = /\bLEFT\s+(?:OUTER\s+)?JOIN\s+(\w+)(?:\s+(?:AS\s+)?(\w+))?/i.exec(sql);
  if (!m) return null;
  const alias = m[2];
  return alias && !NOT_ALIAS.has(alias.toUpperCase()) ? alias : m[1];
}

/** Text of the WHERE clause (up to the next clause), or '' when there is none. */
function whereClause(sql: string): string {
  const m = /\bWHERE\b([\s\S]*?)(?:\bGROUP\s+BY\b|\bHAVING\b|\bORDER\s+BY\b|\bLIMIT\b|$)/i.exec(
    sql,
  );
  return m ? m[1] : '';
}

const RULES: SqlHintRule[] = [
  {
    id: 'column-not-grouped',
    lessonPath: LESSON_GROUP_BY,
    message:
      'Cột bạn chọn không nằm trong GROUP BY và cũng không nằm trong hàm tổng hợp. Bạn hãy hỏi: mỗi nhóm có đúng một giá trị cho cột này không? Nếu không, hãy đưa cột vào GROUP BY hoặc bọc trong hàm tổng hợp.',
    matches: ({ error }) => /must appear in the GROUP BY clause/i.test(error),
  },
  {
    id: 'aggregate-in-where',
    lessonPath: LESSON_GROUP_BY,
    message:
      'Bạn đang dùng hàm tổng hợp trong WHERE. WHERE lọc từng dòng trước khi nhóm, nên điều kiện trên kết quả nhóm phải đặt ở HAVING.',
    matches: ({ error }) => /aggregate functions are not allowed in WHERE/i.test(error),
  },
  {
    id: 'alias-in-where-or-having',
    lessonPath: LESSON_GROUP_BY,
    message:
      'Bạn đang dùng tên đặt sau AS trong WHERE hoặc HAVING. Các mệnh đề này chạy trước SELECT, nên tên đó chưa tồn tại. Bạn hãy viết lại đúng biểu thức đã đặt sau AS.',
    matches: ({ sql, error }) => {
      const m = /column "?(\w+)"? does not exist/i.exec(error);
      if (!m) return false;
      const alias = m[1];
      const defined = new RegExp(`\\bAS\\s+${alias}\\b`, 'i').test(sql);
      const usedLater = new RegExp(`\\b(WHERE|HAVING)\\b[\\s\\S]*\\b${alias}\\b`, 'i').test(sql);
      return defined && usedLater;
    },
  },
  {
    id: 'ambiguous-column-in-join',
    lessonPath: LESSON_JOIN,
    message:
      'Cột này có trong nhiều bảng nên PostgreSQL không biết bạn muốn bảng nào. Khi JOIN, bạn hãy ghi alias trước tên cột, ví dụ alias.ten_cot.',
    matches: ({ error }) => /is ambiguous/i.test(error),
  },
  {
    id: 'sum-times-sum',
    lessonPath: LESSON_AGGREGATE,
    message:
      'Bạn đang nhân hai tổng với nhau. Cách này ghép số lượng của dòng này với giá của dòng khác. Hãy tính tiền từng dòng bên trong SUM rồi mới cộng.',
    matches: ({ sql }) => /\bSUM\s*\([^()]*\)\s*\*\s*SUM\s*\(/i.test(sql),
  },
  {
    id: 'count-star-after-left-join',
    lessonPath: LESSON_JOIN,
    message:
      'Sau LEFT JOIN, dòng không khớp vẫn được giữ lại với cột bên phải là NULL, nên COUNT(*) vẫn đếm dòng đó. Bạn hãy kiểm tra xem nên đếm cột của bảng bên phải, và khách chưa có bản ghi nào sẽ ra bao nhiêu.',
    matches: ({ sql }) =>
      /\bLEFT\s+(?:OUTER\s+)?JOIN\b/i.test(sql) && /\bCOUNT\s*\(\s*\*\s*\)/i.test(sql),
  },
  {
    id: 'left-join-condition-in-where',
    lessonPath: LESSON_JOIN,
    message:
      'Bạn đặt điều kiện trên bảng bên phải của LEFT JOIN trong WHERE. Điều kiện này loại các dòng NULL và làm LEFT JOIN thành INNER JOIN. Bạn hãy thử đưa điều kiện đó vào ON.',
    matches: ({ sql }) => {
      const qualifier = leftJoinQualifier(sql);
      if (!qualifier) return false;
      const where = whereClause(sql);
      return new RegExp(
        `\\b${qualifier}\\.\\w+\\s*(=|<>|!=|<=|>=|<|>|\\bIN\\b|\\bLIKE\\b)`,
        'i',
      ).test(where);
    },
  },
];

/** Vietnamese hints for the rules that match this query and error, in table order. */
export function getSqlHints(input: SqlHintInput): SqlHint[] {
  const normalized = { sql: code(input.sql), error: input.error ?? '' };
  return RULES.filter((rule) => rule.matches(normalized)).map((rule) => ({
    id: rule.id,
    message: rule.message,
    lessonPath: rule.lessonPath,
    anchor: githubSlug('Lỗi thường gặp'),
  }));
}
