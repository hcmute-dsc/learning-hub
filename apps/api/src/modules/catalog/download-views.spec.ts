import { unzipSync } from 'fflate';
import {
  attachmentHeader,
  buildBundleZip,
  findDownloadFile,
  storedDownloads,
  toDownloadsView,
  zipFileName,
} from './download-views';

const bundle = {
  slug: 'setup',
  title: 'Bộ file',
  files: [
    { path: 'docker-compose.yml', size: 3, sha256: 'a', text: true },
    { path: 'setup/data.csv', size: 2, sha256: 'b', text: false },
  ],
};

describe('storedDownloads', () => {
  it('reads the JSON column, and null as no bundles', () => {
    expect(storedDownloads([bundle])).toEqual([bundle]);
    expect(storedDownloads(null)).toEqual([]);
  });

  it('drops malformed bundles and files instead of failing', () => {
    const raw = [
      { slug: 'x' },
      { slug: 'ok', title: 'Ok', files: [{ path: 'a', size: 'big' }, bundle.files[0]] },
    ];
    expect(storedDownloads(raw)).toEqual([{ slug: 'ok', title: 'Ok', files: [bundle.files[0]] }]);
  });
});

describe('toDownloadsView', () => {
  it('adds the total size and leaves out the hashes', () => {
    const view = toDownloadsView({ slug: 'sql', title: 'SQL' }, [bundle]);
    expect(view.bundles[0].size).toBe(5);
    expect(view.bundles[0].files[1]).toEqual({ path: 'setup/data.csv', size: 2, text: false });
  });
});

describe('findDownloadFile', () => {
  it('matches only an exact stored path of that bundle', () => {
    expect(findDownloadFile([bundle], 'setup', 'setup/data.csv')).toBe(bundle.files[1]);
    expect(findDownloadFile([bundle], 'setup', './setup/data.csv')).toBeNull();
    expect(findDownloadFile([bundle], 'setup', 'setup/../docker-compose.yml')).toBeNull();
    expect(findDownloadFile([bundle], 'other', 'docker-compose.yml')).toBeNull();
  });
});

describe('buildBundleZip', () => {
  const blobs = new Map([
    ['a', new Uint8Array([1, 2, 3])],
    ['b', new Uint8Array([0xff, 0xfe])],
  ]);

  it('puts every file under <track>/ with its path from the track folder', () => {
    const zip = buildBundleZip('sql-30-days', bundle, blobs)!;
    const files = unzipSync(zip);
    expect(Object.keys(files).sort()).toEqual([
      'sql-30-days/docker-compose.yml',
      'sql-30-days/setup/data.csv',
    ]);
    expect(files['sql-30-days/setup/data.csv']).toEqual(new Uint8Array([0xff, 0xfe]));
  });

  it('returns null when a file has no stored bytes', () => {
    expect(buildBundleZip('sql-30-days', bundle, new Map([['a', new Uint8Array()]]))).toBeNull();
  });
});

describe('file names', () => {
  it('names the zip <track>-<bundle>.zip', () => {
    expect(zipFileName('sql-30-days', 'setup')).toBe('sql-30-days-setup.zip');
  });

  it('quotes the name safely and keeps UTF-8 names in filename*', () => {
    expect(attachmentHeader('sql-30-days-setup.zip')).toBe(
      `attachment; filename="sql-30-days-setup.zip"; filename*=UTF-8''sql-30-days-setup.zip`,
    );
    expect(attachmentHeader('dữ liệu".csv')).toBe(
      `attachment; filename="d_ li_u_.csv"; filename*=UTF-8''d%E1%BB%AF%20li%E1%BB%87u%22.csv`,
    );
  });
});
