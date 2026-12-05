import type { Metadata } from 'next';
import type { ExerciseView, SubmissionView } from '@hub/shared';
import { AskAiScope } from '@/components/ask-ai/AskAiScope';
import { CommunitySolutions } from '@/components/community/CommunitySolutions';
import { AttemptHistory } from '@/components/exercise/AttemptHistory';
import { ExerciseActions } from '@/components/exercise/ExerciseActions';
import { ExerciseHeader } from '@/components/exercise/ExerciseHeader';
import { HintsPanel } from '@/components/exercise/HintsPanel';
import { DeepDivePanel } from '@/components/exercise/DeepDivePanel';
import { bannerReview } from '@/components/exercise/exercise-status';
import { LearnLayout } from '@/components/learn/LearnLayout';
import { LessonNav } from '@/components/learn/LessonNav';
import { TrackSidebar } from '@/components/learn/TrackSidebar';
import { exerciseStatementOrigin, trackContentLinks } from '@/components/markdown/content-url';
import { Markdown } from '@/components/markdown/Markdown';
import { PeerReviewPanel } from '@/components/peer-review/PeerReviewPanel';
import { QaSection } from '@/components/qa/QaSection';
import { CapstoneShowcasePanel } from '@/components/showcase/CapstoneShowcasePanel';
import { Icon } from '@/components/ui/Icon';
import type { IconName } from '@/components/ui/icon-meanings';
import { apiOrNotFound } from '@/lib/api';
import { loadDownloadLinks, loadTrack, loadTrackProgress } from '@/lib/track';
import { trackVisual } from '@/lib/track-icon';

type Params = { params: Promise<{ id: string }> };

async function loadExercise(id: string): Promise<ExerciseView> {
  return (await apiOrNotFound<{ data: ExerciseView }>(`/exercises/${encodeURIComponent(id)}`)).data;
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const exercise = await loadExercise(id);
  return { title: exercise.title };
}

/**
 * Exercise page (INFORMATION-ARCHITECTURE §6, #254): uses the same LearnLayout as LessonPage
 * so header and panels share one left margin. Its "workspace" variant (#319) splits the main
 * column into statement and work area from lg and shows the track outline from xl.
 */
export default async function ExercisePage({ params }: Params) {
  const { id } = await params;
  // Both calls map a bad id (422) or a missing exercise (404) to notFound(), so whichever
  // fails first, the member sees the 404 page and not the error page.
  const [exercise, submissions] = await Promise.all([
    loadExercise(id),
    apiOrNotFound<{ data: SubmissionView[] }>(
      `/me/submissions?${new URLSearchParams({ exerciseId: id })}`,
    ).then((r) => r.data),
  ]);
  const [track, progress] = await Promise.all([
    loadTrack(exercise.track.slug),
    loadTrackProgress(exercise.track.slug),
  ]);
  const downloads = await loadDownloadLinks(track);
  const statementOrigin = exerciseStatementOrigin(track, exercise.id);
  const sidebar = <TrackSidebar track={track} progress={progress} currentId={exercise.id} />;
  const isProject = exercise.type === 'project';

  return (
    <LearnLayout sidebar={sidebar} variant="workspace" className="space-y-6">
      <ExerciseHeader
        exercise={exercise}
        trackIcon={trackVisual(track)}
        review={bannerReview(exercise.state, submissions)}
      />

      <details className="surface rounded-xl p-4 xl:hidden">
        <summary className="cursor-pointer font-medium">Mục lục lộ trình</summary>
        <div className="mt-3">{sidebar}</div>
      </details>

      {/* Statement left, work area right from lg (#319), so the learner no longer scrolls
          between them. One column below lg, in the same DOM order as before (statement,
          hints, work area, history), which is also the keyboard and screen-reader order. */}
      <div className="space-y-6 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start lg:gap-6 lg:space-y-0 2xl:grid-cols-[minmax(0,1fr)_26rem]">
        {/* Statement, hints and solution can be asked about (learning-hub#327). */}
        <AskAiScope
          trackTitle={exercise.track.title}
          pageTitle={exercise.title}
          className="min-w-0 space-y-6"
        >
          <section aria-labelledby="statement-title" className="surface rounded-2xl p-5 sm:p-7">
            <PanelTitle id="statement-title" icon="docs">
              Đề bài
            </PanelTitle>
            <Markdown
              source={exercise.statementMd}
              origin={statementOrigin}
              downloads={downloads}
              trackLinks={trackContentLinks(track)}
              pageTitle={exercise.title}
            />
          </section>

          <HintsPanel exercise={exercise} />
          <DeepDivePanel approaches={exercise.approaches} />
        </AskAiScope>

        {/* Sticky with its own scroll, like the track outline, so a long quiz or history
            stays reachable while the statement scrolls. */}
        <div className="min-w-0 space-y-6 lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
          <section aria-labelledby="actions-title" className="surface rounded-2xl p-5">
            <div aria-hidden className="-mx-5 -mt-5 mb-5 h-1 rounded-t-2xl bg-brand-solid" />
            <PanelTitle id="actions-title" icon="exercise">
              Làm bài
            </PanelTitle>
            <ExerciseActions exercise={exercise} />
          </section>

          <AttemptHistory submissions={submissions} isProject={isProject} />
          {isProject && <PeerReviewPanel exerciseId={exercise.id} />}
          {exercise.capstone && (
            <CapstoneShowcasePanel exerciseId={exercise.id} trackSlug={exercise.track.slug} />
          )}
        </div>
      </div>

      {/* Same reading order as the lesson page (learning-hub#182). */}
      <LessonNav previous={exercise.previous} next={exercise.next} />
      <CommunitySolutions exerciseId={exercise.id} />
      <QaSection target={{ kind: 'exercise', id: exercise.id }} />
    </LearnLayout>
  );
}

function PanelTitle({ id, icon, children }: { id: string; icon: IconName; children: string }) {
  return (
    <h2 id={id} className="mb-4 flex items-center gap-2 text-lg font-semibold">
      <Icon name={icon} size="md" className="text-[var(--muted)]" />
      {children}
    </h2>
  );
}
