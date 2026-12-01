import type { Metadata } from 'next';
import type { TrackLevel } from '@hub/shared';
import { plainInlineMarkdown } from '@/components/markdown/inline-markdown';
import { CLUB_LINKS, CLUB_SHORT_NAME, SITE_NAME } from './club';

/**
 * Search and share data of the public pages (learning-hub#165): canonical address, Open
 * Graph and Twitter cards, and the JSON-LD `Course` of a track page. Pure functions, tested
 * in seo.test.ts.
 */

/** The public address of the site. `SITE_URL` lets a test server use its own. */
export const SITE_URL = (process.env.SITE_URL ?? 'https://learn.hcmute-dsc.io.vn').replace(
  /\/$/,
  '',
);

/** Search results cut descriptions at about 155–160 characters. */
const DESCRIPTION_MAX = 160;

/**
 * One line of plain text for a meta description: summaries may hold `[link](/x)` and
 * `code` (learning-hub#164), and a description must not show the Markdown.
 */
export function metaDescription(text: string | null | undefined, fallback: string): string {
  const plain = plainInlineMarkdown(text ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  const value = plain || fallback;
  if (value.length <= DESCRIPTION_MAX) return value;
  const cut = value.slice(0, DESCRIPTION_MAX - 1);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 80 ? cut.slice(0, lastSpace) : cut).replace(/[\s,.;:]+$/, '')}…`;
}

/**
 * Tab title and `<meta name="description">` of a lesson page: the summary without its
 * Markdown (learning-hub#171). A lesson without summary keeps the site's description.
 */
export function lessonMetadata(lesson: { title: string; summary: string | null }): Metadata {
  if (!lesson.summary) return { title: lesson.title };
  return { title: lesson.title, description: metaDescription(lesson.summary, lesson.title) };
}

/**
 * Metadata of one public page. `title` is the page's own title: the layout's template
 * adds the site name in the tab, and the share cards add it here.
 */
export function publicPageMetadata({
  title,
  description,
  path,
}: {
  title?: string;
  description: string;
  path: string;
}): Metadata {
  const shareTitle = title ? `${title} · ${SITE_NAME}` : SITE_NAME;
  return {
    ...(title ? { title } : {}),
    description,
    alternates: { canonical: path },
    openGraph: { title: shareTitle, description, url: path },
    twitter: { title: shareTitle, description },
  };
}

/** schema.org `educationalLevel` for each track level. */
const SCHEMA_LEVEL: Record<TrackLevel, string> = {
  beginner: 'Beginner',
  intermediate: 'Intermediate',
  advanced: 'Advanced',
};

export interface CourseTrack {
  slug: string;
  title: string;
  summary: string | null;
  level: TrackLevel;
  estHours: number | null;
  tags: string[];
  /** `outcomes` of track.yaml (learning-hub#167) */
  outcomes: string[];
  modules: { title: string; summary: string | null }[];
}

/**
 * JSON-LD `Course` of a track page (Google "Course info" rich result). Free, online,
 * self-paced, given by the club. Every value comes from the published track, nothing
 * from the viewer.
 */
export function courseJsonLd(track: CourseTrack): Record<string, unknown> {
  const url = `${SITE_URL}/tracks/${track.slug}`;
  const provider = {
    '@type': 'Organization',
    name: CLUB_SHORT_NAME,
    url: CLUB_LINKS.site,
    sameAs: [CLUB_LINKS.github],
  };
  return {
    '@context': 'https://schema.org',
    '@type': 'Course',
    '@id': url,
    url,
    name: track.title,
    description: metaDescription(track.summary, track.title),
    inLanguage: 'vi',
    educationalLevel: SCHEMA_LEVEL[track.level] ?? track.level,
    ...(track.tags.length > 0 ? { keywords: track.tags.join(', ') } : {}),
    // what the learner will be able to do, as plain text
    ...(track.outcomes.length > 0
      ? { teaches: track.outcomes.map((o) => metaDescription(o, o)) }
      : {}),
    isAccessibleForFree: true,
    provider,
    offers: { '@type': 'Offer', category: 'Free', price: 0, priceCurrency: 'VND' },
    hasCourseInstance: {
      '@type': 'CourseInstance',
      courseMode: 'Online',
      ...(track.estHours ? { courseWorkload: `PT${track.estHours}H` } : {}),
    },
    ...(track.modules.length > 0
      ? {
          syllabusSections: track.modules.map((m) => ({
            '@type': 'Syllabus',
            name: m.title,
            ...(m.summary ? { description: metaDescription(m.summary, m.title) } : {}),
          })),
        }
      : {}),
  };
}

/**
 * JSON for a `<script type="application/ld+json">`. `<` is escaped, so a title holding
 * `</script>` cannot end the tag early (content text is written by members).
 */
export function jsonLdScript(data: unknown): string {
  return JSON.stringify(data).replace(/</g, '\\u003c');
}
