import type { Metadata } from 'next';
import type { LessonView } from '@hub/shared';
import { AskAiScope } from '@/components/ask-ai/AskAiScope';
import { ReportContentButton } from '@/components/content-report/ReportContentButton';
import { Breadcrumbs } from '@/components/learn/Breadcrumbs';
import { LearnLayout } from '@/components/learn/LearnLayout';
import { LessonNav } from '@/components/learn/LessonNav';
import { LessonStatusBadge } from '@/components/learn/LessonStatusBadge';
import { moduleHref } from '@/components/learn/links';
import { MarkLessonDone } from '@/components/learn/MarkLessonDone';
import { NewWords } from '@/components/learn/NewWords';
import { RelatedExercises } from '@/components/learn/RelatedExercises';
import { TrackSidebar } from '@/components/learn/TrackSidebar';
import { editOnGitHubUrl, trackContentLinks } from '@/components/markdown/content-url';
import { InlineMarkdown } from '@/components/markdown/InlineMarkdown';
import { Markdown } from '@/components/markdown/Markdown';
import { QaSection } from '@/components/qa/QaSection';
import { Icon } from '@/components/ui/Icon';
import { apiOrNotFound, getMe } from '@/lib/api';
import { lessonMetadata } from '@/lib/seo';
import { loadDownloadLinks, loadTrack, loadTrackProgress } from '@/lib/track';

type Params = { params: Promise<{ id: string }> };

async function loadLesson(id: string): Promise<LessonView> {
  return (await apiOrNotFound<{ data: LessonView }>(`/lessons/${encodeURIComponent(id)}`)).data;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  return lessonMetadata(await loadLesson(id));
}

/**
 * Lesson page (INFORMATION-ARCHITECTURE §5, #249, #254). Shares LearnLayout with ExercisePage:
 * track outline on the left from lg, one centered reading column.
 */
export default async function LessonPage({ params }: Params) {
  const { id } = await params;
  const lesson = await loadLesson(id);
  const [track, progress, me] = await Promise.all([
    loadTrack(lesson.track.slug),
    loadTrackProgress(lesson.track.slug),
    getMe(),
  ]);
  const editUrl = editOnGitHubUrl(lesson.source, me?.roles);
  // Relative links to setup files open the hub viewer, not the repo (learning-hub#170).
  const downloads = await loadDownloadLinks(track);
  const sidebar = <TrackSidebar track={track} progress={progress} currentId={lesson.id} />;

  return (
    <LearnLayout sidebar={sidebar} className="space-y-8">
      <header>
        <Breadcrumbs
          prompt
          items={[
            { label: 'Lộ trình', href: '/tracks' },
            { label: lesson.track.title, href: `/tracks/${lesson.track.slug}` },
            {
              label: lesson.module.title,
              href: moduleHref(lesson.track.slug, lesson.module.slug),
            },
          ]}
        />
        <h1 className="mt-3 text-2xl leading-tight font-bold sm:text-3xl">{lesson.title}</h1>
        {lesson.summary && (
          <p className="muted mt-3 text-base leading-relaxed sm:text-lg">
            <InlineMarkdown text={lesson.summary} />
          </p>
        )}
        <div className="muted mt-3 flex flex-wrap items-center gap-3 text-sm">
          <LessonStatusBadge status={lesson.progress} />
          {lesson.estMinutes && (
            <span className="inline-flex items-center gap-1">
              <Icon name="duration" size="sm" />
              {lesson.estMinutes} phút đọc
            </span>
          )}
          {editUrl && (
            <a
              href={editUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:underline"
            >
              <Icon name="edit" size="sm" />
              Sửa trên GitHub
            </a>
          )}
          <ReportContentButton
            target={{ kind: 'lesson', id: lesson.id }}
            title={lesson.title}
            trackTitle={lesson.track.title}
          />
        </div>
        <details className="surface mt-5 rounded-xl p-4 lg:hidden">
          <summary className="cursor-pointer font-medium">Mục lục lộ trình</summary>
          <div className="mt-3">{sidebar}</div>
        </details>
      </header>

      {/* Code blocks and selected text can be asked about (learning-hub#327). */}
      <AskAiScope trackTitle={lesson.track.title} pageTitle={lesson.title}>
        <Markdown
          source={lesson.bodyMd}
          origin={lesson.source}
          glossary={{ trackSlug: lesson.track.slug, terms: lesson.terms ?? [] }}
          downloads={downloads}
          trackLinks={trackContentLinks(track)}
          pageTitle={lesson.title}
        />
      </AskAiScope>

      <NewWords trackSlug={lesson.track.slug} terms={lesson.terms ?? []} />

      <section className="surface space-y-5 rounded-xl p-5">
        <MarkLessonDone lessonId={lesson.id} status={lesson.progress} next={lesson.next} />
        <RelatedExercises exercises={lesson.exercises} />
      </section>
      <LessonNav previous={lesson.previous} next={lesson.next} />
      <QaSection target={{ kind: 'lesson', id: lesson.id }} />
    </LearnLayout>
  );
}
