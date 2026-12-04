import { ITEM_TONES, type ItemTone } from './track-items';
import { TONE_DOT_CLASS, TONE_LABEL, ToneIcon } from './tone';

/** Legend under the progress graph (learning-hub#316): a sample dot, the tone name and how many items have it. */
export function ProgressLegend({ counts }: { counts: Record<ItemTone, number> }) {
  return (
    <ul className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
      {ITEM_TONES.map((tone) => (
        <li key={tone} className="flex items-center gap-2">
          <span
            aria-hidden
            className={`grid h-4 w-4 place-items-center rounded-full border-2 ${TONE_DOT_CLASS[tone]}`}
          >
            <ToneIcon tone={tone} className="h-2.5 w-2.5" />
          </span>
          {TONE_LABEL[tone]}
          <span className="muted font-mono tabular-nums">{counts[tone]}</span>
        </li>
      ))}
      <li className="muted flex items-center gap-2">
        <span aria-hidden className="h-3 w-3 rounded-full border-2 border-current" />
        Bài học
        <span aria-hidden className="ml-2 h-3 w-3 rounded-sm border-2 border-current" />
        Bài tập
      </li>
    </ul>
  );
}
