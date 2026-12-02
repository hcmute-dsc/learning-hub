# UI rules for `apps/web` (people and coding agents)

Read this before you touch anything under `apps/web`. The full standard, with the reasons, is [DESIGN-SYSTEM.md](https://github.com/hcmute-dsc/learning-hub-docs/blob/main/docs/product/DESIGN-SYSTEM.md); this file is the short version you must not skip. The repo-wide process (issue, branch, PR, review) is in the root [AGENTS.md](../../AGENTS.md).

The users are HCMUTE first- and second-year students, often on a phone or a weak laptop, reading Vietnamese. The UI must look made by the club, not generated ("AI slop").

## 1. Use what exists, in this order

1. **`components/ui/`**: our own `Button`/`ButtonLink`, `Badge`, `Alert`, `Icon`, `PageHeader`, `EmptyState`, `FormField` + `controlClass`, `Avatar`.
2. **`components/ui/primitives/`**: shadcn/ui (Radix). Dialog, AlertDialog, Sheet, DropdownMenu, Tabs, Tooltip, Popover, Toast (`toast` from `sonner`), Input, Textarea, Select, Checkbox, RadioGroup, Switch, Label, Table, Pagination, Skeleton, Card, Breadcrumb, Progress, Accordion, Separator. Which one for what: DESIGN-SYSTEM §6.8.
3. Missing a primitive? `npx shadcn@latest add <name>` in `apps/web`, then follow DESIGN-SYSTEM §10 "Thêm primitive shadcn/ui": no shadcn Button (use `buttonClass`), Vietnamese hidden labels, colours from the bridge only, add it to `/admin/ui`.
4. **PrimeReact only for a specialised component** shadcn/ui lacks (a heavy admin data table), wrapped in `components/ui/` first, with the reason in the PR.

**Never** build a second Button, Dialog, Select, Dropdown, Tabs or Toast, and never import `radix-ui`, `primereact`, `antd`, `@mui/*` or `lucide-react` outside `components/ui/`.

## 2. Colour, type, spacing

- **Colour by meaning, from tokens only**:
  - `brand` = main action, selected, in progress;
  - `success` = done;
  - `warning` = needs attention;
  - `danger` = error or destructive;
  - `info` = news;
  - `neutral` = labels and metadata.

  Each tone comes as `text-<tone>`, `bg-<tone>-soft`, `border-<tone>-line`, `bg-<tone>-solid` (white text on it). Page surfaces: `var(--bg)`, `.surface`, `.muted`.

- **No** Tailwind palette colours (`bg-red-50`, `text-gray-600`, any `orange-*`), no hex in classes (`bg-[#123456]`), no `dark:` overrides: tokens already follow the theme (`<html data-theme>`). A colour no token covers is a new token in `globals.css`, discussed in the PR.
- Type scale, spacing, radius, shadow and motion: DESIGN-SYSTEM §3–4. Buttons and inputs are `rounded-lg`, cards `rounded-2xl`. Animation only through the `press` class or the primitives. `globals.css` turns every animation off under `prefers-reduced-motion: reduce`; never bypass it (no `!important`).

## 3. Icons and copy

- Icons: `<Icon name="…" />` only. One name, one meaning (`components/ui/icon-meanings.ts`); a new meaning is a new row there and in `Icon.tsx`. **No emoji as icons** (only `components/achievements` may use emoji).
- All UI text is **Vietnamese**, short and concrete. Use the glossary in DESIGN-SYSTEM §8.2 ("lộ trình" not "track", "bài tập" not "exercise", "nộp bài" not "submit"…). Buttons are verbs ("Gỡ dự án", not "OK"). No marketing lines, no "Khám phá hành trình…", no rows of "·" separators.
- Enum labels come from `lib/labels.ts`; never show a raw enum (`IN_REVIEW`) or an English API error.

## 4. Patterns

- **Forms**: every field in `FormField` (visible label, hint before typing, error under the field). `noValidate` + our own Vietnamese messages. On error, focus the first wrong field. Disable the submit button while sending and change its text.
- **Destructive actions**: `AlertDialog`, question title, consequence in the body, `danger` action with a verb, "Hủy" as the other button. Never `window.confirm`.
- **Success**: say it (`Alert tone="success"`, "Đã lưu" in an `aria-live` region, or a toast when the page does not move).
- **Empty**: `EmptyState` with an icon, one reason and one next action.
- **Loading**: `NavProgress` covers page loads; `Skeleton` of the real size inside a page. No route-level `loading.tsx` on pages with a button → API → `router.refresh()` flow.

## 5. Accessibility and mobile (WCAG 2.2 AA)

- Mobile first: write the 375px layout, then add `sm:`/`lg:`. No horizontal scroll at 375px. Touch targets at least 44px on a phone (`min-h-11`).
- Contrast ≥ 4.5:1 (tokens already pass, so stay on tokens). Visible focus on everything you can tab to; never `outline-none` without a replacement ring.
- An icon-only button has an `aria-label` (a tooltip does not replace it). Images have `alt`. Headings go in order.
- Tailwind groups are always named (`group/row`, `group-hover/row:`), checked by `named-groups.test.ts`.

## 6. Server first

- Pages and components are Server Components unless they need state, effects or event handlers. Keep `'use client'` on the smallest leaf (a button, a dialog), not on the page.
- Do not import a function from a `'use client'` file into a Server Component (it crashed `/roadmap`, learning-hub#276). Pure helpers live in a plain `.ts` file next to the component.
- Class-choosing logic lives in a plain `.ts` file with a unit test (`button-styles.ts`, `tone.ts`…); the `.tsx` only joins classes and markup.

## 7. Before you open the PR

```bash
pnpm format && pnpm typecheck && pnpm test   # npx -y pnpm@9.15.4 if pnpm is missing
node scripts/check-ui-rules.mjs              # also runs in CI and in `pnpm lint`
```

- `check-ui-rules` is a ratchet over `scripts/ui-rules-baseline.json`. A file may never gain hits. When you clean old code, run `node scripts/check-ui-rules.mjs --update` and commit the smaller baseline. Never raise the baseline to make CI pass.
- Look at the change at 375px and in both themes. Changing a token or a `components/ui` file? Check `/admin/ui` (admin only).
- In the PR, tick the "Đổi giao diện" line of the template honestly, with before/after screenshots.
