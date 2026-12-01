import { describe, expect, it } from 'vitest';
import {
  courseJsonLd,
  jsonLdScript,
  lessonMetadata,
  metaDescription,
  publicPageMetadata,
  SITE_URL,
} from './seo';

const track = {
  slug: 'sql-30-days',
  title: '30 ngày học SQL',
  summary: 'Học `SELECT` tới window function, xem [cài đặt](/tracks/sql-30-days/setup).',
  level: 'beginner' as const,
  estHours: 60,
  tags: ['sql', 'postgresql'],
  outcomes: ['Viết câu `SELECT` có lọc', 'Dùng JOIN để kết bảng'],
  modules: [
    { title: 'Nền tảng', summary: 'Bảng, cột và `SELECT`.' },
    { title: 'Kết bảng', summary: null },
  ],
};

describe('metaDescription', () => {
  it('drops the Markdown of a summary', () => {
    expect(metaDescription(track.summary, 'x')).toBe(
      'Học SELECT tới window function, xem cài đặt.',
    );
  });

  it('falls back when there is no summary', () => {
    expect(metaDescription(null, 'Lộ trình SQL')).toBe('Lộ trình SQL');
    expect(metaDescription('   ', 'Lộ trình SQL')).toBe('Lộ trình SQL');
  });

  it('cuts a long text at a word, under 160 characters', () => {
    const long = 'Học SQL từng bước với bài tập thực hành mỗi ngày. '.repeat(10);
    const out = metaDescription(long, 'x');
    expect(out.length).toBeLessThanOrEqual(160);
    expect(out.endsWith('…')).toBe(true);
    expect(out).not.toMatch(/\s…$/);
  });
});

describe('publicPageMetadata', () => {
  it('sets the canonical path and share cards', () => {
    const meta = publicPageMetadata({ title: 'Lộ trình', description: 'Mô tả', path: '/tracks' });
    expect(meta.alternates).toEqual({ canonical: '/tracks' });
    expect(meta.openGraph).toMatchObject({ url: '/tracks', description: 'Mô tả' });
    expect(meta.openGraph?.title).toContain('Lộ trình · HCMUTE DSC');
  });

  it('keeps the layout default title when the page has none (home)', () => {
    const meta = publicPageMetadata({ description: 'Mô tả', path: '/' });
    expect(meta).not.toHaveProperty('title');
    expect(meta.openGraph?.title).toBe('HCMUTE DSC Learning Hub');
  });
});

describe('courseJsonLd', () => {
  it('describes a free online course given by the club', () => {
    const data = courseJsonLd(track);
    expect(data).toMatchObject({
      '@type': 'Course',
      url: `${SITE_URL}/tracks/sql-30-days`,
      name: '30 ngày học SQL',
      inLanguage: 'vi',
      educationalLevel: 'Beginner',
      isAccessibleForFree: true,
      provider: { '@type': 'Organization', name: 'HCMUTE DSC' },
      offers: { price: 0, category: 'Free' },
      hasCourseInstance: { courseMode: 'Online', courseWorkload: 'PT60H' },
    });
    expect(data.description).not.toContain('`');
    expect(data.teaches).toEqual(['Viết câu SELECT có lọc', 'Dùng JOIN để kết bảng']);
    expect(data.syllabusSections).toEqual([
      { '@type': 'Syllabus', name: 'Nền tảng', description: 'Bảng, cột và SELECT.' },
      { '@type': 'Syllabus', name: 'Kết bảng' },
    ]);
  });

  it('leaves out what the track does not have', () => {
    const data = courseJsonLd({ ...track, estHours: null, tags: [], outcomes: [], modules: [] });
    expect(data).not.toHaveProperty('keywords');
    expect(data).not.toHaveProperty('teaches');
    expect(data).not.toHaveProperty('syllabusSections');
    expect(data.hasCourseInstance).toEqual({ '@type': 'CourseInstance', courseMode: 'Online' });
  });
});

describe('jsonLdScript', () => {
  it('cannot close the script tag early', () => {
    const out = jsonLdScript({ name: '</script><script>alert(1)</script>' });
    expect(out).not.toContain('</script>');
    expect(JSON.parse(out)).toEqual({ name: '</script><script>alert(1)</script>' });
  });
});

// learning-hub#171
describe('lessonMetadata', () => {
  it('uses the lesson summary without Markdown as the description', () => {
    expect(
      lessonMetadata({
        title: 'Ngày 1',
        summary: 'Chạy `SELECT` đầu tiên, xem [cài đặt](/tracks/sql-30-days/setup).',
      }),
    ).toEqual({ title: 'Ngày 1', description: 'Chạy SELECT đầu tiên, xem cài đặt.' });
  });

  it('keeps only the title for a lesson without summary', () => {
    expect(lessonMetadata({ title: 'Ngày 1', summary: null })).toEqual({ title: 'Ngày 1' });
  });

  it('cuts a long summary like other descriptions', () => {
    const summary = 'Một câu khá dài về truy vấn dữ liệu. '.repeat(11).trim();
    const description = lessonMetadata({ title: 'Ngày 1', summary }).description!;
    expect(description.length).toBeLessThanOrEqual(160);
    expect(description.endsWith('…')).toBe(true);
  });
});
