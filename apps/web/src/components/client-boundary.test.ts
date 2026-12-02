import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every export of a `'use client'` module is a client reference on the server: a Server
 * Component can render it or pass it to a client component, but never call it. Calling one
 * compiles and type-checks, then fails at render time (learning-hub#276: /roadmap crashed for
 * members because the page called `nodeAnchor()` from the client RoadmapNodeCard.tsx).
 *
 * So a module without `'use client'` may import only components (PascalCase) and types from
 * a `'use client'` module. Helpers that both sides need go in a plain module.
 */
const SRC = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return sourceFiles(path);
    return /\.(tsx|ts)$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

const isClient = (text: string) =>
  /^\s*(\/\/[^\n]*\n|\/\*[\s\S]*?\*\/\s*)*['"]use client['"]/.test(text);

function resolveImport(from: string, spec: string): string | null {
  let base: string;
  if (spec.startsWith('@/')) base = join(SRC, spec.slice(2));
  else if (spec.startsWith('.')) base = resolve(dirname(from), spec);
  else return null;
  for (const ext of ['', '.tsx', '.ts', '/index.tsx', '/index.ts']) {
    if (existsSync(base + ext) && /\.tsx?$/.test(base + ext)) return base + ext;
  }
  return null;
}

/** Value names (not `type X`) of each `import { … } from '…'` that is not `import type`. */
function valueImports(text: string): { spec: string; names: string[] }[] {
  const result: { spec: string; names: string[] }[] = [];
  for (const m of text.matchAll(/import\s+(type\s+)?\{([^}]*)\}\s+from\s+['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;
    const names = m[2]
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s && !s.startsWith('type '))
      .map((s) => s.split(/\s+as\s+/)[0].trim());
    result.push({ spec: m[3], names });
  }
  return result;
}

describe('client boundary', () => {
  const files = sourceFiles(SRC).map((path) => ({ path, text: readFileSync(path, 'utf8') }));
  const clientFiles = new Set(files.filter((f) => isClient(f.text)).map((f) => f.path));

  it('finds client and server files', () => {
    expect(clientFiles.size).toBeGreaterThan(10);
    expect(files.length - clientFiles.size).toBeGreaterThan(10);
  });

  it('never imports a non-component value from a client module into a server module', () => {
    const offenders = files
      .filter((f) => !clientFiles.has(f.path))
      .flatMap((f) =>
        valueImports(f.text).flatMap(({ spec, names }) => {
          const target = resolveImport(f.path, spec);
          if (!target || !clientFiles.has(target)) return [];
          return names
            .filter((name) => !/^[A-Z]/.test(name))
            .map(
              (name) =>
                `${f.path.slice(SRC.length + 1).replaceAll('\\', '/')}: ${name} from ${spec}`,
            );
        }),
      );
    expect(offenders).toEqual([]);
  });
});
