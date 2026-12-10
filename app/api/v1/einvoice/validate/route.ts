import { einvoiceValidate } from '@/lib/api/handlers';
import { withPrivacy } from '@/lib/api/privacy';

export const runtime = 'nodejs';
// API-Funktionen laufen in Frankfurt (Region muss hier als Literal stehen)
export const preferredRegion = 'fra1';
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

export const POST = withPrivacy('einvoice-validate', einvoiceValidate);
