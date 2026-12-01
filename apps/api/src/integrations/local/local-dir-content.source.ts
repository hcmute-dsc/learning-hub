import { listDirectory, readBlobs, readDirectory } from '@hub/content';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { DomainError } from '../../common/errors';
import type { ContentSource } from '../../modules/content/ports/content-source';

interface Snapshot {
  sha: string;
  /** every file under `top`, for `downloads:` (CONTENT-SPECIFICATION §3.1) */
  paths: string[];
  /** the .yaml/.md files the parser reads */
  files: Map<string, string>;
}

/**
 * Development/test adapter: reads a local folder (e.g. content-example).
 * A folder has no commits, so the "sha" is sha1 over sorted paths + contents of every file.
 * Publishing a version fails if the folder changed after it was synced.
 * `top` is the folder that is read: `tracks` for content, `exercises` for checker-example.
 */
export class LocalDirContentSource implements ContentSource {
  readonly sourceRepo: string;
  private readonly root: string;

  constructor(
    dir: string,
    private readonly top = 'tracks',
  ) {
    this.root = resolve(dir);
    this.sourceRepo = `local:${this.root.replace(/\\/g, '/')}`;
  }

  private snapshot(): Snapshot {
    let paths: string[];
    let files: Map<string, string>;
    let blobs: Map<string, Uint8Array>;
    try {
      paths = listDirectory(this.root, this.top);
      files = readDirectory(this.root, this.top);
      blobs = readBlobs(this.root, paths);
    } catch {
      throw new DomainError('UPSTREAM_ERROR', 503, `Content folder not readable: ${this.root}`);
    }
    const hash = createHash('sha1');
    for (const p of paths) hash.update(p).update('\0').update(blobs.get(p)!).update('\0');
    return { sha: hash.digest('hex'), paths, files };
  }

  /** The snapshot `sha` names; a conflict when the folder changed since. */
  private at(sha: string): Snapshot {
    if (this.cache?.sha === sha) return this.cache;
    const snap = this.snapshot();
    if (snap.sha !== sha) {
      throw DomainError.conflict(
        'The local content folder changed since this version was synced. Sync again.',
      );
    }
    this.cache = snap;
    return snap;
  }

  private cache?: Snapshot;

  async getHead(): Promise<{ sha: string }> {
    return { sha: this.snapshot().sha };
  }

  async listFiles(sha: string): Promise<string[]> {
    this.cache = undefined; // a new sync or publish: read the folder again
    return this.at(sha).paths;
  }

  async readFile(sha: string, path: string): Promise<string> {
    const text = this.at(sha).files.get(path);
    if (text === undefined) throw DomainError.notFound(`Content file ${path}`);
    return text;
  }

  async readBytes(sha: string, path: string): Promise<Uint8Array> {
    const snap = this.at(sha);
    if (!snap.paths.includes(path)) throw DomainError.notFound(`Content file ${path}`);
    return readBlobs(this.root, [path]).get(path)!;
  }
}
