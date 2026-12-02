import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  BASELINE_FILE,
  compare,
  countHits,
  scanRepository,
  stripComments,
} from './check-ui-rules.mjs';

const COMPONENT = 'apps/web/src/components/track/StatCards.tsx';
const PAGE = 'apps/web/src/app/dashboard/page.tsx';
const BADGE = 'apps/web/src/components/achievements/AchievementGrid.tsx';

test('counts Tailwind orange-* classes, with or without a variant', () => {
  const source = '<p className="bg-orange-50 dark:text-orange-300 hover:border-orange-500/40">';
  assert.equal(countHits(COMPONENT, source).orange, 3);
});

test('the brand and amber colours are not orange', () => {
  const source = '<p className="bg-brand-600 text-warning bg-amber-100 orange">';
  assert.equal(countHits(COMPONENT, source).orange, undefined);
});

test('counts window.confirm but not a function named confirm or ConfirmDialog', () => {
  const source = [
    "if (!window.confirm('Gỡ?')) return;",
    'async function confirm() {}',
    'await confirm();',
    '<ConfirmDialog onConfirm={confirm} />',
  ].join('\n');
  assert.deepEqual(countHits(COMPONENT, source), { confirm: 1 });
});

test('counts emoji in components, but not typographic symbols', () => {
  assert.deepEqual(countHits(COMPONENT, "const icon = '🛠️'; const lock = '🔒';"), { emoji: 2 });
  assert.deepEqual(countHits(COMPONENT, "'✓ Đã lưu' + ' → ' + '© DSC' + ' ↗'"), {});
});

test('emoji are allowed in achievements and outside components', () => {
  assert.deepEqual(countHits(BADGE, "const medal = '🏅';"), {});
  assert.deepEqual(countHits(PAGE, "const tile = '🔥';"), {});
});

test('orange and window.confirm count in pages too', () => {
  const source = "<p className='text-orange-700' onClick={() => window.confirm('x')} />";
  assert.deepEqual(countHits(PAGE, source), { orange: 1, confirm: 1 });
});

test('UI libraries are imported only inside components/ui', () => {
  const source = [
    "import { Dialog as DialogPrimitive } from 'radix-ui';",
    'import { DataTable } from "primereact/datatable";',
    "import { Button } from 'antd';",
    "import Box from '@mui/material/Box';",
  ].join('\n');
  assert.deepEqual(countHits(PAGE, source), { library: 4 });
  assert.deepEqual(countHits('apps/web/src/components/ui/primitives/dialog.tsx', source), {});
});

test('our own components/ui imports are not a UI library', () => {
  const source = [
    "import { Dialog } from '@/components/ui/primitives/dialog';",
    "import { cn } from '@/lib/utils';",
  ].join('\n');
  assert.deepEqual(countHits(PAGE, source), {});
});

test('counts raw Tailwind palette colours, with variants and opacity', () => {
  const source =
    '<p className="bg-red-50 hover:text-gray-600 dark:border-emerald-700/40 border-t-slate-200 ring-sky-300">';
  assert.equal(countHits(COMPONENT, source).palette, 5);
});

test('tokens, white/black and non-colour utilities are not palette colours', () => {
  const source =
    '<p className="text-danger bg-neutral-soft border-brand-500 text-white bg-black/50 text-2xl shadow-sm rounded-lg">';
  assert.equal(countHits(COMPONENT, source).palette, undefined);
});

test('counts hand-written hex colours in classes', () => {
  assert.deepEqual(countHits(COMPONENT, '<p className="bg-[#0b1530] text-[#fff]">'), { hex: 2 });
  assert.deepEqual(countHits(COMPONENT, "<p style={{ color: '#fff' }}>"), {});
});

test('dark: overrides count outside the shadcn primitives only', () => {
  const source = '<p className="bg-neutral-soft dark:bg-neutral-line">';
  assert.deepEqual(countHits(COMPONENT, source), { dark: 1 });
  assert.deepEqual(countHits('apps/web/src/components/ui/primitives/switch.tsx', source), {});
});

test('lucide-react is imported only inside components/ui', () => {
  const source = "import { Bell } from 'lucide-react';";
  assert.deepEqual(countHits(COMPONENT, source), { lucide: 1 });
  assert.deepEqual(countHits('apps/web/src/components/ui/Icon.tsx', source), {});
});

test('the colour rules skip CSS, where tokens are defined', () => {
  const css = '.x { --brand: #be3d0e; } .y { @apply bg-red-50; }';
  assert.deepEqual(countHits('apps/web/src/app/globals.css', css), {});
});

test('comments are ignored, URLs are kept', () => {
  const source = [
    '// Replaces window.confirm and the 🔒 emoji.',
    '/* bg-orange-500 was the old warning */',
    "{/* 🎉 */}<a href='https://learn.hcmute-dsc.io.vn'>🔥</a>",
  ].join('\n');
  assert.match(stripComments(source), /https:\/\/learn/);
  assert.deepEqual(countHits(COMPONENT, source), { emoji: 1 });
});

test('compare: more hits than the baseline is a violation, new files start at 0', () => {
  const baseline = { emoji: { 'a.tsx': 2 } };
  const current = { emoji: { 'a.tsx': 3, 'b.tsx': 1 } };
  assert.deepEqual(compare(current, baseline).added, [
    { rule: 'emoji', file: 'a.tsx', count: 3, allowed: 2 },
    { rule: 'emoji', file: 'b.tsx', count: 1, allowed: 0 },
  ]);
});

test('compare: fewer hits makes the baseline stale, so it can only shrink', () => {
  const baseline = { confirm: { 'a.tsx': 1 }, emoji: { 'b.tsx': 2 } };
  const current = { emoji: { 'b.tsx': 2 } };
  const { added, stale } = compare(current, baseline);
  assert.deepEqual(added, []);
  assert.deepEqual(stale, [{ rule: 'confirm', file: 'a.tsx', count: 0, allowed: 1 }]);
});

test('the repository matches its baseline', () => {
  const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
  const baseline = JSON.parse(readFileSync(path.join(root, BASELINE_FILE), 'utf8'));
  assert.deepEqual(compare(scanRepository(root), baseline), { added: [], stale: [] });
});
