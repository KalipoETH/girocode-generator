'use client';

import { useEffect, useState, type CSSProperties, type ReactNode } from 'react';
import { track } from '@vercel/analytics';

const AWIN_AFFID = '2793610';
const AWIN_MID = {
  sevdesk: '15944',
  fastbill: '20766',
} as const;
const SEGMENT_STORAGE_KEY = 'gcg_user_segment';

type AffiliateProvider = keyof typeof AWIN_MID;

type AffiliateLinkProps = {
  provider: AffiliateProvider;
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
  defaultSrc?: string;
  rel?: string;
  target?: string;
};

/** Nur feste Labels zulassen: Kleinbuchstaben, [a-z0-9_-], max. 32 Zeichen. */
function sanitizeLabel(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '')
    .slice(0, 32);
}

function buildHref(provider: AffiliateProvider, source: string, segment: string): string {
  return (
    `https://www.awin1.com/cread.php?awinmid=${AWIN_MID[provider]}` +
    `&awinaffid=${AWIN_AFFID}&clickref=${source}&clickref2=${segment}`
  );
}

function withSponsored(rel: string | undefined): string {
  const parts = (rel ?? '').split(/\s+/).filter(Boolean);
  if (!parts.includes('sponsored')) parts.push('sponsored');
  return parts.join(' ');
}

export function AffiliateLink({
  provider,
  children,
  className,
  style,
  defaultSrc,
  rel,
  target,
}: AffiliateLinkProps) {
  const fallbackSource = sanitizeLabel(defaultSrc) || 'hub';
  const [source, setSource] = useState(fallbackSource);
  const [segment, setSegment] = useState('unknown');

  useEffect(() => {
    let src: string | null = null;
    try {
      src = new URLSearchParams(window.location.search).get('src');
    } catch {
      src = null;
    }
    setSource(sanitizeLabel(src) || fallbackSource);

    let storedSegment: string | null = null;
    try {
      storedSegment = window.localStorage.getItem(SEGMENT_STORAGE_KEY);
    } catch {
      storedSegment = null;
    }
    setSegment(sanitizeLabel(storedSegment) || 'unknown');
  }, [fallbackSource]);

  return (
    <a
      href={buildHref(provider, source, segment)}
      target={target}
      rel={withSponsored(rel)}
      className={className}
      style={style}
      onClick={() => track('affiliate_click', { provider, source, segment })}
    >
      {children}
    </a>
  );
}

export default AffiliateLink;
