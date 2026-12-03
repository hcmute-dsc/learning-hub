/** Contract between the content module (plans changes) and CatalogWriter (applies them). */
export type ItemKind = 'track' | 'module' | 'lesson' | 'exercise';

/** What the catalog currently holds for one item (any status). */
export interface DbItem {
  id: string;
  parentId: string | null;
  slug: string;
  status: string;
  contentHash: string;
  sourcePath: string;
}

export type DbSnapshot = Record<ItemKind, DbItem[]>;

export interface CatalogChanges {
  /** uids to insert or update, per kind */
  upsert: Record<ItemKind, Set<string>>;
  /** ids of currently active rows that are gone from the tree → archive */
  archive: Record<ItemKind, string[]>;
  /**
   * ids of rows (all in `upsert`) whose current parent + slug is taken over by another item of
   * the tree: a chapter that moves track while a new one reuses its slug, or two slugs that swap.
   * The writer gives them a temporary slug before upserting, so @@unique([parent, slug]) never
   * sees two rows at once (learning-hub#309).
   */
  park: Record<ItemKind, string[]>;
}
