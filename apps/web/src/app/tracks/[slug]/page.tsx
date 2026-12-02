import type { Metadata } from 'next';
import Link from 'next/link';
import type { TrackItemsProgress } from '@hub/shared';
import { CohortChipLink } from '@/components/cohort/CohortChipLink';
import { JoinCohortBanner } from '@/components/cohort/JoinCohortBanner';
import { EnrollButton } from '@/components/learn/EnrollButton';
import { ModuleOutline } from '@/components/learn/ModuleOutline';
import { OpenModuleFromHash } from '@/components/learn/OpenModuleFromHash';
import { SignInToLearn } from '@/components/learn/SignInToLearn';
import { JsonLd } from '@/components/seo/JsonLd';
import { countDone, openModuleIndex } from '@/components/learn/track-progress';
import { ProgressPanel } from '@/components/track/ProgressPanel';
import { StatCards } from '@/components/track/StatCards';
import { TrackHeader } from '@/components/track/TrackHeader';
import { TrackMentors } from '@/components/track/TrackMentors';
import { TrackOutcomes } from '@/components/track/TrackOutcomes';
import { TrackTabs } from '@/components/track/TrackTabs';
import { trackTabs } from '@/components/track/track-docs';
import {
  countByKind,
  firstTrackItem,
  groupTrackItemsByModule,
  listTrackItems,
} from '@/components/track/track-items';
import { Icon } from '@/components/ui/Icon';
import { getMe } from '@/lib/api';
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
 * Public (learning-hub#165): visitors who are not signed in, and accounts still waiting for
 * approval, see the outline and "Đăng nhập để học"; the member-only calls (progress,
 * cohorts) are skipped for them. Lessons and exercises still need sign-in.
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
  const member = me?.status === 'active';
  const [progress, canSeeStats, mentors, chips, invite] = await Promise.all([
    member ? loadTrackProgress(slug) : GUEST_PROGRESS,
    canSeeTrackStats(),
    loadTrackMentors(slug),
    member ? loadMyCohortChips() : [],
    // the invitation link /tracks/<slug>?cohort=<code> (learning-hub#134)
    member && typeof cohort === 'string' ? loadCohortInvite(slug, cohort) : null,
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
  // Guests have GUEST_PROGRESS.next = null; point "Bắt đầu với" at the first item (#197).
  const nextItem = progress.next ?? (!progress.enrolled ? firstTrackItem(track.modules) : null);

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
        action={
          member ? (
            <EnrollButton
              slug={track.slug}
              enrolled={progress.enrolled}
              completed={progress.completed}
              next={progress.next}
            />
          ) : (
            <SignInToLearn returnTo={returnTo} />
          )
        }
      />
      <JsonLd data={courseJsonLd(track)} />

      {invite && <JoinCohortBanner slug={track.slug} invite={invite} />}
      {chip && !invite && <CohortChipLink chip={chip} />}

      <TrackTabs tabs={trackTabs(track.slug, { ...track, canSeeStats }, 'overview')} />

      <ProgressPanel
        items={items}
        moduleGroups={moduleGroups}
        percent={overall.percent}
        enrolled={progress.enrolled}
      />

      {items.length > 0 && (
        <StatCards
          lessons={byKind.lessons}
          exercises={byKind.exercises}
          next={nextItem}
          enrolled={progress.enrolled}
        />
      )}

      {/* members see it when the track has outcomes; visitors also get the chapters
          as a stand-in until then (learning-hub#167) */}
      {(!member || track.outcomes.length > 0) && (
        <TrackOutcomes outcomes={track.outcomes} modules={track.modules} />
      )}

      <p className="text-sm">
        <Link
          href="/roadmap"
          className="inline-flex items-center gap-1.5 font-medium text-brand hover:underline"
        >
          <Icon name="roadmap" size="sm" />
          Xem lộ trình này trên bản đồ học: học gì trước, học gì sau
        </Link>
      </p>

      <TrackMentors mentors={mentors} />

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

      {!member && track.modules.length > 0 && (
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
