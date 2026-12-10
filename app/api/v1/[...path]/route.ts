import { problem } from '@/lib/api/problem';
import { withPrivacy } from '@/lib/api/privacy';

export const runtime = 'nodejs';
// API-Funktionen laufen in Frankfurt; wirksam ist functions.regions in vercel.json, dies dokumentiert es
export const preferredRegion = 'fra1';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

// Unbekannte Pfade unter /v1 (und auf api.girocodegenerator.com alles außer /v1 und /openapi.json)
const notFound = withPrivacy('not-found', async (_req, ctx) => problem('not-found', ctx.locale, ctx.requestId));
export const GET = notFound;
export const POST = notFound;
export const PUT = notFound;
export const PATCH = notFound;
export const DELETE = notFound;
