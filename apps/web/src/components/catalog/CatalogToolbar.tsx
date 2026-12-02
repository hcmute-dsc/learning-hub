import { TRACK_LEVELS } from '@hub/shared';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { LEVEL_LABEL } from '@/lib/labels';
import { tagLabel, type CatalogFilters } from './catalog';

const FIELD = 'field min-h-11 px-3 py-2 sm:min-h-10';

/**
 * Search, level and tag filters as a plain GET form: the filters live in the URL
 * (`?q=&level=&tag=a&tag=b`), so results are shareable and the page works without
 * JavaScript. Topic chips collapse into <details> on initial load (#266) and use ≥ 36px
 * touch targets on phones (#279).
 */
export function CatalogToolbar({
  filters,
  tags,
  total,
}: {
  filters: CatalogFilters;
  /** Every tag used by a published track (GET /tracks/tags). */
  tags: string[];
  total: number;
}) {
  return (
    <form role="search" className="surface rounded-2xl p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <label className="sr-only" htmlFor="q">
          Tìm lộ trình
        </label>
        <div className="relative flex-1">
          <span
            aria-hidden
            className="muted pointer-events-none absolute top-1/2 left-3 -translate-y-1/2"
          >
            <Icon name="search" size="sm" />
          </span>
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={filters.q}
            placeholder="Tìm lộ trình…"
            className={`${FIELD} w-full pl-9`}
          />
        </div>
        <label className="sr-only" htmlFor="level">
          Trình độ
        </label>
        <select id="level" name="level" defaultValue={filters.level ?? ''} className={FIELD}>
          <option value="">Mọi trình độ</option>
          {TRACK_LEVELS.map((level) => (
            <option key={level} value={level}>
              {LEVEL_LABEL[level]}
            </option>
          ))}
        </select>
        {/* A filter is secondary: the page's main action is opening a track (DESIGN-SYSTEM). */}
        <Button type="submit" variant="secondary">
          Lọc
        </Button>
        <p aria-live="polite" className="muted self-start text-sm tabular-nums sm:self-center">
          {total} kết quả
        </p>
      </div>
      {tags.length > 0 && <TagChoices tags={tags} selected={filters.tags} />}
    </form>
  );
}

/** Collapsible topic checkboxes styled as touch-friendly chips (#266, #279). */
function TagChoices({ tags, selected }: { tags: string[]; selected: string[] }) {
  return (
    <details
      open={selected.length > 0}
      className="group/tags mt-3 border-t border-[var(--border)] pt-3"
    >
      <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 text-sm font-medium hover:text-brand sm:min-h-8">
        <Icon name="filter" size="sm" className="text-[var(--muted)]" />
        <span>Lọc theo chủ đề</span>
        {selected.length > 0 && <Badge tone="brand">{selected.length}</Badge>}
        <Icon
          name="expand"
          size="sm"
          className="text-[var(--muted)] transition-transform group-open/tags:rotate-180"
        />
      </summary>
      <fieldset className="mt-3 flex flex-wrap items-center gap-2">
        <legend className="sr-only">Chủ đề</legend>
        {tags.map((tag) => (
          <label key={tag} className="cursor-pointer">
            <input
              type="checkbox"
              name="tag"
              value={tag}
              defaultChecked={selected.includes(tag)}
              className="peer sr-only"
            />
            <span className="inline-flex min-h-9 items-center rounded-full border border-[var(--border)] px-3 py-1 text-sm font-medium transition-colors peer-checked:border-brand-solid peer-checked:bg-brand-solid peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500 hover:border-brand-500 sm:min-h-8 sm:text-xs">
              {tagLabel(tag)}
            </span>
          </label>
        ))}
      </fieldset>
    </details>
  );
}
