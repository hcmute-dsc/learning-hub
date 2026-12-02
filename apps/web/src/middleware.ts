import { NextResponse, type NextRequest } from 'next/server';
import { PAGE_PATH_HEADER } from '@/lib/page-path';

/**
 * Passes the page address to server components (learning-hub#165). A page behind sign-in
 * that gets a 401 from the API sends the visitor to `/login?next=<this page>`, so they come
 * back to the lesson they opened. Server components cannot read the URL otherwise.
 * It only copies the address: who may see what is still decided by the API.
 */
export function middleware(request: NextRequest) {
  const headers = new Headers(request.headers);
  headers.set(PAGE_PATH_HEADER, `${request.nextUrl.pathname}${request.nextUrl.search}`);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  // Pages only: skip the API proxy, Next internals, and static assets — except track download
  // viewer paths, whose filenames carry extensions like docker-compose.yml (learning-hub#199).
  matcher: ['/((?!api/|_next/|.*\\..*).*)', '/tracks/:slug/downloads/:path*'],
};
