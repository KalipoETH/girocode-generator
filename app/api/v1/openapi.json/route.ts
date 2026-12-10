import { openApiDocument } from '@/lib/api/openapi';
import { withPrivacy } from '@/lib/api/privacy';

export const runtime = 'nodejs';
// API-Funktionen laufen in Frankfurt; wirksam ist functions.regions in vercel.json, dies dokumentiert es
export const preferredRegion = 'fra1';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export const GET = withPrivacy('openapi', async () =>
  new Response(JSON.stringify(openApiDocument(), null, 2), { headers: { 'Content-Type': 'application/json; charset=utf-8' } }),
);
