import type { Metadata } from 'next';
import Link from 'next/link';
import type {
  MyCertificate,
  MyRoadmapProgress,
  RoadmapView,
  TrackItemsProgress,
} from '@hub/shared';
import { CohortChipLink } from '@/components/cohort/CohortChipLink';
import { JoinCohortBanner } from '@/components/cohort/JoinCohortBanner';
import { EnrollButton } from '@/components/learn/EnrollButton';
import { ModuleOutline } from '@/components/learn/ModuleOutline';
import { OpenModuleFromHash } from '@/components/learn/OpenModuleFromHash';
import { PendingToLearn, SignInToLearn } from '@/components/learn/SignInToLearn';
import { trackOverviewVisibility, trackViewerState } from '@/components/learn/track-cta';
import { countDone, openModuleIndex } from '@/components/learn/track-progress';
import { trackPrerequisites } from '@/components/roadmap/roadmap';
import { JsonLd } from '@/components/seo/JsonLd';
import { trackCertificateCode } from '@/components/track/commit-graph';
import { ProgressPanel } from '@/components/track/ProgressPanel';
import { SampleExercises } from '@/components/track/SampleExercises';
import { StatCards } from '@/components/track/StatCards';
import { TrackHeader } from '@/components/track/TrackHeader';
import { TrackContributors } from '@/components/track/TrackContributors';
import { TrackMentors } from '@/components/track/TrackMentors';
import { TrackOutcomes } from '@/components/track/TrackOutcomes';
import { TrackTabs } from '@/components/track/TrackTabs';
import { trackTabs } from '@/components/track/track-docs';
import { pickSampleExercises } from '@/components/track/sample-exercises';
import {
  countByKind,
  groupTrackItemsByModule,
  listTrackItems,
} from '@/components/track/track-items';
import { Alert } from '@/components/ui/Alert';
import { Icon } from '@/components/ui/Icon';
import { api, getMe } from '@/lib/api';
import { loadCohortInvite, loadMyCohortChips } from '@/lib/cohort';
import { courseJsonLd, metaDescription, publicPageMetadata } from '@/lib/seo';
import { canSeeTrackStats, loadTrack, loadTrackMentors, loadTrackProgress } from '@/lib/track';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const track = await loadTrack(slug);
  return publicPageMetadata({
    title: track.title,
    description: metaDescription(track.summary, `Lộ trình ${track.title} miễn phí của HCMUTE DSC.`),
    path: `/tracks/${track.slug}`,
  });
}

/** What a visitor who is not signed in "has done": nothing, and not enrolled. */
const GUEST_PROGRESS: TrackItemsProgress = {
  enrolled: false,
  completed: false,
  lessons: {},
  exercises: {},
  next: null,
};

/**
 * Track overview, in the spirit of Exercism's track page (e.g. exercism.org/tracks/go).
 * Public (learning-hub#165): guests see outcomes and outline without 0-count noise (#247),
 * pending accounts see an approval notice instead of a login loop (#244), and members get
 * one primary CTA in TrackHeader (#246) plus prerequisite status from /roadmap (#248).
 */
export default async function TrackPage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ cohort?: string | string[] }> }) {
  const { slug } = await params;
  const { cohort } = await searchParams;
  // Load the track first: a bad slug (422) or an archived track (404) becomes notFound()
  // there. loadTrackProgress has no such mapping, so it must not fail first.
  const track = await loadTrack(slug);
  const me = await getMe();
  const viewer = trackViewerState(me);
  const member = viewer === 'member';
  const [progress, canSeeStats, mentors, chips, invite, roadmap, roadmapProgress, certificates] =
    await Promise.all([
      member ? loadTrackProgress(slug) : GUEST_PROGRESS,
      canSeeTrackStats(),
      loadTrackMentors(slug),
      member ? loadMyCohortChips() : [],
      // the invitation link /tracks/<slug>?cohort=<code> (learning-hub#134)
      member && typeof cohort === 'string' ? loadCohortInvite(slug, cohort) : null,
      api<{ data: RoadmapView }>('/roadmap')
        .then((r) => r.data)
        .catch(() => null),
      member
        ? api<{ data: MyRoadmapProgress }>('/me/roadmap')
            .then((r) => r.data)
            .catch(() => null)
        : Promise.resolve(null),
      // the finish node of the progress graph links to the certificate (learning-hub#332);
      // a failed call only leaves that node without a link
      member
        ? api<{ data: MyCertificate[] }>('/me/certificates')
            .then((r) => r.data)
            .catch(() => [])
        : Promise.resolve([]),
    ]);
  // after sign-in, come back here, with the cohort invitation if there was one
  const returnTo =
    typeof cohort === 'string'
      ? `/tracks/${track.slug}?cohort=${encodeURIComponent(cohort)}`
      : `/tracks/${track.slug}`;
  const chip = chips.find((c) => c.trackSlug === slug);

  const items = listTrackItems(track.modules, progress);
  const moduleGroups = groupTrackItemsByModule(track.modules, progress);
  const byKind = countByKind(items);
  const overall = countDone(track.modules, progress);
  const openIndex = openModuleIndex(track.modules, progress, progress.enrolled);
  const visibility = trackOverviewVisibility(viewer, items.length);
  const prereqs = trackPrerequisites(roadmap, track.slug, roadmapProgress);

  const headerAction =
    viewer === 'member' ? (
      <EnrollButton
        slug={track.slug}
        enrolled={progress.enrolled}
        completed={progress.completed}
        next={progress.next}
        hasSetup={track.docs.setup}
        doneCount={overall.done}
      />
    ) : viewer === 'pending' ? (
      <PendingToLearn />
    ) : (
      <SignInToLearn returnTo={returnTo} />
    );

  const prereqBanner =
    prereqs.items.length > 0 ? (
      <Alert tone={prereqs.unmet ? 'warning' : member ? 'success' : 'info'} title="Cần học trước">
        <ul className="mt-1 space-y-1">
          {prereqs.items.map((item) => (
            <li key={item.id} className="flex flex-wrap items-center gap-1.5">
              {item.href ? (
                item.href.startsWith('/') ? (
                  <Link href={item.href} className="font-semibold underline underline-offset-2">
                    {item.title}
                  </Link>
                ) : (
                  <a
                    href={item.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline underline-offset-2"
                  >
                    {item.title}
                    <Icon name="external" size="sm" />
                  </a>
                )
              ) : (
                <span className="font-semibold">{item.title}</span>
              )}
              {item.percent !== null && (
                <span className="text-xs">
                  ({item.done ? 'đã xong' : `bạn đã xong ${item.percent}%`})
                </span>
              )}
            </li>
          ))}
        </ul>
      </Alert>
    ) : null;

  return (
    <article className="space-y-6 sm:space-y-8">
      <TrackHeader
        title={track.title}
        summary={track.summary}
        tags={track.tags}
        level={track.level}
        estHours={track.estHours}
        lessonCount={byKind.lessons.total}
        exerciseCount={byKind.exercises.total}
        beforeAction={prereqBanner}
        action={headerAction}
      />
      <JsonLd data={courseJsonLd(track)} />

      {invite && <JoinCohortBanner slug={track.slug} invite={invite} />}
      {chip && !invite && <CohortChipLink chip={chip} />}

      <TrackTabs tabs={trackTabs(track.slug, { ...track, canSeeStats }, 'overview')} />

      {visibility.showProgress && (
        <ProgressPanel
          items={items}
          moduleGroups={moduleGroups}
          percent={overall.percent}
          enrolled={progress.enrolled}
          next={progress.next}
          certificateCode={trackCertificateCode(certificates, track.slug)}
        />
      )}

      {visibility.showStats && <StatCards lessons={byKind.lessons} exercises={byKind.exercises} />}

      {/* members see it when the track has outcomes; visitors also get the chapters
          as a stand-in until then (learning-hub#167) */}
      {(!member || track.outcomes.length > 0) && (
        <TrackOutcomes outcomes={track.outcomes} modules={track.modules} />
      )}

      <p className="text-sm">
        <Link
          href={prereqs.roadmapHref}
          className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"
        >
          <Icon name="roadmap" size="sm" />
          Xem lộ trình này trên bản đồ học: học gì trước, học gì sau
        </Link>
      </p>

      {/* visitors see what they would do before signing in (learning-hub#326) */}
      {viewer === 'guest' && <SampleExercises exercises={pickSampleExercises(track.modules)} />}

      <TrackMentors mentors={mentors} />

      {/* visitors see who wrote the track (learning-hub#337); members' view is unchanged */}
      {viewer === 'guest' && <TrackContributors contributors={track.maintainers} />}

      <section aria-labelledby="track-modules-title">
        <h2 id="track-modules-title" className="text-xl font-bold sm:text-2xl">
          Nội dung lộ trình
          <span className="muted ml-2 text-base font-normal">{track.modules.length} chương</span>
        </h2>
        {track.modules.length === 0 ? (
          <p className="muted mt-3">Lộ trình này chưa có chương nào.</p>
        ) : (
          <>
            <OpenModuleFromHash />
            <ol className="mt-4 space-y-4">
              {track.modules.map((m, i) => (
                <li key={m.id}>
                  <ModuleOutline
                    module={m}
                    index={i}
                    progress={progress}
                    enrolled={progress.enrolled}
                    defaultOpen={i === openIndex}
                  />
                </li>
              ))}
            </ol>
          </>
        )}
      </section>

      {viewer === 'guest' && track.modules.length > 0 && (
        <div className="surface flex flex-col items-start gap-3 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="font-medium">
            Miễn phí cho thành viên HCMUTE DSC. Bài học, bài tập và góp ý của mentor mở ra sau khi
            đăng nhập.
          </p>
          <SignInToLearn returnTo={returnTo} />
        </div>
      )}

      <p className="muted text-xs">
        Nguồn: {track.source.repo} @ <code>{track.source.commitSha.slice(0, 7)}</code>
      </p>
    </article>
  );
}
