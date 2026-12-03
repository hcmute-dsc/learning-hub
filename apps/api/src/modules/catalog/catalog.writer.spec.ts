import {
  listDirectory,
  parseContent,
  readBlobs,
  readDirectory,
  type ContentTree,
} from '@hub/content';
import { resolve } from 'node:path';
import { planChanges } from '../content/domain/plan';
import type { DbSnapshot } from './catalog.types';
import { CatalogWriter } from './catalog.writer';

const EXAMPLE_ROOT = resolve(__dirname, '../../../../../content-example');

const example = (): ContentTree => {
  const paths = listDirectory(EXAMPLE_ROOT);
  const { tree } = parseContent(readDirectory(EXAMPLE_ROOT), {
    assets: { paths, blobs: readBlobs(EXAMPLE_ROOT, paths) },
  });
  return tree;
};

/**
 * A transaction double that keeps the modules table in memory and enforces its
 * @@unique([trackId, slug]) like Postgres does. Every other table accepts anything.
 */
function fakeTx(modules: { id: string; trackId: string; slug: string }[]) {
  const rows = new Map(modules.map((m) => [m.id, { ...m }]));
  const checkUnique = () => {
    const keys = new Set<string>();
    for (const r of rows.values()) {
      const key = `${r.trackId}/${r.slug}`;
      if (keys.has(key)) throw new Error(`Unique constraint failed on (track_id, slug): ${key}`);
      keys.add(key);
    }
  };
  const anyTable = {
    updateMany: jest.fn(),
    upsert: jest.fn(),
    update: jest.fn(),
    deleteMany: jest.fn(),
    createMany: jest.fn(),
  };
  const tx = {
    track: anyTable,
    lesson: anyTable,
    exercise: anyTable,
    exercisePrerequisite: anyTable,
    trackDownloadBlob: anyTable,
    module: {
      updateMany: jest.fn(),
      update: jest.fn(async ({ where, data }) => {
        Object.assign(rows.get(where.id)!, data);
        checkUnique();
      }),
      upsert: jest.fn(async ({ where, create, update }) => {
        const row = rows.get(where.id);
        if (row) Object.assign(row, update);
        else rows.set(where.id, { id: create.id, trackId: create.trackId, slug: create.slug });
        checkUnique();
      }),
    },
  };
  return { tx, rows };
}

describe('CatalogWriter.apply', () => {
  it('publishes a module that moves track while a new module reuses its slug (learning-hub#309)', async () => {
    const tree = example();
    const [from, to] = tree.tracks; // `moved` used to live in `from`; `from` gets a new module with its slug
    const moved = to.modules[0];
    const fresh = {
      ...moved,
      uid: '00000000-0000-7000-8000-000000000309',
      lessons: [],
      exercises: [],
    };
    from.modules.push(fresh);

    // The catalog before this publish: `moved` still in `from`, everything else as in the tree.
    const db: DbSnapshot = { track: [], module: [], lesson: [], exercise: [] };
    for (const t of tree.tracks)
      for (const m of t.modules)
        if (m.uid !== fresh.uid)
          db.module.push({
            id: m.uid,
            parentId: m.uid === moved.uid ? from.uid : t.uid,
            slug: m.slug,
            status: 'active',
            contentHash: m.hash,
            sourcePath: m.sourcePath,
          });
    const { tx, rows } = fakeTx(
      db.module.map((m) => ({ id: m.id, trackId: m.parentId!, slug: m.slug })),
    );

    const plan = planChanges(tree, db);
    await new CatalogWriter().apply(tx as never, tree, plan, 'version-1');

    expect(rows.get(moved.uid)).toMatchObject({ trackId: to.uid, slug: moved.slug });
    expect(rows.get(fresh.uid)).toMatchObject({ trackId: from.uid, slug: moved.slug });
  });
});
