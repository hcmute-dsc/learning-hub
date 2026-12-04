import type { NextItem } from '@hub/shared';
import type { ItemTone, ModuleTrackGroup, TrackItem } from './track-items';

/**
 * Pure model of the track progress drawn like `git log --graph` (learning-hub#316).
 *
 * Two lanes: the main lane holds one node per chapter, in order; each chapter forks a
 * branch lane that holds its lessons and exercises, and the branch merges back into the
 * main lane at the next chapter. The component only draws what this model says, so the
 * line rules (where a lane starts, stops, forks or merges) are tested here, not in React.
 */

export interface GraphItemRow {
  item: TrackItem;
  /** The "Tiếp tục" item from the API: where the member stands now ("HEAD"). */
  current: boolean;
  /** Draw the branch lane below the dot (false on the last item of a chapter). */
  branchBelow: boolean;
  /** Last item of a chapter that has a next chapter: curve back into the main lane. */
  merge: boolean;
  /** The main lane runs past this row to reach the next chapter. */
  mainThrough: boolean;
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
  /** Main lane below the node, only when a next chapter must be reached. */
  lineBelow: boolean;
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
    const hasNextChapter = index < groups.length - 1;
    const lastItem = group.items.length - 1;
    return {
      id: group.id,
      number: index + 1,
      title: group.title,
      tone: chapterTone(group.items),
      done: group.done,
      total: group.total,
      lineAbove: index > 0,
      lineBelow: hasNextChapter,
      fork: group.items.length > 0,
      items: group.items.map((item, i) => ({
        item,
        current: next !== null && next.kind === item.kind && next.id === item.id,
        branchBelow: i < lastItem,
        merge: i === lastItem && hasNextChapter,
        mainThrough: hasNextChapter,
      })),
    };
  });
}
