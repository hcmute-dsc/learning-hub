import { resolve } from 'node:path';
import { LocalDirContentSource } from './local-dir-content.source';

const EXAMPLE = resolve(__dirname, '../../../../../content-example');
const CSV = 'tracks/sql-sample/setup/data/customers-utf16.csv';

describe('LocalDirContentSource', () => {
  it('lists every file, not only .yaml/.md, for track downloads (#170)', async () => {
    const source = new LocalDirContentSource(EXAMPLE);
    const { sha } = await source.getHead();
    const paths = await source.listFiles(sha);
    expect(paths).toContain('tracks/sql-sample/track.yaml');
    expect(paths).toContain(CSV);
    // like a GitHub commit: hidden files are listed (the downloads rule skips .gitkeep)
    expect(paths).toContain('tracks/sql-sample/setup/.gitkeep');
  });

  it('reads bytes as they are on disk, and text files as text', async () => {
    const source = new LocalDirContentSource(EXAMPLE);
    const { sha } = await source.getHead();
    const bytes = await source.readBytes(sha, CSV);
    expect([bytes[0], bytes[1]]).toEqual([0xff, 0xfe]); // UTF-16 BOM
    await expect(source.readFile(sha, 'tracks/sql-sample/track.yaml')).resolves.toContain(
      'slug: sql-sample',
    );
    await expect(source.readBytes(sha, 'tracks/sql-sample/nope.sql')).rejects.toMatchObject({
      status: 404,
    });
  });

  it('refuses a sha the folder does not have', async () => {
    const source = new LocalDirContentSource(EXAMPLE);
    await expect(source.listFiles('0'.repeat(40))).rejects.toMatchObject({ status: 409 });
  });
});
