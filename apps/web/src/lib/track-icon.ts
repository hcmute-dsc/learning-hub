import type { Tone } from '@/components/ui/tone';

/**
 * Short label and semantic tone for a track's hexagon (components/ui/HexIcon.tsx).
 * Known topics get a fixed label and tone from DESIGN-SYSTEM.md §2 so tracks are easy
 * to tell apart in the catalog without adding per-track image files.
 */
const LABEL_BY_TAG: Record<string, string> = {
  sql: 'SQL',
  postgresql: 'SQL',
  git: 'Git',
  github: 'Git',
  'github-actions': 'CI', // GitHub Actions và Docker (CI/CD)
  docker: 'Dkr',
  python: 'Py',
  javascript: 'JS',
  typescript: 'TS',
  html: 'HTML',
  css: 'CSS',
  java: 'Java',
  discord: 'DA', // Discord Automation
};

export interface TrackVisual {
  label: string;
  tone: Tone;
}

export function trackIconLabel(track: { title: string; tags?: string[] }): string {
  // Tags first; then known topics in the title, so pages without tags (the dashboard
  // only gets titles) still show the same label, e.g. "30 ngày học SQL" → "SQL".
  const words = track.title.split(/[\s,.:()&/-]+/).filter(Boolean);
  // In the title, try each pair of words before the single word, so "GitHub Actions"
  // matches `github-actions` (CI) before `github` (Git).
  const titleKeys = words.flatMap((w, i) =>
    i + 1 < words.length ? [`${w}-${words[i + 1]}`, w] : [w],
  );
  for (const key of [...(track.tags ?? []), ...titleKeys]) {
    const label = LABEL_BY_TAG[key.toLowerCase()];
    if (label) return label;
  }
  const letters = words.filter((w) => /^\p{L}/u.test(w));
  return (letters[0]?.[0] ?? '?').toUpperCase() + (letters[1]?.[0] ?? '').toUpperCase();
}

/**
 * Picks a distinct semantic tone and short label for a track's HexIcon while keeping
 * `trackIconLabel` stable for existing callers.
 */
export function trackVisual(track: {
  title: string;
  tags?: string[];
  level?: string | null;
}): TrackVisual {
  const tags = new Set((track.tags ?? []).map((t) => t.toLowerCase()));
  const lowerTitle = track.title.toLowerCase();
  const has = (tag: string, phrase?: string) =>
    tags.has(tag) || (phrase !== undefined && lowerTitle.includes(phrase));

  if (has('sql', 'sql') || has('postgresql', 'postgres')) {
    return { label: 'SQL', tone: 'info' };
  }
  if (has('discord', 'discord')) {
    return { label: 'BOT', tone: 'brand' };
  }
  const hasActions = has('github-actions', 'github actions');
  const hasDocker = has('docker', 'docker');
  if (hasActions && hasDocker) {
    return { label: 'CI/CD', tone: 'brand' };
  }
  if (hasActions) {
    return { label: 'GHA', tone: 'success' };
  }
  if (hasDocker) {
    const advanced = track.level === 'intermediate' || track.level === 'advanced';
    return advanced ? { label: 'DKR+', tone: 'warning' } : { label: 'DKR', tone: 'info' };
  }
  if (has('git', 'git') || has('github', 'github')) {
    return { label: 'Git', tone: 'brand' };
  }
  return { label: trackIconLabel(track), tone: 'neutral' };
}
