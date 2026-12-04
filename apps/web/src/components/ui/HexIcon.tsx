import type { Tone } from './tone';

/**
 * Hexagon badge for a track, in the spirit of Exercism's track icons.
 * Uses semantic tone CSS variables (`--<tone>-soft`, `--<tone>-line`, `--<tone>` from
 * globals.css, DESIGN-SYSTEM.md §2) so light and dark themes both pass AA contrast.
 * `levelMark` (lib/track-icon.ts) is the track level as a digit under the label, so
 * tracks of one topic differ in text, not only in colour (learning-hub#317).
 */
export function HexIcon({
  label,
  levelMark = null,
  tone = 'brand',
  size = 56,
  className = '',
}: {
  label: string;
  levelMark?: string | null;
  tone?: Tone;
  size?: number;
  className?: string;
}) {
  const fontSize = Math.max(12, Math.round(size * (label.length > 3 ? 0.22 : 0.27)));
  return (
    <span
      aria-hidden
      className={`relative inline-grid shrink-0 place-items-center ${className}`}
      style={{ width: size, height: size }}
    >
      <svg viewBox="0 0 100 100" className="absolute inset-0 h-full w-full">
        <polygon
          points="50,3 93,27 93,73 50,97 7,73 7,27"
          fill={`var(--${tone}-soft)`}
          stroke={`var(--${tone}-line)`}
          strokeWidth="4"
          strokeLinejoin="round"
        />
      </svg>
      <span
        className="relative flex flex-col items-center gap-0.5 font-mono leading-none font-bold"
        style={{ color: `var(--${tone})`, fontSize }}
      >
        {label}
        {levelMark && (
          <span style={{ fontSize: Math.max(12, Math.round(size * 0.2)) }}>{levelMark}</span>
        )}
      </span>
    </span>
  );
}
