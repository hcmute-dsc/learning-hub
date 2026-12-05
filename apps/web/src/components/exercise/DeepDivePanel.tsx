import type { ExerciseApproaches } from '@hub/shared';
import { Markdown } from '@/components/markdown/Markdown';
import { Icon } from '@/components/ui/Icon';

/**
 * "Đào sâu" (learning-hub#324): other ways a mentor solved this exercise, and when to use each.
 * It stays locked until the member has submitted once, so they try the problem first. The API
 * sends no titles or text while locked (canSeeApproaches in the API), so this only shows a count.
 */
export function DeepDivePanel({ approaches }: { approaches: ExerciseApproaches | null }) {
  if (!approaches) return null;

  return (
    <section aria-labelledby="deep-dive-title" className="surface rounded-2xl p-5 sm:p-7">
      <h2 id="deep-dive-title" className="mb-1 flex items-center gap-2 text-lg font-semibold">
        <Icon name="docs" size="md" className="text-[var(--muted)]" />
        Đào sâu
      </h2>

      {approaches.unlocked ? (
        <>
          <p className="muted text-sm">
            Các cách giải do mentor viết, kèm ý tưởng và khi nào nên dùng từng cách.
          </p>
          <ol className="mt-4 space-y-3">
            {approaches.items.map((item) => (
              <li key={item.slug}>
                <details className="rounded-xl border border-[var(--border)] p-4">
                  <summary className="cursor-pointer font-semibold">{item.title}</summary>
                  <div className="mt-3">
                    <Markdown source={item.bodyMd} />
                  </div>
                </details>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p className="muted mt-3 inline-flex items-center gap-1.5 text-sm">
          <Icon name="locked" size="sm" />
          Nộp bài ít nhất một lần, bạn sẽ mở được {approaches.count} cách giải do mentor viết.
        </p>
      )}
    </section>
  );
}
