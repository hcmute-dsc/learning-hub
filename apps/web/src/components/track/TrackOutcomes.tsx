import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';

interface OutcomeItem {
  key: string;
  title?: string;
  text: string | null;
}

/**
 * The lines of "Bạn sẽ học được gì": the `outcomes` of track.yaml (CONTENT-SPECIFICATION
 * §3.1, learning-hub#167). A track published before they were stored has none until the
 * next publish; then each chapter's title and summary stand in for them.
 */
export function outcomeItems(
  outcomes: string[] | undefined,
  modules: { id: string; title: string; summary: string | null }[],
): OutcomeItem[] {
  if (outcomes && outcomes.length > 0) {
    return outcomes.map((text, i) => ({ key: `o${i}`, text }));
  }
  return modules.map((m) => ({ key: m.id, title: m.title, text: m.summary }));
}

/**
 * "Bạn sẽ học được gì" on the track page (learning-hub#165, #167), like the outcomes box of
 * a course page. Hidden when there is nothing to list.
 */
export function TrackOutcomes({
  outcomes,
  modules,
}: {
  outcomes?: string[];
  modules: { id: string; title: string; summary: string | null }[];
}) {
  const items = outcomeItems(outcomes, modules);
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="track-outcomes-title" className="surface rounded-2xl p-5 sm:p-6">
      <h2 id="track-outcomes-title" className="text-lg font-semibold sm:text-xl">
        Bạn sẽ học được gì
      </h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {items.map((item) => (
          <li key={item.key} className="flex gap-2">
            <span aria-hidden className="mt-0.5 text-brand-600">
              ✓
            </span>
            <span>
              {item.title && <span className="font-medium">{item.title}</span>}
              {item.text && (
                <span className={item.title ? 'muted block text-sm' : undefined}>
                  <InlineMarkdown text={item.text} />
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
