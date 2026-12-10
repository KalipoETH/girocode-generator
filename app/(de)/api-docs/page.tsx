import type { Metadata } from 'next';
import ApiDocsBetaPage from '@/components/ApiDocsBetaPage';
import ApiDocsDraftPage from '@/components/ApiDocsDraftPage';
import { SITE_URL } from '@/lib/siteConfig';

export const metadata: Metadata = {
  title: 'GiroCode API – Dokumentation | Beta-Zugang',
  description:
    'Die GiroCode API-Dokumentation ist derzeit in der Beta-Phase. Melde dich an für frühzeitigen Zugang zur REST API.',
  alternates: {
    canonical: `${SITE_URL}/api-docs`,
    languages: {
      'x-default': `${SITE_URL}/api-docs`,
      de: `${SITE_URL}/api-docs`,
      en: `${SITE_URL}/en/api-docs`,
      fr: `${SITE_URL}/fr/api-docs`,
      es: `${SITE_URL}/es/api-docs`,
      it: `${SITE_URL}/it/api-docs`,
    },
  },
};

// Entwurf der neuen API-Doku nur außerhalb der Produktion (Preview, lokal); live bleibt die
// Beta-Seite, bis Texte und Rechtstexte freigegeben sind.
const SHOW_DRAFT = process.env.VERCEL_ENV !== 'production';

export default function ApiDocsPage() {
  if (SHOW_DRAFT) return <ApiDocsDraftPage />;
  return <ApiDocsBetaPage locale="de" />;
}
