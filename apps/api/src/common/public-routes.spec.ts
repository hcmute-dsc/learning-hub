import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import { IS_PUBLIC } from './auth.decorators';

/**
 * Every route reachable without a session (SECURITY §2). Adding @Public() anywhere makes
 * this test fail until the route is listed here, so opening a route is always a choice
 * someone reviewed. The catalog reads are public since learning-hub#165; they must not
 * return lesson or exercise bodies or member data.
 */
const PUBLIC_ROUTES = [
  'GET /auth/github/callback',
  'GET /auth/github/login',
  'GET /certificates/:code',
  'GET /health/live',
  'GET /health/ready',
  'GET /tracks',
  'GET /tracks/:slug',
  'GET /tracks/:slug/docs/:page',
  'GET /tracks/:slug/glossary',
  'GET /tracks/:slug/mentors',
  'GET /tracks/tags',
  'POST /auth/logout',
  'POST /notifications/unsubscribe',
];

function controllerFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) return controllerFiles(path);
    return entry.name.endsWith('.controller.ts') ? [path] : [];
  });
}

const join2 = (...parts: string[]) =>
  `/${parts
    .flatMap((p) => p.split('/'))
    .filter(Boolean)
    .join('/')}`;

function publicRoutes(): string[] {
  const routes: string[] = [];
  for (const file of controllerFiles(join(__dirname, '..', 'modules'))) {
    for (const exported of Object.values(require(file) as Record<string, unknown>)) {
      if (typeof exported !== 'function') continue;
      const base = Reflect.getMetadata(PATH_METADATA, exported) as string | undefined;
      if (base === undefined) continue;
      const classPublic = Reflect.getMetadata(IS_PUBLIC, exported) === true;
      const proto = (exported as { prototype: object }).prototype;
      for (const name of Object.getOwnPropertyNames(proto)) {
        // the descriptor, not proto[name]: a getter would run without an instance
        const handler: unknown = Object.getOwnPropertyDescriptor(proto, name)?.value;
        if (name === 'constructor' || typeof handler !== 'function') continue;
        const method = Reflect.getMetadata(METHOD_METADATA, handler) as RequestMethod | undefined;
        if (method === undefined) continue;
        const own = Reflect.getMetadata(IS_PUBLIC, handler) as boolean | undefined;
        if (!(own ?? classPublic)) continue;
        const path = Reflect.getMetadata(PATH_METADATA, handler) as string;
        routes.push(`${RequestMethod[method]} ${join2(base, path)}`);
      }
    }
  }
  return routes.sort();
}

describe('public routes', () => {
  it('are exactly the reviewed list', () => {
    expect(publicRoutes()).toEqual([...PUBLIC_ROUTES].sort());
  });
});
