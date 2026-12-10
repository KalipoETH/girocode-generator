/**
 * Fehlerantworten als RFC 9457 `application/problem+json` und Sprache aus Accept-Language.
 */
import { EINVOICE_LOCALES, type EInvoiceLocale } from '../einvoice/messages';
import { PROBLEM_TITLES, type ProblemType } from './texts';

export type Locale = EInvoiceLocale;

export const PROBLEM_STATUS: Record<ProblemType, number> = {
  'invalid-json': 400,
  'query-not-allowed': 400,
  'unsupported-media-type': 415,
  'payload-too-large': 413,
  validation: 422,
  logo: 422,
  unauthorized: 401,
  'quota-exceeded': 402,
  'insufficient-credits': 402,
  'plain-requires-credits': 402,
  'rate-limited': 429,
  'not-found': 404,
  internal: 500,
};

/** Ein Befund in der API-Antwort (Pfad und Code wie in validate.ts bzw. EpcError). */
export interface ApiIssue {
  path: string;
  code: string;
  rule?: string;
  detail?: string;
  country?: string;
  bytes?: number;
  message: string;
}

/** Erste unterstützte Sprache aus Accept-Language (de, en, fr, es, it), sonst de. */
export function localeFrom(header: string | null): Locale {
  if (!header) return 'de';
  const ranked = header
    .split(',')
    .map((part) => {
      const [tag, ...params] = part.trim().split(';');
      const q = params.map((p) => /^\s*q=([0-9.]+)\s*$/.exec(p)?.[1]).find(Boolean);
      return { lang: tag.trim().toLowerCase().slice(0, 2), q: q ? Number(q) : 1 };
    })
    .filter((x) => x.q > 0)
    .sort((a, b) => b.q - a.q);
  for (const { lang } of ranked) {
    if ((EINVOICE_LOCALES as readonly string[]).includes(lang)) return lang as Locale;
  }
  return 'de';
}

export function bi(texts: { de: string; en: string }, locale: Locale): string {
  return locale === 'de' ? texts.de : texts.en;
}

/** Typ der Problem-Antwort als Header (für das Log, ohne den Body zu lesen). */
export const PROBLEM_TYPE_HEADER = 'X-Problem-Type';

export const PROBLEM_BASE ='https://girocodegenerator.com/api-docs#fehler-';

export interface ProblemExtra {
  detail?: string;
  issues?: ApiIssue[];
  headers?: Record<string, string>;
}

export function problemBody(type: ProblemType, locale: Locale, requestId: string, extra: ProblemExtra = {}) {
  return {
    type: `${PROBLEM_BASE}${type}`,
    title: bi(PROBLEM_TITLES[type], locale),
    status: PROBLEM_STATUS[type],
    ...(extra.detail ? { detail: extra.detail } : {}),
    requestId,
    ...(extra.issues ? { issues: extra.issues } : {}),
  };
}

export function problem(type: ProblemType, locale: Locale, requestId: string, extra: ProblemExtra = {}): Response {
  return new Response(JSON.stringify(problemBody(type, locale, requestId, extra)), {
    status: PROBLEM_STATUS[type],
    headers: { 'Content-Type': 'application/problem+json; charset=utf-8', [PROBLEM_TYPE_HEADER]: type, ...extra.headers },
  });
}
