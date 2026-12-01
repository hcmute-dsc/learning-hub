import type { Metadata } from 'next';
import { CohortChipLink } from '@/components/cohort/CohortChipLink';
import { JoinCohortBanner } from '@/components/cohort/JoinCohortBanner';
import { EnrollButton } from '@/components/learn/EnrollButton';
import { ModuleOutline } from '@/components/learn/ModuleOutline';
import { OpenModuleFromHash } from '@/components/learn/OpenModuleFromHash';
import { plainInlineMarkdown } from '@/components/markdown/inline-markdown';
import { countDone, openModuleIndex } from '@/components/learn/track-progress';
import { ProgressPanel } from '@/components/track/ProgressPanel';
import { StatCards } from '@/components/track/StatCards';
import { TrackHeader } from '@/components/track/TrackHeader';
import { TrackMentors } from '@/components/track/TrackMentors';
import { TrackTabs } from '@/components/track/TrackTabs';
import { trackTabs } from '@/components/track/track-docs';
import { countByKind, listTrackItems } from '@/components/track/track-items';
import { loadCohortInvite, loadMyCohortChips } from '@/lib/cohort';
import { canSeeTrackStats, loadTrack, loadTrackMentors, loadTrackProgress } from '@/lib/track';

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const track = await loadTrack(slug);
  return {
    title: track.title,
    description: track.summary ? plainInlineMarkdown(track.summary) : undefined,
  };
}

/** Track overview, in the spirit of Exercism's track page (e.g. exercism.org/tracks/go). */
export default async function TrackPage({
  params,
  searchParams,
}: Params & { searchParams: Promise<{ cohort?: string | string[] }> }) {
  const { slug } = await params;
  const { cohort } = await searchParams;
  // Load the track first: a bad slug (422) or an archived track (404) becomes notFound()
  // there. loadTrackProgress has no such mapping, so it must not fail first.
  const track = await loadTrack(slug);
  const [progress, canSeeStats, mentors, chips, invite] = await Promise.all([
    loadTrackProgress(slug),
    canSeeTrackStats(),
    loadTrackMentors(slug),
    loadMyCohortChips(),
    // the invitation link /tracks/<slug>?cohort=<code> (learning-hub#134)
    typeof cohort === 'string' ? loadCohortInvite(slug, cohort) : null,
  ]);
  const chip = chips.find((c) => c.trackSlug === slug);

  const items = listTrackItems(track.modules, progress);
  const byKind = countByKind(items);
  const overall = countDone(track.modules, progress);
  const openIndex = openModuleIndex(track.modules, progress, progress.enrolled);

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
          <EnrollButton
            slug={track.slug}
            enrolled={progress.enrolled}
            completed={progress.completed}
            next={progress.next}
          />
        }
      />

      {invite && <JoinCohortBanner slug={track.slug} invite={invite} />}
      {chip && !invite && <CohortChipLink chip={chip} />}

      <TrackTabs tabs={trackTabs(track.slug, { ...track, canSeeStats }, 'overview')} />

      <ProgressPanel items={items} percent={overall.percent} enrolled={progress.enrolled} />

      {items.length > 0 && (
        <StatCards
          lessons={byKind.lessons}
          exercises={byKind.exercises}
          next={progress.next}
          enrolled={progress.enrolled}
        />
      )}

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

      <p className="muted text-xs">
        Nguồn: {track.source.repo} @ <code>{track.source.commitSha.slice(0, 7)}</code>
      </p>
    </article>
  );
}
