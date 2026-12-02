import type { MetadataRoute } from 'next';
import { SITE_URL } from '@/lib/seo';

/**
 * /robots.txt (learning-hub#165). Search engines may read the public pages: the front
 * page, /contribute, /tracks, /roadmap (learning-hub#187) and every track's overview, setup, resources and glossary.
 * Everything else needs sign-in, so crawling it only produces redirects to /login.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: ['/', '/tracks', '/roadmap', '/contribute'],
      disallow: [
        '/api/',
        '/admin',
        '/certificates',
        '/dashboard',
        '/exercises',
        '/leaderboard',
        '/lessons',
        '/login',
        '/logout',
        '/pending',
        '/review',
        '/settings',
        '/showcase',
        '/spaced-review',
        '/tracks/*/cohort',
        '/tracks/*/stats',
        '/u/',
        '/unsubscribe',
      ],
    },
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
