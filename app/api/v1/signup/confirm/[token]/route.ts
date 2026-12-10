import { confirmIssue, confirmPage } from '@/lib/api/handlers';
import { withPrivacy } from '@/lib/api/privacy';

export const runtime = 'nodejs';
// API-Funktionen laufen in Frankfurt; wirksam ist functions.regions in vercel.json, dies dokumentiert es
export const preferredRegion = 'fra1';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

// GET zeigt nur eine Schaltfläche (Link-Vorschauen verbrauchen das Token nicht), POST gibt die Schlüssel aus
export const GET = withPrivacy<{ token: string }>('signup-confirm', confirmPage);
export const POST = withPrivacy<{ token: string }>('signup-confirm', confirmIssue);
