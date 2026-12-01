import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import type { CertificateView, ShowcaseList } from '@hub/shared';
import { CertificateActions } from '@/components/certificate/CertificateActions';
import { CertificateCard } from '@/components/certificate/CertificateCard';
import { isCertificateCode } from '@/components/certificate/certificate';
import { certificateShowcaseHref } from '@/components/showcase/showcase';
import { api, apiOrNotFound, getMe } from '@/lib/api';

type Params = { params: Promise<{ code: string }> };

/** One API call per request, shared by the metadata and the page. */
const loadCertificate = cache(async (code: string): Promise<CertificateView> => {
  if (!isCertificateCode(code)) notFound();
  return (await apiOrNotFound<{ data: CertificateView }>(`/certificates/${code}`)).data;
});

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { code } = await params;
  const certificate = await loadCertificate(code);
  return {
    title: `Chứng nhận ${certificate.track.title}`,
    // A member's name should not end up in search results; the link is shared on purpose.
    robots: { index: false, follow: false },
  };
}

/**
 * Public certificate verification page (PRD F19): anyone with the link, no sign-in.
 * Print-friendly: the site header and footer are hidden by globals.css @media print.
 */
export default async function CertificatePage({ params }: Params) {
  const { code } = await params;
  const certificate = await loadCertificate(code);
  const projectHref = certificate.status === 'valid' ? await showcaseLink(code) : null;
  return (
    <div className="space-y-6">
      <CertificateCard certificate={certificate} />
      {projectHref && (
        <p className="text-center text-sm print:hidden">
          <Link href={projectHref} className="font-medium text-brand-600 hover:underline">
            🎨 Xem dự án cuối khóa trên trang trưng bày →
          </Link>
        </p>
      )}
      {certificate.status === 'valid' && <CertificateActions code={certificate.code} />}
    </div>
  );
}

/**
 * Link to the member's capstone project of this track on /showcase (learning-hub#140).
 * The showcase is for signed-in members only, so guests get no link (and no call); a
 * pending account would be redirected by `api`, so it is skipped too. The link is extra:
 * if the call fails, the public verification page still shows, without it.
 */
async function showcaseLink(code: string): Promise<string | null> {
  const me = await getMe();
  if (me?.status !== 'active') return null;
  try {
    const { data } = await api<{ data: ShowcaseList }>(
      `/showcase?${new URLSearchParams({ certificate: code })}`,
    );
    return certificateShowcaseHref(data.entries);
  } catch {
    return null;
  }
}
