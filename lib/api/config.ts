/**
 * Konfiguration der Entwickler-API (Phase 1). Nur serverseitig.
 *
 * Erreichbarkeit: Öffentlich nur über https://api.girocodegenerator.com (next.config.ts
 * schreibt /v1/* dort auf /api/v1/* um). Auf der Hauptdomain liefern die API-Pfade 404.
 * In Preview und lokal (nicht Produktion) sind sie zusätzlich direkt unter /api/v1/*
 * erreichbar, damit sie vor dem Start geprüft werden können.
 */

export const API_HOST = 'api.girocodegenerator.com';
export const API_VERSION = '1.0.0';

/** Region der API-Funktionen (Route-Segment-Konfiguration `preferredRegion`). */
export const API_REGION = 'fra1';

/** Größter Request-Body in Bytes (Logo max. 1 MB → ~1,4 MB Base64 plus JSON). */
export const MAX_BODY_BYTES = 2_000_000;

export type UsageKind = 'girocode' | 'einvoice' | 'validate';
export type KeyMode = 'live' | 'test';

/** Monatliche Kontingente (Kalendermonat UTC), getrennt für live- und test-Schlüssel. */
export const FREE_LIMITS: Record<UsageKind, number> = { girocode: 1_000, einvoice: 50, validate: 500 };
/** Mit gekauftem Guthaben (live): GiroCode und Prüfung fair use; E-Rechnung über Guthaben. */
export const PAID_LIMITS: Record<Exclude<UsageKind, 'einvoice'>, number> = { girocode: 10_000, validate: 10_000 };

/** Requests pro Minute und Schlüssel. */
export const RATE_PER_MINUTE = { free: 30, paid: 300 } as const;
/** Fehlgeschlagene Anmeldungen (401) pro Minute und IP, danach 429. */
export const AUTH_FAILURES_PER_MINUTE = 10;
/** Magic-Link-Anforderungen pro Stunde je IP bzw. je E-Mail-Adresse. */
export const SIGNUP_PER_HOUR = { ip: 5, email: 3 } as const;
/** Gültigkeit eines Magic Links in Sekunden. */
export const SIGNUP_TOKEN_TTL = 30 * 60;
/** Alte Schlüssel laufen nach einer neuen Anmeldung noch so lange weiter (Sekunden). */
export const KEY_ROTATION_GRACE = 24 * 60 * 60;

/** Produktion bei Vercel? (Preview und lokal: false) */
export function isProduction(): boolean {
  return process.env.VERCEL_ENV === 'production';
}

/** Läuft der Code bei Vercel (Produktion oder Preview)? */
export function onVercel(): boolean {
  return Boolean(process.env.VERCEL);
}

/** Nur außerhalb von Vercel zulässige Test-Schalter (CI, lokal). */
export function localFlag(name: 'API_STORE' | 'API_MAIL_OUTBOX' | 'API_TEST_FAULTS'): string | undefined {
  if (onVercel()) return undefined;
  return process.env[name] || undefined;
}

/**
 * Darf die API unter diesem Host antworten? Produktion: nur api.girocodegenerator.com.
 * Preview/lokal: zusätzlich *.vercel.app, localhost und 127.0.0.1.
 */
export function apiHostAllowed(host: string | null): boolean {
  const h = (host ?? '').toLowerCase().replace(/:\d+$/, '');
  if (h === API_HOST) return true;
  if (isProduction()) return false;
  return h.endsWith('.vercel.app') || h === 'localhost' || h === '127.0.0.1';
}

/** Öffentliche Basis-URL der API für Links (Magic Link) passend zum aufgerufenen Host. */
export function apiBaseUrl(requestUrl: string, host: string | null): string {
  const h = (host ?? '').toLowerCase().replace(/:\d+$/, '');
  if (h === API_HOST) return `https://${API_HOST}/v1`;
  const u = new URL(requestUrl);
  return `${u.protocol}//${host ?? u.host}/api/v1`;
}

/** Geheimer Pepper für die Schlüssel-Hashes (Vercel: Env-Variable vom Typ „sensitive“). */
export function keyPepper(): string {
  const p = process.env.API_KEY_PEPPER;
  if (!p || p.length < 32) throw new Error('API_KEY_PEPPER fehlt oder ist zu kurz (mind. 32 Zeichen)');
  return p;
}
