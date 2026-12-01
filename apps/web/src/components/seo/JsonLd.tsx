import { jsonLdScript } from '@/lib/seo';

/** Structured data for search engines (learning-hub#165), escaped by jsonLdScript. */
export function JsonLd({ data }: { data: unknown }) {
  return (
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(data) }} />
  );
}
