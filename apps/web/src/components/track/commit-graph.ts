import type { MyCertificate, NextItem } from '@hub/shared';
import { certificatePath } from '@/components/certificate/certificate';
import type { ItemTone, ModuleTrackGroup, TrackItem } from './track-items';

/**
 * Pure model of the track progress drawn like `git log --graph` (learning-hub#316).
 *
 * Two lanes: the main lane holds one node per chapter, in order; each chapter forks a
 * branch lane that holds its lessons and exercises, and the branch merges back into the
 * main lane at the next chapter. The main lane ends at one finish node, the track's
 * result (its certificate), and the last chapter's branch merges into it like a final
 * merge commit (learning-hub#332). The component only draws what this model says, so the
 * line rules (where a lane starts, stops, forks or merges) are tested here, not in React.
 */

export interface GraphItemRow {
  item: TrackItem;
  /** The "Tiếp tục" item from the API: where the member stands now ("HEAD"). */
  current: boolean;
  /** Draw the branch lane below the dot (false on the last item of a chapter). */
  branchBelow: boolean;
  /**
   * Last item of the chapter: curve back into the main lane. Every chapter has a node
   * below it (the next chapter or the finish node), so the main lane always runs past
   * the items and every branch merges.
   */
  merge: boolean;
}

export interface GraphChapter {
  id: string;
  /** 1-based chapter number. */
  number: number;
  title: string;
  /** Folded status of the whole chapter, so the main lane also shows progress. */
  tone: ItemTone;
  done: number;
  total: number;
  /** Main lane above the chapter node (every chapter but the first). */
  lineAbove: boolean;
  /** The chapter has items, so the node forks a branch lane. */
  fork: boolean;
  items: GraphItemRow[];
}

/**
 * Folds the tones of a chapter's items into one: all done → done, anything started →
 * active, every item locked → locked, otherwise todo. An empty chapter is todo.
 */
export function chapterTone(items: Pick<TrackItem, 'tone'>[]): ItemTone {
  if (items.length === 0) return 'todo';
  if (items.every((i) => i.tone === 'done')) return 'done';
  if (items.some((i) => i.tone === 'done' || i.tone === 'active')) return 'active';
  if (items.every((i) => i.tone === 'locked')) return 'locked';
  return 'todo';
}

/**
 * Builds the graph from the chapter groups of the track page.
 * `next` is the API's "Tiếp tục" item; pass null when the member has not enrolled, so a
 * preview never claims "bạn đang ở đây".
 */
export function buildCommitGraph(
  groups: Pick<ModuleTrackGroup, 'id' | 'title' | 'items' | 'done' | 'total'>[],
  next: Pick<NextItem, 'kind' | 'id'> | null,
): GraphChapter[] {
  return groups.map((group, index) => {
    const lastItem = group.items.length - 1;
    return {
      id: group.id,
      number: index + 1,
      title: group.title,
      tone: chapterTone(group.items),
      done: group.done,
      total: group.total,
      lineAbove: index > 0,
      fork: group.items.length > 0,
      items: group.items.map((item, i) => ({
        item,
        current: next !== null && next.kind === item.kind && next.id === item.id,
        branchBelow: i < lastItem,
        merge: i === lastItem,
      })),
    };
  });
}

/**
 * The finish node at the end of the main lane (learning-hub#332):
 * - `preview`: not enrolled yet, so there is no count to show;
 * - `locked`: enrolled but no valid certificate yet, says how many items are left;
 * - `earned`: links to the member's certificate page.
 */
export type FinishState = 'preview' | 'locked' | 'earned';

export interface GraphFinish {
  state: FinishState;
  /** Items not done yet (0 in `preview`). */
  remaining: number;
  /** The certificate page, only when `earned`. */
  href: string | null;
  /** The status in words: shown under the node and used as its tooltip (WCAG 1.4.1). */
  statusText: string;
}

/** Code of the member's valid certificate for this track, or null (revoked ones don't count). */
export function trackCertificateCode(
  certificates: Pick<MyCertificate, 'code' | 'status' | 'track'>[],
  slug: string,
): string | null {
  return certificates.find((c) => c.track.slug === slug && c.status === 'valid')?.code ?? null;
}

export function buildFinishNode(
  items: Pick<TrackItem, 'tone'>[],
  enrolled: boolean,
  certificateCode: string | null,
): GraphFinish {
  if (!enrolled) {
    return {
      state: 'preview',
      remaining: 0,
      href: null,
      statusText: 'Học xong để nhận chứng nhận',
    };
  }
  if (certificateCode) {
    return {
      state: 'earned',
      remaining: 0,
      href: certificatePath(certificateCode),
      statusText: 'Đã nhận chứng nhận · Xem chứng nhận',
    };
  }
  const remaining = items.filter((i) => i.tone !== 'done').length;
  return {
    state: 'locked',
    remaining,
    href: null,
    // All done but no valid certificate (e.g. revoked): say so instead of "Còn 0 bài".
    statusText:
      remaining > 0
        ? `Còn ${remaining} bài để nhận chứng nhận`
        : 'Đã học xong · chưa có chứng nhận',
  };
}
