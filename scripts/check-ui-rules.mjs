// UI rules from the design system (learning-hub#236, learning-hub-docs
// docs/product/DESIGN-SYSTEM.md). Old code still breaks some of them, so the check is a
// ratchet: scripts/ui-rules-baseline.json lists how many hits each old file has, and
//   - a file may never have MORE hits than its baseline (new files have a baseline of 0);
//   - when a file has FEWER hits, the baseline must be lowered in the same PR, so the
//     list only ever shrinks. `--update` rewrites it from the current code.
//
// Rules (comments are ignored, so a comment may name a banned pattern):
//   orange   Tailwind `orange-*` colours anywhere in apps/web/src. Warnings use the
//            `warning` token (amber); the brand orange is `brand`.
//   library  importing a UI library (radix-ui, PrimeReact, antd, MUI) outside
//            apps/web/src/components/ui. Pages use components/ui, so there is one
//            Button, one Dialog, one Select… (learning-hub#285). A specialised PrimeReact
//            component is wrapped in components/ui first, with the reason in the PR.
//   confirm  `window.confirm` anywhere in apps/web/src. Use ConfirmDialog with a verb on
//            the button ("Gỡ dự án"), not the browser's OK/Cancel.
//   emoji    emoji in apps/web/src/components, except components/achievements (badges
//            are the one place for emoji). Use <Icon name="…" /> from components/ui.
//   palette  raw Tailwind colours with a shade (`bg-red-50`, `text-gray-600`…) in
//            .ts/.tsx. Pick a semantic token by meaning: text-danger, bg-neutral-soft…
//            (learning-hub#289). `orange-*` has its own rule above.
//   hex      a hand-written colour in a class (`bg-[#123456]`). Same fix: a token.
//   dark     a `dark:` class outside components/ui/primitives. Tokens already switch
//            with the theme; a `dark:` override means a raw colour is hiding nearby.
//   lucide   importing lucide-react outside components/ui. Use <Icon name="…" />, so
//            icon-meanings.ts stays the one list of icons and their meanings.
//
// Run: node scripts/check-ui-rules.mjs            (exit code 1 when a rule is broken)
//      node scripts/check-ui-rules.mjs --update   (rewrite the baseline after a cleanup)

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const WEB_SRC = 'apps/web/src';
const COMPONENTS = 'apps/web/src/components';
const EMOJI_ALLOWED = ['apps/web/src/components/achievements/'];
const UI_DIR = 'apps/web/src/components/ui/';
const PRIMITIVES_DIR = 'apps/web/src/components/ui/primitives/';
const isScript = (file) => /\.tsx?$/.test(file);
export const BASELINE_FILE = 'scripts/ui-rules-baseline.json';

/**
 * Emoji: pictographs, minus typographic symbols that are fine in text
 * (© ® ™ and the arrows ← → ↗ …, U+2190–U+21FF).
 */
const EMOJI = /(?![©®™←-⇿])\p{Extended_Pictographic}/gu;
const ORANGE = /(?<![\w-])[a-z]+(?:-[a-z]+)*-orange-\d{2,3}\b/g;
const CONFIRM = /\b(?:window|globalThis|self)\.confirm\b/g;
/** Colour utilities with a Tailwind palette shade, after any variant (`hover:bg-red-50`). */
const PALETTE =
  /(?<![\w-])(?:bg|text|border(?:-[trblxy])?|ring|ring-offset|outline|from|via|to|fill|stroke|divide|placeholder|decoration|shadow|accent|caret)-(?:red|green|blue|amber|yellow|emerald|sky|slate|gray|zinc|neutral|stone|lime|teal|cyan|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;
const HEX = /-\[#[0-9a-fA-F]{3,8}\]/g;
const DARK = /(?<![\w-])dark:/g;
const LUCIDE = /(?:from|import)\s*['"]lucide-react['"]/g;
/** `from 'radix-ui'`, `import 'primereact/…'`, `from '@mui/material'`… */
const UI_LIBRARY =
  /(?:from|import)\s*['"](?:radix-ui|@radix-ui\/[^'"]+|primereact(?:\/[^'"]*)?|antd(?:\/[^'"]*)?|@mui\/[^'"]+)['"]/g;

export const RULES = {
  orange: {
    pattern: ORANGE,
    appliesTo: (file) => file.startsWith(`${WEB_SRC}/`),
    fix: 'use the warning token (bg-warning-soft, text-warning…) or brand, not Tailwind orange-*',
  },
  confirm: {
    pattern: CONFIRM,
    appliesTo: (file) => file.startsWith(`${WEB_SRC}/`),
    fix: 'use ConfirmDialog with a verb on the confirm button, not window.confirm',
  },
  library: {
    pattern: UI_LIBRARY,
    appliesTo: (file) => file.startsWith(`${WEB_SRC}/`) && !file.startsWith(UI_DIR),
    fix: 'import the component from components/ui (wrap a new library component there first)',
  },
  palette: {
    pattern: PALETTE,
    appliesTo: (file) => file.startsWith(`${WEB_SRC}/`) && isScript(file),
    fix: 'use a semantic token by meaning (text-danger, bg-success-soft, border-neutral-line…), not a Tailwind palette colour',
  },
  hex: {
    pattern: HEX,
    appliesTo: (file) => file.startsWith(`${WEB_SRC}/`) && isScript(file),
    fix: 'use a token class instead of a hand-written hex colour (add a token in globals.css if none fits)',
  },
  dark: {
    pattern: DARK,
    appliesTo: (file) =>
      file.startsWith(`${WEB_SRC}/`) && isScript(file) && !file.startsWith(PRIMITIVES_DIR),
    fix: 'drop the dark: override and use tokens, which already follow the theme',
  },
  lucide: {
    pattern: LUCIDE,
    appliesTo: (file) => file.startsWith(`${WEB_SRC}/`) && !file.startsWith(UI_DIR),
    fix: 'use <Icon name="…" /> from components/ui (add the name to icon-meanings.ts and Icon.tsx if missing)',
  },
  emoji: {
    pattern: EMOJI,
    appliesTo: (file) =>
      file.startsWith(`${COMPONENTS}/`) && !EMOJI_ALLOWED.some((dir) => file.startsWith(dir)),
    fix: 'use <Icon name="…" /> from components/ui (emoji only in components/achievements)',
  },
};

/** Source without comments, so `// replaces window.confirm` is not a hit. URLs keep their `//`. */
export function stripComments(source) {
  return source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:\\])\/\/.*$/gm, '$1');
}

/** Hits per rule in one file, e.g. `{ emoji: 2 }` (rules with no hit are left out). */
export function countHits(file, source) {
  const code = stripComments(source);
  const counts = {};
  for (const [rule, { pattern, appliesTo }] of Object.entries(RULES)) {
    if (!appliesTo(file)) continue;
    const hits = code.match(pattern)?.length ?? 0;
    if (hits > 0) counts[rule] = hits;
  }
  return counts;
}

/**
 * Compare current hits with the baseline (`{ rule: { file: count } }`).
 * `added`: a file has more hits than allowed. `stale`: fewer, so the baseline must shrink.
 */
export function compare(current, baseline) {
  const added = [];
  const stale = [];
  for (const rule of Object.keys(RULES)) {
    const now = current[rule] ?? {};
    const before = baseline[rule] ?? {};
    for (const [file, count] of Object.entries(now)) {
      const allowed = before[file] ?? 0;
      if (count > allowed) added.push({ rule, file, count, allowed });
    }
    for (const [file, allowed] of Object.entries(before)) {
      const count = now[file] ?? 0;
      if (count < allowed) stale.push({ rule, file, count, allowed });
    }
  }
  return { added, stale };
}

/** Repo-relative paths of the .ts/.tsx/.css files under a directory, tests left out. */
function listSourceFiles(root, dir) {
  const files = [];
  for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
    const relative = path.posix.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...listSourceFiles(root, relative));
    else if (/\.(tsx?|css)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
      files.push(relative);
    }
  }
  return files;
}

/** `{ rule: { file: count } }` for the whole repository, files sorted. */
export function scanRepository(root) {
  const result = Object.fromEntries(Object.keys(RULES).map((rule) => [rule, {}]));
  for (const file of listSourceFiles(root, WEB_SRC).sort()) {
    const counts = countHits(file, readFileSync(path.join(root, file), 'utf8'));
    for (const [rule, count] of Object.entries(counts)) result[rule][file] = count;
  }
  return result;
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const current = scanRepository(root);
  const baselinePath = path.join(root, BASELINE_FILE);

  if (process.argv.includes('--update')) {
    writeFileSync(baselinePath, `${JSON.stringify(current, null, 2)}\n`);
    console.log(`Wrote ${BASELINE_FILE}. Review the diff: it should only shrink.`);
    process.exit(0);
  }

  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
  const { added, stale } = compare(current, baseline);
  for (const v of added) {
    console.error(
      `${v.file}: ${v.count} ${v.rule} hit(s), ${v.allowed} allowed. Fix: ${RULES[v.rule].fix} (DESIGN-SYSTEM.md).`,
    );
  }
  for (const v of stale) {
    console.error(
      `${v.file}: ${v.rule} went from ${v.allowed} to ${v.count}. Nice! Run ` +
        `\`node scripts/check-ui-rules.mjs --update\` so the baseline keeps the lower number.`,
    );
  }
  if (added.length || stale.length) process.exit(1);
  console.log(
    'UI rules OK: no new orange-*, raw palette or hex colours, dark: overrides, window.confirm, emoji icons, or lucide/UI library imports outside components/ui.',
  );
}
