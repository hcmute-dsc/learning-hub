import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';

/**
 * "Bạn sẽ học được gì" for visitors (learning-hub#165), like the outcomes box of a course
 * page. Tracks have no outcomes field yet, so each chapter's summary stands in for one;
 * chapters without a summary show their title. Hidden for a track with no chapters.
 */
export function TrackOutcomes({
  modules,
}: {
  modules: { id: string; title: string; summary: string | null }[];
}) {
  if (modules.length === 0) return null;
  return (
    <section aria-labelledby="track-outcomes-title" className="surface rounded-2xl p-5 sm:p-6">
      <h2 id="track-outcomes-title" className="text-lg font-semibold sm:text-xl">
        Bạn sẽ học được gì
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {modules.map((m) => (
          <li key={m.id} className="flex gap-2">
            <span aria-hidden className="mt-0.5 text-brand-600">
              ✓
            </span>
            <span>
              <span className="font-medium">{m.title}</span>
              {m.summary && (
                <span className="muted block text-sm">
                  <InlineMarkdown text={m.summary} />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
