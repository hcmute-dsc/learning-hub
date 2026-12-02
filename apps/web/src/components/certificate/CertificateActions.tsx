'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Icon } from '@/components/ui/Icon';
import { shareUrl } from './certificate';

/**
 * "In / Lưu PDF" and "Sao chép link" under a certificate. Hidden when printing.
 * The browser's print dialog also saves as PDF, so no PDF is generated on the server.
 */
export function CertificateActions({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(shareUrl(window.location.origin, code));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  return (
    <div className="flex flex-wrap justify-center gap-2 print:hidden">
      <Button type="button" variant="secondary" onClick={() => window.print()}>
        <Icon name="print" size="sm" />
        In / Lưu PDF
      </Button>
      <Button type="button" variant="secondary" onClick={copy} aria-live="polite">
        <Icon name={copied ? 'check' : 'link'} size="sm" />
        {copied ? 'Đã sao chép' : 'Sao chép link'}
      </Button>
    </div>
  );
}
