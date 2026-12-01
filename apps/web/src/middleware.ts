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
  // pages only: not the API proxy, Next's own files, or files with an extension
  matcher: ['/((?!api/|_next/|.*\\..*).*)'],
};
