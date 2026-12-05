// Spike for #322: run real SQL exercises of the DSC Shop track on PGlite
// (PostgreSQL compiled to WASM) and measure load time, query time and the
// size of the files a browser would download.
//
// Usage: node tools/pglite-spike/run.mjs
//
// Sources are read from the track repos. By default they are fetched with
// `gh api` (no clone inside this repo). To use local clones instead, set
// TRACK_SQL_DIR (learning-hub-track-sql-30-days) and TRACK_INTER_DIR
// (learning-hub-track-sql-intermediate).

import { PGlite } from '@electric-sql/pglite';
import { execFileSync } from 'node:child_process';
import { readFileSync, statSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { performance } from 'node:perf_hooks';

const HERE = dirname(fileURLToPath(import.meta.url));
const LOAD_RUNS = 3;
const QUERY_RUNS = 5;

const TRACKS = {
  sql30: { repo: 'hcmute-dsc/learning-hub-track-sql-30-days', envDir: process.env.TRACK_SQL_DIR },
  inter: {
    repo: 'hcmute-dsc/learning-hub-track-sql-intermediate',
    envDir: process.env.TRACK_INTER_DIR,
  },
};

const SQL30 = 'tracks/sql-30-days/modules';
const INTER = 'tracks/sql-intermediate/modules';

const CASES = [
  {
    label: 'SELECT + WHERE',
    track: 'sql30',
    path: `${SQL30}/01-foundations/exercises/select-where-exercises/statement.md`,
    match: 'WHERE stock_quantity = 0',
  },
  {
    label: 'GROUP BY + aggregate',
    track: 'sql30',
    path: `${SQL30}/02-aggregation-and-joins/exercises/group-by-having-exercises/statement.md`,
    match: 'GROUP BY category_id',
  },
  {
    label: 'JOIN',
    track: 'sql30',
    path: `${SQL30}/02-aggregation-and-joins/exercises/join-exercises/statement.md`,
    match: "WHERE c.name = 'Điện thoại'",
  },
  {
    label: 'Window function',
    track: 'inter',
    path: `${INTER}/02-window-recursive/exercises/window-functions-exercises/statement.md`,
    match: 'ROW_NUMBER() OVER (PARTITION BY customer_id',
  },
  {
    label: 'CTE (WITH)',
    track: 'inter',
    path: `${INTER}/01-subquery-set-case/exercises/subquery-exercises/statement.md`,
    match: 'WITH theo_thang AS',
  },
];

function readRepoFile(track, path) {
  const { repo, envDir } = TRACKS[track];
  if (envDir) return readFileSync(join(envDir, path), 'utf8');
  const b64 = execFileSync('gh', ['api', `repos/${repo}/contents/${path}`, '--jq', '.content'], {
    encoding: 'utf8',
  });
  return Buffer.from(b64.replace(/\s/g, ''), 'base64').toString('utf8');
}

// Parse the answer SQL and the expected result table of the first answer
// block (<details>) that contains `match`.
function extractExercise(md, match) {
  const blocks = [
    ...md.matchAll(/<details>\s*<summary>Đáp án<\/summary>([\s\S]*?)<\/details>/g),
  ].map((m) => m[1]);
  const block = blocks.find((b) => b.includes(match));
  if (!block) throw new Error(`no answer block contains: ${match}`);
  const sqlMatch = /```sql\n([\s\S]*?)```/.exec(block);
  if (!sqlMatch) throw new Error('answer block has no ```sql fence');
  const sql = sqlMatch[1].trim();
  const resultPart = block.slice(Math.max(0, block.indexOf('Kết quả')));
  const rows = resultPart
    .split('\n')
    .filter((l) => l.trim().startsWith('|'))
    .map((l) =>
      l
        .trim()
        .replace(/^\|/, '')
        .replace(/\|$/, '')
        .split('|')
        .map((c) => c.trim()),
    );
  const [columns, separator, ...expected] = rows;
  if (!separator || !separator[0].startsWith('---'))
    throw new Error('expected result table not found');
  return { sql, columns, expected };
}

const NUMERIC = /^-?\d+(\.\d+)?$/;

// PGlite returns text for these OIDs when the parser is the identity function.
// Keeping the raw PostgreSQL text makes the comparison independent of JS types.
const RAW_OIDS = [16, 20, 21, 23, 25, 700, 701, 1043, 1082, 1114, 1184, 1700];
const RAW_PARSERS = Object.fromEntries(RAW_OIDS.map((oid) => [oid, (s) => s]));

function cellText(v) {
  if (v === null || v === undefined) return 'NULL';
  if (v === 't') return 'true';
  if (v === 'f') return 'false';
  return String(v);
}

function cellEqual(actual, expectedRaw) {
  const exp = expectedRaw.replace(/[`*]/g, '').trim();
  const act = cellText(actual);
  if (exp === 'NULL' || exp === '') return act === 'NULL';
  if (NUMERIC.test(act) && NUMERIC.test(exp)) {
    const a = Number(act);
    const e = Number(exp);
    return Math.abs(a - e) <= 1e-6 * Math.max(1, Math.abs(e));
  }
  if (/^(true|false)$/i.test(exp)) return act === exp.toLowerCase();
  return act === exp;
}

function compareResult(res, expectedSql, expected, columns) {
  const problems = [];
  const names = res.fields.map((f) => f.name);
  if (names.length !== columns.length) {
    problems.push(`column count ${names.length} vs expected ${columns.length}`);
  } else {
    const mismatchedNames = names.filter((n, i) => n !== columns[i]);
    if (mismatchedNames.length) problems.push(`column names differ: got [${names.join(', ')}]`);
  }
  if (res.rows.length !== expected.length) {
    problems.push(`row count ${res.rows.length} vs expected ${expected.length}`);
  }
  // Order matters only when the reference SQL has ORDER BY; otherwise compare as a set.
  let actualRows = res.rows.map((r) => r.map(cellText));
  let expRows = expected;
  if (!/\bORDER BY\b/i.test(expectedSql)) {
    const key = (r) => r.map((c) => c.replace(/[`*]/g, '').trim()).join('\u0001');
    actualRows = [...actualRows].sort((a, b) => key(a).localeCompare(key(b)));
    expRows = [...expected].sort((a, b) => key(a).localeCompare(key(b)));
  }
  const n = Math.min(actualRows.length, expRows.length);
  for (let i = 0; i < n; i++) {
    const a = actualRows[i];
    const e = expRows[i];
    for (let j = 0; j < Math.max(a.length, e.length); j++) {
      if (!cellEqual(a[j], e[j] ?? '')) {
        problems.push(
          `row ${i + 1} col ${j + 1}: got ${JSON.stringify(a[j])} expected ${JSON.stringify(e[j])}`,
        );
        break;
      }
    }
  }
  return problems;
}

function median(xs) {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

const round = (x) => Math.round(x * 10) / 10;

async function loadInstance(schema, seed) {
  const t0 = performance.now();
  const db = await PGlite.create();
  const t1 = performance.now();
  await db.exec(schema);
  const t2 = performance.now();
  await db.exec(seed);
  const t3 = performance.now();
  return { db, create: t1 - t0, schema: t2 - t1, seed: t3 - t2, total: t3 - t0 };
}

function browserFiles() {
  const pkg = join(HERE, 'node_modules', '@electric-sql', 'pglite');
  const dist = join(pkg, 'dist');
  const js = new Set();
  const visit = (file) => {
    if (js.has(file)) return;
    js.add(file);
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/(?:from|import)\s*"(\.\/[^"]+\.js)"/g)) visit(join(dist, m[1]));
  };
  visit(join(dist, 'index.js'));
  const assets = ['postgres.wasm', 'postgres.data'].map((f) => join(dist, f));
  return [...js, ...assets].filter((f) => existsSync(f));
}

async function main() {
  const pkgVersion = JSON.parse(
    readFileSync(join(HERE, 'node_modules/@electric-sql/pglite/package.json'), 'utf8'),
  ).version;
  console.log(`PGlite ${pkgVersion} (Node ${process.version})`);

  const schema = readRepoFile('sql30', `tracks/sql-30-days/setup/init/01_schema.sql`);
  const seed = readRepoFile('sql30', `tracks/sql-30-days/setup/init/02_seed.sql`);
  const cases = CASES.map((c) => ({
    ...c,
    ex: extractExercise(readRepoFile(c.track, c.path), c.match),
  }));

  console.log(`\n== Load: schema + seed (${LOAD_RUNS} fresh in-memory instances) ==`);
  const loads = [];
  let last = null;
  for (let i = 0; i < LOAD_RUNS; i++) {
    if (last) await last.db.close();
    last = await loadInstance(schema, seed);
    loads.push(last);
    console.log(
      `run ${i + 1}: create ${round(last.create)} ms, schema ${round(last.schema)} ms, seed ${round(last.seed)} ms, total ${round(last.total)} ms`,
    );
  }
  const loadMedian = round(median(loads.map((l) => l.total)));
  const db = last.db;

  const ver = await db.query('SELECT version() AS v');
  console.log(`server: ${ver.rows[0].v.split(',')[0]}`);
  const counts = await db.query(
    'SELECT (SELECT count(*) FROM products) AS products, (SELECT count(*) FROM orders) AS orders, (SELECT count(*) FROM order_items) AS items',
  );
  console.log(
    `rows: ${JSON.stringify(counts.rows[0], (_k, v) => (typeof v === 'bigint' ? v.toString() : v))}`,
  );

  console.log(
    `\n== Exercises (answer SQL from track files, expected result from the same file) ==`,
  );
  const queryTimes = [];
  let passCount = 0;
  for (const c of cases) {
    const times = [];
    let res;
    for (let i = 0; i < QUERY_RUNS; i++) {
      const t0 = performance.now();
      res = await db.query(c.ex.sql, [], { rowMode: 'array', parsers: RAW_PARSERS });
      times.push(performance.now() - t0);
    }
    // Rows in array mode: normalize to the object-like shape compareResult expects.
    const shaped = { fields: res.fields, rows: res.rows };
    const problems = compareResult(shaped, c.ex.sql, c.ex.expected, c.ex.columns);
    const ok = problems.length === 0;
    if (ok) passCount++;
    queryTimes.push({ label: c.label, cold: times[0], median: median(times) });
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  ${c.label}  rows=${res.rows.length}  first=${round(times[0])} ms  median=${round(median(times))} ms`,
    );
    for (const p of problems) console.log(`      - ${p}`);
  }
  console.log(`\nPASS ${passCount}/${cases.length}`);

  await db.close();

  console.log(`\n== Browser download (files a browser loads for the default ESM entry) ==`);
  let rawTotal = 0;
  let gzTotal = 0;
  for (const f of browserFiles()) {
    const raw = statSync(f).size;
    const gz = gzipSync(readFileSync(f), { level: 9 }).length;
    rawTotal += raw;
    gzTotal += gz;
    console.log(
      `${f.replace(HERE, '').replace(/\\/g, '/')}  raw ${(raw / 1024).toFixed(0)} KiB  gzip ~${(gz / 1024).toFixed(0)} KiB`,
    );
  }
  console.log(
    `TOTAL raw ${(rawTotal / 1024 / 1024).toFixed(2)} MiB  gzip ~${(gzTotal / 1024 / 1024).toFixed(2)} MiB`,
  );

  console.log(`\n== Summary ==`);
  console.log(
    JSON.stringify(
      {
        pglite: pkgVersion,
        loadMedianMs: loadMedian,
        loadRunsMs: loads.map((l) => round(l.total)),
        queries: queryTimes.map((q) => ({
          label: q.label,
          coldMs: round(q.cold),
          medianMs: round(q.median),
        })),
        pass: `${passCount}/${cases.length}`,
        browserRawMiB: round(rawTotal / 1024 / 1024),
        browserGzipMiB: round(gzTotal / 1024 / 1024),
      },
      null,
      2,
    ),
  );
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
